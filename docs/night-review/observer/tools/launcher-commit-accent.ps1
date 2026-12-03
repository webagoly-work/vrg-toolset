<#
  launcher-commit-accent.ps1 - observer repro (part 04, launcher). Does the START commit flow store an accented
  Hungarian commit message correctly, and is the git-e2e failure "commit message = default + edit" a real bug or a
  test-side decoding problem? Throwaway repo in %TEMP%\VRG, nothing real touched.

    powershell -NoProfile -ExecutionPolicy Bypass -File docs\night-review\observer\tools\launcher-commit-accent.ps1
#>
$ErrorActionPreference = 'Stop'
$launcher = Join-Path (Split-Path (Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent) -Parent) 'launcher'
$GitExe = 'git'
$origEnc = [Console]::OutputEncoding             # vrg-git.ps1 switches the console to UTF-8 when dot-sourced
. (Join-Path $launcher 'vrg-git.ps1')           # VgRun, exactly what the launcher commits with
[Console]::OutputEncoding = $origEnc
$root = Join-Path $env:TEMP ('VRG\obs-accent-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $root | Out-Null
function Hex($s) { (@([int[]][char[]]$s | ForEach-Object { '{0:x}' -f $_ })) -join ' ' }
try {
  $null = VgRun $root @('init', '-q', '-b', 'main')
  $null = VgRun $root @('config', 'user.name', 't'); $null = VgRun $root @('config', 'user.email', 't@localhost')
  [IO.File]::WriteAllText((Join-Path $root 'x.txt'), 'x')
  $null = VgRun $root @('add', '-A')
  $msg = 'launcher: 1 f' + [char]0x00E1 + 'jl ' + [char]0x0151
  $null = VgRun $root @('commit', '-q', '-m', $msg)
  # 1) the bytes git stored (no console decoding involved)
  $raw = [IO.File]::ReadAllBytes((Join-Path $root '.git\COMMIT_EDITMSG'))
  "stored bytes  : " + (($raw | ForEach-Object { '{0:x2}' -f $_ }) -join ' ')
  "expected UTF-8: " + (([Text.Encoding]::UTF8.GetBytes($msg + "`n") | ForEach-Object { '{0:x2}' -f $_ }) -join ' ')
  # 2) read back the way git-e2e.ps1 reads it (default console encoding), then with UTF-8
  "console enc   : " + [Console]::OutputEncoding.WebName
  $a = [string](& git -C $root log -1 --format=%s)
  "default read  : $(Hex $a)  equal=$($a -eq $msg)"
  [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
  $b = [string](& git -C $root log -1 --format=%s)
  "utf8 read     : $(Hex $b)  equal=$($b -eq $msg)"
}
finally { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
