# Runs every ServiceKit core test (test-*.ps1 listed below) in its own process; exit 1 when any fails.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\run-all.ps1
# A new work package appends its test to $Tests.
$TestDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Tests = @(
    'test-sk1.ps1',
    'test-sk2.ps1',
    'test-sk3.ps1',
    'test-sk4.ps1',
    'test-tp-theme.ps1'
)
$exe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
$failed = @()
foreach ($t in $Tests) {
    Write-Host ('=== ' + $t)
    & $exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $TestDir $t)
    if ($LASTEXITCODE -ne 0) { $failed += $t }
}
Write-Host ''
if ($failed.Count -gt 0) { Write-Host ('FAILED: ' + ($failed -join ', ')); exit 1 }
Write-Host ('ALL PASS (' + $Tests.Count + ' test files)')
exit 0
