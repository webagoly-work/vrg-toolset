# SK-4 test fixture: a fake "installer". Writes into the THROWAWAY roots it is given only (never the real PC):
# a program folder, a Start Menu shortcut, AppData + LocalAppData folders, an Uninstall key with a quiet uninstall
# string, a Run value, a vendor key and a PATH entry, all under the test registry key.
param([string]$Base, [string]$RegRoot, [string]$PsExe, [string]$UninstSrc)
$ErrorActionPreference = 'Stop'
if ($Base -notlike '*VRG-kittest-*' -or $RegRoot -notlike 'HKCU:\Software\VRG-KitTest*') { throw 'fake installer: refusing a non-test target' }
$app = Join-Path $Base 'pf\FakeVendor\FakeApp'
New-Item -ItemType Directory -Path $app -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $app 'app.exe'), 'MZ fake program')
[IO.File]::WriteAllText((Join-Path $app 'readme.txt'), 'fake')
Copy-Item -LiteralPath $UninstSrc -Destination (Join-Path $app 'uninst.ps1')
[IO.File]::WriteAllText((Join-Path $Base 'start\FakeApp.lnk'), 'fake shortcut')
New-Item -ItemType Directory -Path (Join-Path $Base 'appdata\FakeVendor') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $Base 'appdata\FakeVendor\settings.ini'), 'x=1')
New-Item -ItemType Directory -Path (Join-Path $Base 'localappdata\FakeVendor') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $Base 'localappdata\FakeVendor\cache.bin'), 'cache')
$k = $RegRoot + '\Uninstall\VRGFakeApp'
New-Item -Path $k -Force | Out-Null
$q = '"' + $PsExe + '" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + (Join-Path $app 'uninst.ps1') + '" -Base "' + $Base + '" -RegRoot "' + $RegRoot + '"'
New-ItemProperty -LiteralPath $k -Name 'DisplayName' -Value 'VRG Fake App' -PropertyType String -Force | Out-Null
New-ItemProperty -LiteralPath $k -Name 'DisplayVersion' -Value '1.0' -PropertyType String -Force | Out-Null
New-ItemProperty -LiteralPath $k -Name 'InstallLocation' -Value $app -PropertyType String -Force | Out-Null
New-ItemProperty -LiteralPath $k -Name 'UninstallString' -Value $q -PropertyType String -Force | Out-Null
New-ItemProperty -LiteralPath $k -Name 'QuietUninstallString' -Value $q -PropertyType String -Force | Out-Null
New-ItemProperty -LiteralPath ($RegRoot + '\Run') -Name 'VRGFakeApp' -Value (Join-Path $app 'app.exe') -PropertyType String -Force | Out-Null
New-Item -Path ($RegRoot + '\Software\FakeVendor') -Force | Out-Null
New-ItemProperty -LiteralPath ($RegRoot + '\Software\FakeVendor') -Name 'seen' -Value 1 -PropertyType DWord -Force | Out-Null
$cur = [string](Get-ItemProperty -LiteralPath ($RegRoot + '\EnvU')).Path
New-ItemProperty -LiteralPath ($RegRoot + '\EnvU') -Name 'Path' -Value ($cur + ';' + $app) -PropertyType ExpandString -Force | Out-Null
