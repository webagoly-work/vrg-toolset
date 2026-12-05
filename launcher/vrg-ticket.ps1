<#
vrg-ticket.ps1 -Ticket <path> [-DryRun]
Vezerlomezo P2 (VM-07): opens one Windows Terminal tab running claude, as a launch ticket says.
The board (Vezerlomezo/serve.js, POST /api/launch) writes the ticket; this script trusts none of it and checks it again:
  - format vrg-launch-ticket v1, the id shape, the files beside it
  - model / permission mode / effort from fixed lists (no bypassPermissions)
  - the folder exists, is not under Backup\code, holds no double quote
  - every --plugin-dir is a folder under <repo>\ModKit with .claude-plugin\plugin.json
  - the account folder (account B) exists
  - the fence file (P8, vrg-fence v1) is the ticket's own; its path goes to the tab as VRG_FENCE for vrg-guard
The prompt never goes on a command line (PowerShell 5.1 mangles quotes, a .cmd shim would read & and |): the tab sets
VRG_TICKET=<id>, and the vrg-link mod fetches the prompt from the board once and submits it. Without vrg-link the prompt is
put on the clipboard and the tab says so.
In the portable Windows Terminal (H:\VRG\Full\tools\terminal, profile VRG) when it is there, else a new PowerShell window.
-DryRun prints what it would run and starts nothing. ASCII only (Windows PowerShell 5.1 misreads accents in a BOM-less file).
#>
param(
  [Parameter(Mandatory = $true)][string]$Ticket,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'

$Repo = Split-Path -Parent $PSScriptRoot
$Full = Split-Path -Parent $Repo
$Vrg = Split-Path -Parent $Full
$BackupRoot = Join-Path $Vrg 'Backup\code'
$ModKit = Join-Path $Repo 'ModKit'

$Models = @('haiku', 'sonnet', 'opus')
$Modes = @('plan', 'default', 'acceptEdits', 'auto')
$Efforts = @('low', 'medium', 'high', 'xhigh', 'max')

function Fail([string]$msg) {
  Write-Host ('vrg-ticket: REFUSED - ' + $msg)
  if (-not $DryRun) { Start-Sleep -Seconds 6 }
  exit 2
}
function Q([string]$s) { return "'" + $s.Replace("'", "''") + "'" }
function Norm([string]$p) { return ([IO.Path]::GetFullPath($p)).TrimEnd('\').ToLowerInvariant() }
function IsUnder([string]$p, [string]$root) { $a = Norm $p; $b = Norm $root; return ($a -eq $b) -or $a.StartsWith($b + '\') }

# ---- the ticket
if (-not (Test-Path -LiteralPath $Ticket -PathType Leaf)) { Fail 'no ticket file' }
$TicketDir = Split-Path -Parent ([IO.Path]::GetFullPath($Ticket))
try { $t = Get-Content -Raw -Encoding UTF8 -LiteralPath $Ticket | ConvertFrom-Json } catch { Fail 'the ticket is not JSON' }
if ($t.format -ne 'vrg-launch-ticket' -or $t.version -ne 1) { Fail 'not a vrg-launch-ticket v1' }
if ($t.id -notmatch '^\d{8}-\d{6}-[a-z0-9]{4}$') { Fail 'bad id' }
if ($t.pack -notmatch '^[a-z0-9][a-z0-9-]{0,59}$') { Fail 'bad pack id' }
if ($Models -notcontains $t.model) { Fail ('model not allowed: ' + $t.model) }
if ($Modes -notcontains $t.permissionMode) { Fail ('permission mode not allowed: ' + $t.permissionMode) }
if ($Efforts -notcontains $t.effort) { Fail ('effort not allowed: ' + $t.effort) }
if ($t.promptFile -ne ($t.id + '.prompt.md') -or $t.settingsFile -ne ($t.id + '.settings.json')) { Fail 'unexpected file names' }
$PromptPath = Join-Path $TicketDir $t.promptFile
$SettingsPath = Join-Path $TicketDir $t.settingsFile
if (-not (Test-Path -LiteralPath $PromptPath -PathType Leaf)) { Fail 'no prompt file' }
if (-not (Test-Path -LiteralPath $SettingsPath -PathType Leaf)) { Fail 'no settings file' }
try { $set = Get-Content -Raw -Encoding UTF8 -LiteralPath $SettingsPath | ConvertFrom-Json } catch { Fail 'settings file is not JSON' }
if ($set.effortLevel -ne $t.effort) { Fail 'the settings file does not match the ticket' }
# P8: the pack's fence (vrg-fence v1), read by vrg-guard through VRG_FENCE; a ticket that names one must have it
$FencePath = $null
if ($t.fenceFile) {
  if ($t.fenceFile -ne ($t.id + '.fence.json')) { Fail 'unexpected fence file name' }
  $FencePath = Join-Path $TicketDir $t.fenceFile
  if (-not (Test-Path -LiteralPath $FencePath -PathType Leaf)) { Fail 'no fence file' }
  try { $fen = Get-Content -Raw -Encoding UTF8 -LiteralPath $FencePath | ConvertFrom-Json } catch { Fail 'the fence file is not JSON' }
  if ($fen.format -ne 'vrg-fence' -or $fen.version -ne 1 -or $fen.ticket -ne $t.id) { Fail 'the fence file does not match the ticket' }
}

# ---- the folder
# a karanten ticket (P7 E9) is for Windows Sandbox, staged by the board: never open it on the host
if ($t.target -and [string]$t.target -ne 'terminal') { Fail ('not a terminal ticket: ' + [string]$t.target) }
$Dir = [string]$t.dir
if (-not $Dir -or $Dir.Contains('"')) { Fail 'bad folder' }
if (-not (Test-Path -LiteralPath $Dir -PathType Container)) { Fail ('the folder does not exist: ' + $Dir) }
if (IsUnder $Dir $BackupRoot) { Fail 'the folder is inside Backup\code' }

# ---- mods and account
$plugins = @()
foreach ($p in @($t.plugins)) {
  if (-not $p) { continue }
  $ps = [string]$p
  if ($ps.Contains('"')) { Fail 'bad plugin folder' }
  if (-not (IsUnder $ps $ModKit) -or (Norm $ps) -eq (Norm $ModKit)) { Fail ('plugin folder outside ModKit: ' + $ps) }
  if (-not (Test-Path -LiteralPath (Join-Path $ps '.claude-plugin\plugin.json') -PathType Leaf)) { Fail ('not a mod: ' + $ps) }
  $plugins += $ps
}
$ConfigDir = $null
if ($t.account -eq 'B') {
  $ConfigDir = [string]$t.configDir
  if (-not $ConfigDir -or -not (Test-Path -LiteralPath $ConfigDir -PathType Container)) { Fail 'the account B folder does not exist' }
} elseif ($t.account -ne 'A') { Fail 'unknown account' }

# ---- what the tab runs
$lines = @()
$lines += '$Host.UI.RawUI.WindowTitle = ' + (Q ('VRG ' + $t.pack))
if ($ConfigDir) { $lines += '$env:CLAUDE_CONFIG_DIR = ' + (Q $ConfigDir) }
$lines += '$env:VRG_TICKET = ' + (Q $t.id)
if ($FencePath) { $lines += '$env:VRG_FENCE = ' + (Q $FencePath) }
$lines += 'Set-Location -LiteralPath ' + (Q $Dir)
$lines += 'Set-Clipboard -Value (Get-Content -Raw -Encoding UTF8 -LiteralPath ' + (Q $PromptPath) + ')'
$lines += 'Write-Host ' + (Q ('VRG ticket ' + $t.id + ' - ' + $t.model + ' / ' + $t.permissionMode + ' / ' + $t.effort + '. The prompt comes in through vrg-link; without it, it is on the clipboard: Ctrl+V, Enter.'))
$cmd = '& claude --model ' + $t.model + ' --permission-mode ' + $t.permissionMode + ' --settings ' + (Q $SettingsPath)
foreach ($p in $plugins) { $cmd += ' --plugin-dir ' + (Q $p) }
$lines += $cmd
$inner = ($lines -join "`r`n")
$b64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($inner))

$Wt = Join-Path $Full 'tools\terminal\wt.exe'
if ($DryRun) {
  Write-Host '--- vrg-ticket dry run'
  Write-Host $inner
  Write-Host ('--- via ' + $(if (Test-Path -LiteralPath $Wt) { $Wt } else { 'powershell.exe (no portable WT)' }))
  exit 0
}
if (Test-Path -LiteralPath $Wt) {
  Start-Process -FilePath $Wt -ArgumentList @('-w', '0', 'new-tab', '-p', 'VRG', '--title', ('VRG-' + $t.pack), '-d', ('"' + $Dir + '"'), 'powershell.exe', '-NoExit', '-NoProfile', '-EncodedCommand', $b64)
} else {
  Start-Process -FilePath 'powershell.exe' -WorkingDirectory $Dir -ArgumentList @('-NoExit', '-NoProfile', '-EncodedCommand', $b64)
}
Set-Content -LiteralPath (Join-Path $TicketDir ($t.id + '.started')) -Value ([DateTime]::UtcNow.ToString('o')) -Encoding ASCII
exit 0
