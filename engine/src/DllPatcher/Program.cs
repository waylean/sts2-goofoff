using Mono.Cecil;
using Mono.Cecil.Cil;

if (args.Length < 1)
{
    Console.Error.WriteLine("Usage: DllPatcher <path-to-local-copy-of-sts2.dll>");
    return 1;
}

var dllPath = Path.GetFullPath(args[0]);
var libDir = Path.GetDirectoryName(dllPath)!;
var engineRoot = Path.GetDirectoryName(libDir)!;

var resolver = new DefaultAssemblyResolver();
resolver.AddSearchDirectory(libDir);
foreach (var cfg in new[] { "Release", "Debug" })
{
    var stubsDir = Path.Combine(engineRoot, "src", "GodotStubs", "bin", cfg, "net9.0");
    if (Directory.Exists(stubsDir)) resolver.AddSearchDirectory(stubsDir);
}

using var module = ModuleDefinition.ReadModule(dllPath, new ReaderParameters
{
    AssemblyResolver = resolver,
    ReadingMode = ReadingMode.Deferred,
});

int patches = 0;

// Patch 1: YieldAwaiter.get_IsCompleted => true (prevents async deadlocks in headless mode)
foreach (var type in module.Types)
{
    foreach (var nested in type.NestedTypes)
    {
        foreach (var nested2 in nested.NestedTypes)
        {
            if (nested2.Name.Contains("YieldAwaiter") || nested2.Name == "<>c")
            {
                foreach (var method in nested2.Methods)
                {
                    if (method.Name == "get_IsCompleted" && method.Body != null)
                    {
                        var il = method.Body.GetILProcessor();
                        il.Body.Instructions.Clear();
                        il.Emit(OpCodes.Ldc_I4_1);
                        il.Emit(OpCodes.Ret);
                        patches++;
                    }
                }
            }
        }
    }
}

// Patch 2: WaitUntilQueueIsEmptyOrWaitingOnNonPlayerDrivenAction => Task.CompletedTask
var completedProp = module.ImportReference(
    typeof(Task).GetProperty("CompletedTask")!.GetGetMethod()!);
foreach (var type in module.Types)
{
    foreach (var method in type.Methods)
    {
        if (method.Name == "WaitUntilQueueIsEmptyOrWaitingOnNonPlayerDrivenAction" && method.Body != null)
        {
            var il = method.Body.GetILProcessor();
            il.Body.Instructions.Clear();
            il.Emit(OpCodes.Call, completedProp);
            il.Emit(OpCodes.Ret);
            patches++;
        }
    }
}

var outPath = dllPath + ".patched";
module.Write(outPath);
module.Dispose();
File.Delete(dllPath);
File.Move(outPath, dllPath);
Console.WriteLine($"Applied {patches} headless compatibility patches to local copy of sts2.dll");
return 0;
