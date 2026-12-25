# usb-core.Tests.ps1 - the K-1 test plan as Pester 3.4 tests (the Pester that ships with Windows).
# Every test is -Pending until the H: session builds the core. Run as admin:
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Pester ServiceKit\usb\core\test"
# Throwaway VHDX disks under %TEMP%\VRG\usb-test only; a real stick is never touched by a test.

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path (Split-Path -Parent $here) 'usb-core.ps1')

Describe 'source rules' {
    It 'S1 every .ps1 is ASCII and BOM-less' {
        $files = Get-ChildItem -Path (Split-Path -Parent $here) -Recurse -Filter *.ps1
        foreach ($f in $files) {
            $b = [IO.File]::ReadAllBytes($f.FullName)
            ($b.Length -ge 3 -and $b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF) | Should Be $false
            (@($b | Where-Object { $_ -gt 127 })).Count | Should Be 0
        }
    }
    It 'S2 only Format-VrgStick calls Clear-Disk / Format-Volume / Initialize-Disk' -Pending { }
    It 'S3 -AllowTestVhd appears only in the core and the tests' -Pending { }
}

Describe 'guard (SK-6 rules)' {
    It 'G1 refuses the system disk' -Pending { }
    It 'G2 refuses the boot disk' -Pending { }
    It 'G3 refuses the disk holding the kit' -Pending { }
    It 'G4 refuses the disk holding H:' -Pending { }
    It 'G5 refuses a VHD without -AllowTestVhd (not USB)' -Pending { }
    It 'G6 refuses a VHD outside %TEMP%\VRG\usb-test even with -AllowTestVhd' -Pending { }
    It 'G7 refuses a disk over the recipe size cap' -Pending { }
    It 'G8 refuses a wrong confirmation, accepts the size or the serial tail' -Pending { }
    It 'G9 refuses a BitLocker volume' -Pending { }
    It 'G10 refuses when the disk changed between guard and format' -Pending { }
    It 'G11 Format-VrgStick refuses a missing or reused token and leaves the disk untouched' -Pending { }
}

Describe 'backup, format, verify on a throwaway VHD' {
    It 'B1 backs up every file (long paths, empty folders) and re-hashes the copy' -Pending { }
    It 'B2 format refused while the backup is missing or failed' -Pending { }
    It 'F1 formats to the kulcstarto template: one exFAT volume KULCSTARTO' -Pending { }
    It 'V1 STICK.json written; Test-VrgStick and node stick-verify.js agree' -Pending { }
    It 'V2 a changed and a deleted file are reported by both' -Pending { }
}
