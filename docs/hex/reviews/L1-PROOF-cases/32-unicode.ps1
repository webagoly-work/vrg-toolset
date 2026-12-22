# Used by 32-keys-and-unicode.mjs: the NFD form of a few texts as this Windows gives it to .NET programs (Windows PowerShell 5.1,
# .NET Framework, which asks the operating system). Input: one text per line as hex code points separated by spaces. Output: the same form.
param($in, $out)
$lines = Get-Content -LiteralPath $in
$result = foreach ($line in $lines) {
  $s = -join ($line.Split(' ') | ForEach-Object { [char]::ConvertFromUtf32([Convert]::ToInt32($_, 16)) })
  try { $n = $s.Normalize([Text.NormalizationForm]::FormD) } catch { $n = $null }
  if ($null -eq $n) { 'ERROR' } else {
    $cps = New-Object System.Collections.Generic.List[string]
    for ($i = 0; $i -lt $n.Length; $i++) { $cp = [char]::ConvertToUtf32($n, $i); if ([char]::IsHighSurrogate($n[$i])) { $i++ }; $cps.Add($cp.ToString('x')) }
    $cps -join ' '
  }
}
Set-Content -LiteralPath $out -Value $result -Encoding ascii
