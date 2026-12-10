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

// Patch 3: NGame headless screen-shake / hitstop VFX no-ops (prevents NRE when NGame.Instance == null,
// e.g. DenseVegetation.Rest calling NGame.Instance.ScreenRumble without null-conditional operator)
var vfxNoOpNames = new HashSet<string>(StringComparer.Ordinal)
{
    "ScreenShake", "ScreenRumble", "ScreenShakeTrauma", "DoHitStop",
};
static IEnumerable<TypeDefinition> AllTypes(IEnumerable<TypeDefinition> roots)
{
    foreach (var t in roots)
    {
        yield return t;
        foreach (var nt in AllTypes(t.NestedTypes))
            yield return nt;
    }
}
foreach (var type in AllTypes(module.Types))
{
    if (type.FullName == "MegaCrit.Sts2.Core.Nodes.NGame")
    {
        foreach (var method in type.Methods)
        {
            if (vfxNoOpNames.Contains(method.Name) &&
                method.Body != null &&
                method.ReturnType.FullName == "System.Void")
            {
                var il = method.Body.GetILProcessor();
                il.Body.Instructions.Clear();
                il.Body.ExceptionHandlers.Clear();
                il.Body.Variables.Clear();
                il.Emit(OpCodes.Ret);
                patches++;
            }
        }
    }
    foreach (var method in type.Methods)
    {
        if (method.Body == null) continue;
        foreach (var instr in method.Body.Instructions)
        {
            if (instr.OpCode == OpCodes.Callvirt &&
                instr.Operand is MethodReference mr &&
                mr.DeclaringType?.FullName == "MegaCrit.Sts2.Core.Nodes.NGame" &&
                mr.ReturnType?.FullName == "System.Void" &&
                vfxNoOpNames.Contains(mr.Name))
            {
                instr.OpCode = OpCodes.Call;
                patches++;
            }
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
