# Used by orders.test.mjs: what Windows itself answers. Input: a line for each pair, two texts in hex (UTF-16), a tab between.
# Output: a line for each pair, the answer of Explorer's own function for Hungarian (-1, 0, 1).
param($in, $out)
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Text; using System.Runtime.InteropServices;
public static class HexMatterOrder {
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern int CompareStringEx(string locale, uint flags, string a, int na, string b, int nb, IntPtr x, IntPtr y, IntPtr z);
  static string Text(string h) { var b = new byte[h.Length / 2]; for (int i = 0; i < b.Length; i++) b[i] = Convert.ToByte(h.Substring(2 * i, 2), 16); return Encoding.BigEndianUnicode.GetString(b); }
  public static void Run(string from, string to) {
    var o = new StringBuilder();
    foreach (var line in File.ReadAllLines(from)) {
      var p = line.Split('\t'); string a = Text(p[0]), b = Text(p[1]);
      o.Append(CompareStringEx("hu-HU", 9, a, a.Length, b, b.Length, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero) - 2).Append('\n');   // 9: digits as numbers, ignore case
    }
    File.WriteAllText(to, o.ToString());
  }
}
'@
[HexMatterOrder]::Run($in, $out)
