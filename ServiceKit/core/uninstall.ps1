<#
  ServiceKit Eltávolítás / Uninstall (SK-4). PowerShell 2.0+.
  Deletion is PERMANENT (no Recycle Bin). Always look at the dry-run list first.

  uninstall.ps1 -Id nmap -Level 1 -DryRun          -> the list of what would be removed (saved as a plan), nothing changes
  uninstall.ps1 -Id nmap -Level 2 -Confirm         -> shows the dry-run list, then asks you to type IGEN / YES (console only;
                                                      without a console, or with -Quiet, it is refused: use -PlanId)
  uninstall.ps1 -PlanId <id> -Confirm              -> runs a saved plan (the Dashboard does this after the user confirmed)
  uninstall.ps1 -Id x -Level 3 -IncludeReports ... -> level 3 + the client job reports that used the package
  -RestorePoint [-RestoreAllow]                     -> a restore point first (off by default)

  Levels: 1 program, 2 + its user data, 3 + kit data (installed.json, hashes, results, cache, log lines).
  Exit codes: 0 done, nothing left; 1 done with failures or leftovers; 2 refused (no -Confirm, bad plan, bad input).
#>
param(
    [string]$Id = '',
    [int]$Level = 1,
    [switch]$IncludeReports,
    [switch]$DryRun,
    [switch]$Confirm,
    [string]$PlanId = '',
    [switch]$RestorePoint,
    [switch]$RestoreAllow,
    [switch]$Quiet
)

$CoreDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $CoreDir 'kit.ps1')
$ErrorActionPreference = 'Stop'

function Out-Line([string]$s) { if (-not $Quiet) { Write-Host $s } }
function Write-RunState($State) {
    $State['format'] = $KitRunFormat; $State['version'] = $KitRunVersion; $State['updated'] = (Get-Date).ToString('s')
    try { Write-KitJsonStrict (Get-KitUninstallRunPath) $State } catch { }
}
function Show-Plan($Plan) {
    Out-Line ('  DRY RUN  ' + $Plan['name'] + ' [' + $Plan['pkg'] + ']  level ' + $Plan['level'] + '  reports=' + $Plan['includeReports'] + '  plan ' + $Plan['id'])
    foreach ($s in @($Plan['steps'])) {
        $t = [string](Get-Key $s 'path' (Get-Key $s 'key' ''))
        switch ([string]$s['kind']) {
            'uninstall'    { $t = $t + '  (' + ((@($s['rungs']) | ForEach-Object { [string]$_['rung'] }) -join ' -> ') + ')' }
            'delete-files' { $t = [string]$s['base'] + '  (' + $s['count'] + ' files of the manifest)' }
            'delete-regvalue' { $t = $t + ' | ' + [string]$s['name'] }
            'path-remove'  { $t = 'PATH (' + [string]$s['scope'] + '): ' + [string]$s['value'] }
            'kit-json'     { $t = [string]$s['file'] + ': ' + (@($s['keys']) -join ', ') }
            'log-lines'    { $t = $t + '  (' + $s['count'] + ' lines)' }
            'csv-rows'     { $t = $t + '  (' + $s['count'] + ' rows)' }
        }
        Out-Line ('   ' + [string]$s['n'] + '. L' + [string]$s['level'] + ' ' + [string]$s['kind'] + '  ' + $t)
    }
    if (@($Plan['steps']).Count -eq 0) { Out-Line '   (nothing to remove)' }
    foreach ($n in @($Plan['notes'])) { Out-Line ('   note: ' + [string]$n['en']) }
    Out-Line '  Deletion is PERMANENT. Run again with -Confirm (or -PlanId <id> -Confirm) to remove.'
}

try {
    if ($DryRun) {
        $plan = Uninstall-KitPackage -Id $Id -Level $Level -IncludeReports:$IncludeReports -DryRun
        Show-Plan $plan
        exit 0
    }
    if (-not $Confirm) { Out-Line 'Refused: the uninstall deletes permanently. Look at the list with -DryRun, then run with -Confirm.'; exit 2 }
    if ($PlanId) { $plan = Read-KitUninstallPlan $PlanId }
    else {
        # A fresh plan: the dry-run list is shown first and the deletion is confirmed by typing (TP-Q05: list + confirmation stay).
        $plan = Get-KitUninstallPlan $Id $Level -IncludeReports:$IncludeReports
        if ($Quiet -or -not [Environment]::UserInteractive) { throw 'confirm-required: no console to confirm the list in; run -DryRun, then -PlanId <id> -Confirm' }
        Show-Plan $plan
        $ans = ''; try { $ans = [string](Read-Host 'Type IGEN / YES to delete permanently') } catch { $ans = '' }
        if ($ans.Trim() -notmatch '^(?i)(igen|yes)$') { throw 'confirm-required: not confirmed, nothing removed' }
    }
    if ($Id -and [string]$plan['pkg'] -ne $Id) { throw 'plan-mismatch' }
} catch {
    Out-Line ('Refused: ' + $_.Exception.Message)
    if ($PlanId) { Write-RunState @{ plan = $PlanId; pkg = $Id; phase = 'failed'; msg = $_.Exception.Message; finished = (Get-Date).ToString('s') } }
    exit 2
}

if ($PlanId) { Remove-Item -LiteralPath (Join-Path (Get-KitPlansDir) ($PlanId + '.json')) -Force -ErrorAction SilentlyContinue }   # one use only
$run = @{ plan = [string]$plan['id']; pkg = [string]$plan['pkg']; name = [string]$plan['name']; level = [int]$plan['level']; phase = 'running';
          started = (Get-Date).ToString('s'); pid = $PID; msg = ''; result = $null }
Write-RunState $run
$say = { param($m) Out-Line ('  ' + $m); $run['msg'] = [string]$m; Write-RunState $run }
try {
    $res = Invoke-KitUninstallPlan $plan -Confirm @{ say = $say; restorePoint = [bool]$RestorePoint; restoreAllow = [bool]$RestoreAllow }
    $run['phase'] = 'done'; $run['result'] = $res; $run['finished'] = (Get-Date).ToString('s'); $run['msg'] = ''
    Write-RunState $run
    Out-Line ('  removed: ' + @($res['removed']).Count + '  failed: ' + @($res['failed']).Count + '  left: ' + @($res['leftovers']).Count)
    foreach ($f in @($res['failed'])) { Out-Line ('   x ' + [string]$f['target'] + ': ' + [string]$f['reason']) }
    foreach ($l in @($res['leftovers'])) { Out-Line ('   left: ' + [string]$l) }
    if ($res['ok']) { exit 0 }
    exit 1
} catch {
    $run['phase'] = 'failed'; $run['msg'] = $_.Exception.Message; $run['finished'] = (Get-Date).ToString('s')
    Write-RunState $run
    Out-Line ('  ERROR: ' + $_.Exception.Message)
    exit 1
}
