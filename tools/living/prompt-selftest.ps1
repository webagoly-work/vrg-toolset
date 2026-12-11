# prompt-selftest.ps1 - runs every vrg-prompt effect on a pretend input line with the output captured, and writes the
# frames to a JSON file for living.test.js, which paints them on a virtual screen and checks where they drew.
#   powershell -NoProfile -File prompt-selftest.ps1 -Out <frames.json> [-Settings <file>]
param([Parameter(Mandatory = $true)][string]$Out, [string]$Settings = '')
$ErrorActionPreference = 'Stop'
$env:VRG_FX_NOBIND = '1'
. (Join-Path $PSScriptRoot 'vrg-prompt.ps1')
$frames = New-Object System.Collections.ArrayList
$marks = New-Object System.Collections.ArrayList
$global:VrgFx.Out = { param($s) [void]$frames.Add($s) }
$global:VrgFx.Sleep = $false
$global:VrgFx.Rnd = New-Object System.Random 7
if ($Settings) { $global:VrgFx.Settings = $Settings }
function Mark([string]$what) { [void]$marks.Add(@{ at = $frames.Count; what = $what }) }

Mark 'demo'
Invoke-VrgFxDemo -Row 2 -Width 80
Mark 'end'

# switches: an effect switched off draws nothing; the file keeps the choice and is read back
vrgfx off type | Out-Null
$global:VrgFx.Fake = @{ text = 'abc'; cursor = 3; col = 7; row = 2; width = 80 }
$n = $frames.Count; Invoke-VrgFxType
$offDrew = $frames.Count - $n
vrgfx glyphs dots | Out-Null
$global:VrgFx.Off = @{}; $global:VrgFx.Glyphs = 'braille'
Read-VrgFxSettings
$saved = @{ off = @($global:VrgFx.Off.Keys); glyphs = $global:VrgFx.Glyphs }
vrgfx on all | Out-Null
$list = (vrgfx) -join "`n"

$res = @{ format = 'vrg-prompt-selftest'; version = 1; frames = @($frames); marks = @($marks); offDrew = $offDrew; saved = $saved; list = $list }
[IO.File]::WriteAllText($Out, ($res | ConvertTo-Json -Depth 5), (New-Object Text.UTF8Encoding $false))
