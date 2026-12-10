# prompt-profile.ps1 -Do add|remove|status - the living prompt (vrg-prompt.ps1) in your PowerShell profiles
# (Windows PowerShell 5.1, and pwsh when it is installed). add writes one marked line; remove takes exactly that line
# out; nothing else in the profile is touched. START: C > P, then vrgfx install.
param([ValidateSet('add', 'remove', 'status')][string]$Do = 'status', [string[]]$Profiles = @())
$ErrorActionPreference = 'Stop'
$Profiles = @($Profiles | ForEach-Object { $_ -split ',' } | Where-Object { $_ })   # -File passes a list as one string
$script = Join-Path $PSScriptRoot 'vrg-prompt.ps1'
$mark = '# vrg-prompt (START C > P)'
$line = "if (Test-Path '$script') { . '$script' } $mark"
if (-not $Profiles.Count) {
  $docs = [Environment]::GetFolderPath('MyDocuments')
  $Profiles = @(Join-Path $docs 'WindowsPowerShell\Microsoft.PowerShell_profile.ps1')
  if (Get-Command pwsh.exe -ErrorAction SilentlyContinue) { $Profiles += Join-Path $docs 'PowerShell\Microsoft.PowerShell_profile.ps1' }
}
foreach ($p in $Profiles) {
  $exists = Test-Path -LiteralPath $p
  $text = if ($exists) { [IO.File]::ReadAllText($p) } else { '' }
  # the file keeps its encoding: a BOM only if it had one (or is new: Windows PowerShell 5.1 reads a BOM-less file as ANSI)
  $bom = -not $exists -or (([IO.File]::ReadAllBytes($p) | Select-Object -First 3) -join ',') -eq '239,187,191'
  $enc = New-Object Text.UTF8Encoding $bom
  $lines = @($text -split "`r?`n")
  $has = @($lines | Where-Object { $_.EndsWith($mark) }).Count -gt 0
  if ($Do -eq 'status') { $p + ': ' + $(if ($has) { 'BE' } else { 'nincs benne' }); continue }
  if ($Do -eq 'add') {
    if ($has) { $p + ': mar benne van'; continue }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p) | Out-Null
    $nl = if ($text -and -not $text.EndsWith("`n")) { "`r`n" } else { '' }
    [IO.File]::AppendAllText($p, $nl + $line + "`r`n", $enc)
    $p + ': hozzaadva (uj PowerShell ablakban el)'
  } else {
    if (-not $has) { $p + ': nem volt benne'; continue }
    $keep = @($lines | Where-Object { -not $_.EndsWith($mark) })
    while ($keep.Count -and $keep[-1] -eq '') { $keep = @($keep | Select-Object -SkipLast 1) }
    [IO.File]::WriteAllText($p, (($keep -join "`r`n") + $(if ($keep.Count) { "`r`n" } else { '' })), $enc)
    $p + ': kiveve'
  }
}
