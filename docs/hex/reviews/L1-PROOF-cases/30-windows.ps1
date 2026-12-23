# Used by 30-orders-real.mjs: what Windows itself answers, two ways.
# Input: a line for each pair, two texts in hex (UTF-16, big-endian), a tab between.
# Output: first line = the user's locale; then a line for each pair: CompareStringEx(hu-HU, digits as numbers + ignore case), a tab,
# StrCmpLogicalW (Explorer's own function, which follows the user's locale), a tab, CompareStringEx(the user's locale, same flags). Each -1, 0 or 1.
param($in, $out)
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Text; using System.Runtime.InteropServices;
public static class MesaOrder {
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern int CompareStringEx(string locale, uint flags, string a, int na, string b, int nb, IntPtr x, IntPtr y, IntPtr z);
  [DllImport("shlwapi", CharSet = CharSet.Unicode)] static extern int StrCmpLogicalW(string a, string b);
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern int GetUserDefaultLocaleName(StringBuilder name, int n);
  static string Text(string h) { var b = new byte[h.Length / 2]; for (int i = 0; i < b.Length; i++) b[i] = Convert.ToByte(h.Substring(2 * i, 2), 16); return Encoding.BigEndianUnicode.GetString(b); }
  public static void Run(string from, string to) {
    var o = new StringBuilder(); var name = new StringBuilder(100); GetUserDefaultLocaleName(name, 100);
    o.Append(name).Append(' ').Append(Environment.OSVersion.Version).Append('\n');
    foreach (var line in File.ReadAllLines(from)) {
      var p = line.Split('\t'); string a = Text(p[0]), b = Text(p[1]);
      o.Append(CompareStringEx("hu-HU", 9, a, a.Length, b, b.Length, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero) - 2).Append('\t').Append(Math.Sign(StrCmpLogicalW(a, b))).Append('\t').Append(CompareStringEx(null, 9, a, a.Length, b, b.Length, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero) - 2).Append('\n');   // null: the user's default locale
    }
    File.WriteAllText(to, o.ToString());
  }
}
'@
[MesaOrder]::Run($in, $out)
