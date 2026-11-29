# SK-4 test fixture: the fake program's own quiet uninstaller. Removes what an ordinary uninstaller removes (program
# folder, shortcut, Uninstall key, Run value) and, like most real ones, leaves the user data and the PATH entry.
param([string]$Base, [string]$RegRoot)
$ErrorActionPreference = 'Stop'
if ($Base -notlike '*VRG-kittest-*' -or $RegRoot -notlike 'HKCU:\Software\VRG-KitTest*') { exit 9 }
Remove-Item -LiteralPath (Join-Path $Base 'pf\FakeVendor') -Recurse -Force
Remove-Item -LiteralPath (Join-Path $Base 'start\FakeApp.lnk') -Force
Remove-Item -LiteralPath ($RegRoot + '\Uninstall\VRGFakeApp') -Recurse -Force
Remove-ItemProperty -LiteralPath ($RegRoot + '\Run') -Name 'VRGFakeApp' -Force
exit 0
