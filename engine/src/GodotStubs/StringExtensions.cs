namespace Godot;

using System.Text;

public static class StringExtensions
{
    // Preserve Godot resource/user prefixes rather than using OS path semantics.
    public static string PathJoin(this string instance, string file)
    {
        if (instance.Length == 0) return file;
        if (instance.EndsWith('/') || file.StartsWith('/')) return instance + file;
        return instance + "/" + file;
    }

    public static string GetBaseDir(this string instance)
    {
        if (string.IsNullOrEmpty(instance)) return "";
        int idx = Math.Max(instance.LastIndexOf('/'), instance.LastIndexOf('\\'));
        return idx <= 0 ? "" : instance[..idx];
    }

    public static string GetFile(this string instance)
    {
        if (string.IsNullOrEmpty(instance)) return "";
        int idx = Math.Max(instance.LastIndexOf('/'), instance.LastIndexOf('\\'));
        return idx < 0 ? instance : instance[(idx + 1)..];
    }

    public static string ToSnakeCase(this string instance)
    {
        if (string.IsNullOrEmpty(instance)) return instance;
        var sb = new StringBuilder(instance.Length + 8);
        for (int i = 0; i < instance.Length; i++)
        {
            char c = instance[i];
            if (char.IsUpper(c))
            {
                if (i > 0 && sb.Length > 0 && sb[^1] != '_' && (char.IsLower(instance[i - 1]) || (i + 1 < instance.Length && char.IsLower(instance[i + 1]))))
                    sb.Append('_');
                sb.Append(char.ToLowerInvariant(c));
            }
            else if (c == ' ' || c == '-')
            {
                if (sb.Length > 0 && sb[^1] != '_') sb.Append('_');
            }
            else
            {
                sb.Append(c);
            }
        }
        return sb.ToString();
    }

    public static string Capitalize(this string instance)
    {
        if (string.IsNullOrEmpty(instance)) return instance;
        var snake = instance.ToSnakeCase().Replace('_', ' ');
        var sb = new StringBuilder(snake.Length);
        bool capNext = true;
        foreach (char c in snake)
        {
            if (c == ' ') { sb.Append(' '); capNext = true; }
            else if (capNext) { sb.Append(char.ToUpperInvariant(c)); capNext = false; }
            else sb.Append(c);
        }
        return sb.ToString();
    }
}
