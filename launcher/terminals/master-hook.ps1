# master-hook.ps1 - VRG Master's place in the terminal family (launcher\terminals). Dot-sourced by C:\VRG-master\vrg-master.ps1
# when the checkout has it; the Master works the same without it. Adds ONLY the look: VRG_TYPE=master (the cyan band of
# band.js on top of the HUD) and /color cyan when a new interactive Claude starts. No deny list: Master keeps full access.
# ASCII only (Windows PowerShell 5.1).
$env:VRG_TYPE = 'master'
$env:VRG_TERM_INFO = $(if ($global:VRG_ADMIN) { 'ADMIN' } else { 'not elevated' })
$global:VRG_MASTER_SETTINGS = $null
$__node = Join-Path $global:FULL 'tools\node\node.exe'
$__band = Join-Path $PSScriptRoot 'band.js'
if ((Test-Path $__node) -and (Test-Path $__band)) {
  $__dir = Join-Path $env:TEMP 'VRG\terminals'; if (-not (Test-Path $__dir)) { New-Item -ItemType Directory -Force $__dir | Out-Null }
  $global:VRG_MASTER_SETTINGS = Join-Path $__dir 'master.settings.json'
  $__s = [ordered]@{ statusLine = [ordered]@{ type = 'command'; command = ('"' + ($__node -replace '\\', '/') + '" "' + ($__band -replace '\\', '/') + '"') } }
  [IO.File]::WriteAllText($global:VRG_MASTER_SETTINGS, ($__s | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding $false))
}
$global:VRG_CLAUDE_EXE = (Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if ($global:VRG_CLAUDE_EXE -and $global:VRG_MASTER_SETTINGS) {
  function global:claude {
    $a = @($args)
    $new = ($a.Count -eq 0) -or ($a[0] -eq '--remote-control' -and $a.Count -le 2)   # vclaude / vremote: a fresh interactive session
    $pre = @('--settings', $global:VRG_MASTER_SETTINGS)
    if ($a -contains '--version' -or $a -contains '-v') { $pre = @() }
    if ($new) { & $global:VRG_CLAUDE_EXE @pre @a '/color cyan' } else { & $global:VRG_CLAUDE_EXE @pre @a }
  }
}
function global:vterm([string]$Type) {
  # open another terminal type in a new, NOT elevated window (from an elevated Master, Explorer starts it at normal level)
  $s = Join-Path $PSScriptRoot 'vrg-term.ps1'
  if (-not $Type) { (Get-Content (Join-Path $PSScriptRoot 'types.json') -Raw -Encoding UTF8 | ConvertFrom-Json).types | Format-Table id, name, color, hint -AutoSize; return }
  if ($global:VRG_ADMIN) {
    # an elevated process would hand its admin token to a child; let Explorer (normal level) start it instead
    $cmd = Join-Path $env:TEMP ("VRG\terminals\open-$Type.cmd")
    Set-Content -Path $cmd -Encoding ASCII -Value ("@start """" powershell.exe -NoExit -NoLogo -ExecutionPolicy Bypass -File ""$s"" -Type $Type")
    Start-Process explorer.exe $cmd
  } else {
    Start-Process powershell.exe -ArgumentList @('-NoExit', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', "`"$s`"", '-Type', $Type)
  }
}
Write-Host 'terminal family: vterm <dev|job|remote|night|ops|personal> opens a typed (not elevated) terminal' -ForegroundColor DarkGray
