<# : VRG Utravalo - cmd part (PowerShell reads this block as a comment)
@echo off
rem IF WINDOWS BLOCKS THIS FILE (a download saved from a file:// page can be marked ZoneId=4, Restricted, and refused):
rem right-click UTRAVALO.cmd, Properties, tick Unblock, OK; or in PowerShell: Unblock-File .\UTRAVALO.cmd;
rem or copy its text into a new file (utravalo.html, Copy script, Notepad, save as UTRAVALO.cmd). Then run it again.
rem This note changes nothing the script does.
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ([IO.File]::ReadAllText('%~f0'))"
echo.
pause
goto :eof
#>
# VRG Utravalo - laptop setup. Written by utravalo.html (built by docs/remote/utravalo/build.js from kit.json).
# Downloads the ticked items from their official sources, checks sha256 / sha1 where the source gives one,
# unpacks the zips, asks before every installer, sets PATH / ANDROID_HOME for this user, clones the repo
# from the OneDrive VRG-offsite bundle (or from GitHub when there is none). Nothing is deleted. A log goes next to the downloads.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = $env:UTRAVALO_ROOT
if (-not $Root) { $Root = (Join-Path $env:SystemDrive 'VRG-H\VRG') }
$Selected = @('git', 'node', 'claude', 'repo', 'vscode', 'jdk17', 'android-cmdline', 'platform-tools', 'putty', 'firefox-esr-64', 'firefox-esr-32', 'putty32', 'arduino-cli', 'sevenzip')
$kit = @'
{
 "items": [
  {
   "id": "git",
   "kind": "setup",
   "gh": {
    "repo": "git-for-windows/git",
    "asset": "^Git-[\\d.]+-64-bit\\.exe$"
   },
   "dir": "tools\\git"
  },
  {
   "id": "node",
   "kind": "zip",
   "url": "https://nodejs.org/dist/v24.23.0/node-v24.23.0-win-x64.zip",
   "file": "node-v24.23.0-win-x64.zip",
   "sha256": "7f8cb5585b380e593928948c25f94dedea987f5f5a8d51fbbf3b2a1511cc8772",
   "dir": "tools\\node",
   "flatten": true,
   "path": true
  },
  {
   "id": "claude",
   "kind": "claude",
   "url": "https://claude.ai/install.ps1",
   "dir": "tools\\claude"
  },
  {
   "id": "repo",
   "kind": "bundle",
   "dir": "Planner_VRG_U100"
  },
  {
   "id": "vscode",
   "kind": "zip",
   "url": "https://update.code.visualstudio.com/latest/win32-x64-archive/stable",
   "file": "VSCode-win32-x64.zip",
   "dir": "tools\\vscode"
  },
  {
   "id": "jdk17",
   "kind": "msi",
   "url": "https://api.adoptium.net/v3/installer/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse",
   "file": "OpenJDK17-temurin-x64.msi",
   "dir": "tools\\jdk-17",
   "msiArgs": "/passive ADDLOCAL=FeatureMain,FeatureEnvironment,FeatureJarFileRunWith,FeatureJavaHome"
  },
  {
   "id": "android-cmdline",
   "kind": "zip",
   "url": "https://dl.google.com/android/repository/commandlinetools-win-17093898_latest.zip",
   "file": "commandlinetools-win-17093898_latest.zip",
   "sha1": "967ec3b35648fec8bb5720e2745b04073767a1ce",
   "dir": "tools\\android-sdk",
   "flatten": true,
   "unzipSub": "cmdline-tools\\latest"
  },
  {
   "id": "platform-tools",
   "kind": "zip",
   "url": "https://dl.google.com/android/repository/platform-tools-latest-windows.zip",
   "file": "platform-tools-latest-windows.zip",
   "dir": "tools\\android-sdk",
   "pathSub": "platform-tools"
  },
  {
   "id": "putty",
   "kind": "tool",
   "url": "https://the.earth.li/~sgtatham/putty/latest/w64/putty.exe",
   "file": "putty.exe",
   "dir": "programs\\putty"
  },
  {
   "id": "firefox-esr-64",
   "kind": "keep",
   "url": "https://download.mozilla.org/?product=firefox-esr115-latest-ssl&os=win64&lang=hu",
   "file": "FirefoxESR115-win64-hu.exe",
   "dir": "_win8"
  },
  {
   "id": "firefox-esr-32",
   "kind": "keep",
   "url": "https://download.mozilla.org/?product=firefox-esr115-latest-ssl&os=win&lang=hu",
   "file": "FirefoxESR115-win32-hu.exe",
   "dir": "_win8"
  },
  {
   "id": "putty32",
   "kind": "keep",
   "url": "https://the.earth.li/~sgtatham/putty/latest/w32/putty.exe",
   "file": "putty32.exe",
   "dir": "_win8"
  },
  {
   "id": "sevenzip-win8",
   "kind": "keep",
   "gh": {
    "repo": "ip7z/7zip",
    "asset": "^7z\\d+-x64\\.exe$"
   },
   "dir": "_win8"
  },
  {
   "id": "arduino-cli",
   "kind": "zip",
   "url": "https://downloads.arduino.cc/arduino-cli/arduino-cli_latest_Windows_64bit.zip",
   "file": "arduino-cli_Windows_64bit.zip",
   "dir": "tools\\arduino-cli",
   "path": true
  },
  {
   "id": "esptool",
   "kind": "zip",
   "gh": {
    "repo": "espressif/esptool",
    "asset": "^esptool-v[\\d.]+-windows-amd64\\.zip$"
   },
   "dir": "tools\\esptool",
   "flatten": true,
   "path": true
  },
  {
   "id": "sevenzip",
   "kind": "setup",
   "gh": {
    "repo": "ip7z/7zip",
    "asset": "^7z\\d+-x64\\.exe$"
   },
   "dir": "programs\\7zip"
  },
  {
   "id": "terminal",
   "kind": "zip",
   "gh": {
    "repo": "microsoft/terminal",
    "asset": "^Microsoft\\.WindowsTerminal_[\\d.]+_x64\\.zip$"
   },
   "dir": "tools\\terminal",
   "flatten": true
  },
  {
   "id": "python",
   "kind": "setup",
   "url": "https://www.python.org/ftp/python/3.13.17/python-3.13.17-amd64.exe",
   "file": "python-3.13.17-amd64.exe",
   "dir": "tools\\python",
   "args": "/passive InstallAllUsers=0 PrependPath=1"
  },
  {
   "id": "sysinternals",
   "kind": "zip",
   "url": "https://download.sysinternals.com/files/SysinternalsSuite.zip",
   "file": "SysinternalsSuite.zip",
   "dir": "programs\\sysinternals"
  }
 ]
}
'@ | ConvertFrom-Json

$full = Join-Path $Root 'Full'
$dl = Join-Path $full '_downloads'
New-Item -ItemType Directory -Force -Path $dl | Out-Null
$log = Join-Path $dl ('utravalo-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
Start-Transcript -Path $log | Out-Null

function Ask([string]$q) {
  $a = Read-Host ($q + ' [I/n]')
  return ($a -eq '' -or $a -match '^[iIyY]')
}
function Hash([string]$p, [string]$alg) { return (Get-FileHash -LiteralPath $p -Algorithm $alg).Hash.ToLower() }
function Add-UserPath([string]$dir) {
  $cur = [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not $cur) { $cur = '' }
  if (($cur -split ';') -notcontains $dir) {
    [Environment]::SetEnvironmentVariable('Path', ($cur.TrimEnd(';') + ';' + $dir).TrimStart(';'), 'User')
    Write-Host ('    PATH += ' + $dir)
  }
}
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Find-Git {
  $g = Get-Command git.exe -ErrorAction SilentlyContinue
  if ($g) { return $g.Source }
  foreach ($c in @("$env:ProgramFiles\Git\cmd\git.exe", "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe")) { if (Test-Path -LiteralPath $c) { return $c } }
  return $null
}
# The Git installer goes to Program Files, but launcher/vrg-menu.json expects {full}\tools\git\cmd\git.exe and
# {full}\tools\git\git-bash.exe: link tools\git to the installed Git with a junction (no admin needed for /J).
function Link-Git {
  $link = Join-Path $full 'tools\git'
  if (Test-Path -LiteralPath $link) { Write-Host ('    ' + $link + ' is already there, left as it is'); return }
  $src = $null
  foreach ($c in @("$env:ProgramFiles\Git", "$env:LOCALAPPDATA\Programs\Git")) { if (Test-Path -LiteralPath (Join-Path $c 'cmd\git.exe')) { $src = $c; break } }
  if (-not $src) { Write-Host '    Git is not installed yet: after the installer, run this again to link tools\git'; return }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $link) | Out-Null
  & cmd.exe /c mklink /J $link $src | Out-Host
  if ($LASTEXITCODE -ne 0) { throw ('mklink /J ' + $link + ' failed') }
}
# "claude install" puts claude.exe in %USERPROFILE%\.local\bin without adding it to PATH, and the START menu
# expects {full}\tools\node\claude.cmd: add the folder to the user PATH and write a 3-line shim (never overwritten).
function Link-Claude {
  $bin = Join-Path $env:USERPROFILE '.local\bin'
  if (-not (Test-Path -LiteralPath (Join-Path $bin 'claude.exe'))) { Write-Host ('    no claude.exe in ' + $bin + ' yet: run "claude install", then this again'); return }
  Add-UserPath $bin
  $shim = Join-Path $full 'tools\node\claude.cmd'
  if (Test-Path -LiteralPath $shim) { Write-Host ('    ' + $shim + ' is already there, left as it is'); return }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $shim) | Out-Null
  $lines = @('@echo off',
    'rem Utravalo shim: the START menu expects {full}\tools\node\claude.cmd; "claude install" puts claude.exe in %USERPROFILE%\.local\bin.',
    '"%USERPROFILE%\.local\bin\claude.exe" %*')
  [IO.File]::WriteAllText($shim, (($lines -join "`r`n") + "`r`n"), [Text.Encoding]::ASCII)
  Write-Host ('    shim written: ' + $shim)
}

function Resolve-Source($it) {
  if ($it.gh) {
    $rel = Invoke-RestMethod -UseBasicParsing -Uri ('https://api.github.com/repos/' + $it.gh.repo + '/releases/latest') -Headers @{ 'User-Agent' = 'vrg-utravalo' }
    $a = $rel.assets | Where-Object { $_.name -match $it.gh.asset } | Select-Object -First 1
    if (-not $a) { throw ('no release asset matches ' + $it.gh.asset) }
    $sha = $null
    if ($a.digest -and ($a.digest -like 'sha256:*')) { $sha = $a.digest.Substring(7) }
    return @{ url = $a.browser_download_url; file = $a.name; sha256 = $sha; sha1 = $null }
  }
  if ($it.kind -eq 'claude') {
    $base = 'https://downloads.claude.ai/claude-code-releases'
    $v = ([string](Invoke-RestMethod -UseBasicParsing -Uri ($base + '/stable'))).Trim()
    $m = Invoke-RestMethod -UseBasicParsing -Uri ($base + '/' + $v + '/manifest.json')
    return @{ url = ($base + '/' + $v + '/win32-x64/claude.exe'); file = ('claude-' + $v + '.exe'); sha256 = $m.platforms.'win32-x64'.checksum; sha1 = $null }
  }
  return @{ url = $it.url; file = $it.file; sha256 = $it.sha256; sha1 = $it.sha1 }
}

function Get-Item2($it) {
  $s = Resolve-Source $it
  $out = Join-Path $dl $s.file
  $ok = $false
  if (Test-Path -LiteralPath $out) {
    if ($s.sha256) { $ok = ((Hash $out 'SHA256') -eq $s.sha256.ToLower()) }
    elseif ($s.sha1) { $ok = ((Hash $out 'SHA1') -eq $s.sha1.ToLower()) }
    else { $ok = $true }
    if ($ok) { Write-Host ('    already here: ' + $s.file) }
  }
  if (-not $ok) {
    Write-Host ('    download ' + $s.url)
    Invoke-WebRequest -UseBasicParsing -Uri $s.url -OutFile $out
    if ($s.sha256) {
      if ((Hash $out 'SHA256') -ne $s.sha256.ToLower()) { Rename-Item -LiteralPath $out -NewName ($s.file + '.BAD'); throw 'sha256 mismatch (file renamed to .BAD)' }
      Write-Host '    sha256 ok'
    } elseif ($s.sha1) {
      if ((Hash $out 'SHA1') -ne $s.sha1.ToLower()) { Rename-Item -LiteralPath $out -NewName ($s.file + '.BAD'); throw 'sha1 mismatch (file renamed to .BAD)' }
      Write-Host '    sha1 ok'
    } else { Write-Host '    (the source publishes no checksum)' }
  }
  return $out
}

function Expand-Into($it, [string]$zip, [string]$dest) {
  $tmp = Join-Path $env:TEMP ('vrg-utravalo-' + $it.id + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
  Expand-Archive -LiteralPath $zip -DestinationPath $tmp -Force
  $src = $tmp
  $top = @(Get-ChildItem -LiteralPath $tmp)
  if ($it.flatten -and $top.Count -eq 1 -and $top[0].PSIsContainer) { $src = $top[0].FullName }
  $target = $dest
  if ($it.unzipSub) { $target = Join-Path $dest $it.unzipSub }
  New-Item -ItemType Directory -Force -Path $target | Out-Null
  Get-ChildItem -LiteralPath $src -Force | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $target -Recurse -Force }
  Remove-Item -LiteralPath $tmp -Recurse -Force
  Write-Host ('    unpacked -> ' + $target)
}

function Clone-Repo($it) {
  $git = Find-Git
  if (-not $git) { throw 'git not found: install Git first (item git), then run this again' }
  $target = Join-Path $full $it.dir
  if (Test-Path -LiteralPath (Join-Path $target '.git')) { Write-Host ('    already cloned: ' + $target); return }
  $places = @($env:OneDrive, $env:OneDriveConsumer, (Join-Path $env:USERPROFILE 'OneDrive')) | Where-Object { $_ } | Select-Object -Unique
  $b = $null
  foreach ($p in $places) {
    $o = Join-Path $p 'VRG-offsite'
    if (Test-Path -LiteralPath $o) {
      $b = Get-ChildItem -LiteralPath $o -Recurse -Filter '*.bundle' | Where-Object { $_.Name -like '*Planner_VRG_U100*' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
      if ($b) { break }
    }
  }
  $gh = 'https://github.com/webagoly-work/vrg-toolset.git'
  if ($b) {
    # First choice (R-Q1): the bundle carries the desktop's commits that never reached GitHub.
    Write-Host ('    bundle: ' + $b.FullName + '  (' + $b.LastWriteTime + ')')
    & $git clone $b.FullName $target
    if ($LASTEXITCODE -ne 0) { throw 'git clone failed' }
    & $git -C $target remote set-url origin $gh
    Write-Host '    git fetch origin (a GitHub sign-in window may open)'
    & $git -C $target fetch origin
  } else {
    # Fallback: OneDrive may be someone else's account on this laptop, or not synced yet.
    Write-Host '    no Planner_VRG_U100 bundle in OneDrive\VRG-offsite (sign in to OneDrive and let it sync, or mark the folder "Always keep on this device")' -ForegroundColor Yellow
    if (-not (Ask 'Clone from GitHub instead?')) { throw 'no Planner_VRG_U100 bundle in OneDrive\VRG-offsite, and the GitHub clone was declined' }
    Write-Host ('    git clone ' + $gh + ' (a GitHub sign-in window may open)')
    & $git clone $gh $target
    if ($LASTEXITCODE -ne 0) { throw 'git clone from GitHub failed' }
    Write-Host '    cloned from GitHub: desktop commits that were only bundled, never pushed, are not in it.'
  }
  # Take the GO REMOTE branch from origin when it is there already, so this laptop continues it instead of forking it.
  $br = 'remote/2026-12'
  & $git -C $target rev-parse --verify --quiet ('refs/remotes/origin/' + $br) | Out-Null
  if ($LASTEXITCODE -eq 0) {
    & $git -C $target switch $br
    Write-Host ('    branch ' + $br + ' checked out, tracking origin/' + $br + '.')
  } else {
    & $git -C $target switch -c $br
    Write-Host ('    branch ' + $br + ' created.')
  }
  Write-Host '    Next: merge origin/main and the GO REMOTE branch, as GO-REMOTE.md R0 says.'
}

# {vrg}\START.cmd, BACKUP.cmd, OTG.cmd (one level above Full) forward to the repo's launcher\vrg-launch.cmd, in
# the shape tools/check-start.js checks. ASCII, CRLF; an existing file is never overwritten.
function Write-Forwarders {
  foreach ($m in @('start', 'backup', 'otg')) {
    $n = $m.ToUpper() + '.cmd'
    $p = Join-Path $Root $n
    if (Test-Path -LiteralPath $p) { Write-Host ('  ' + $p + ' is already there, left as it is'); continue }
    $lines = @('@echo off',
      (':: ' + $n + ' - Utravalo laptop copy of the home H:\VRG\' + $n + ' shim: opens the ' + $m + ' menu through Full\Planner_VRG_U100\launcher\vrg-launch.cmd.'),
      'set "VRG_LAUNCH=%~dp0Full\Planner_VRG_U100\launcher\vrg-launch.cmd"',
      ('call "%VRG_LAUNCH%" ' + $m + ' %*'))
    [IO.File]::WriteAllText($p, (($lines -join "`r`n") + "`r`n"), [Text.Encoding]::ASCII)
    Write-Host ('  written: ' + $p)
  }
}

# ---------------------------------------------------------------- run
$items = @($kit.items | Where-Object { $Selected -contains $_.id -and $_.kind -ne 'page' })
# git first, the repo last (it needs git)
$items = @($items | Where-Object { $_.id -eq 'git' }) + @($items | Where-Object { $_.id -ne 'git' -and $_.kind -ne 'bundle' }) + @($items | Where-Object { $_.kind -eq 'bundle' })

Write-Host ''
Write-Host 'VRG UTRAVALO - laptop setup' -ForegroundColor Cyan
Write-Host ('  root   : ' + $Root + '    (set UTRAVALO_ROOT to change)')
Write-Host ('  items  : ' + (($items | ForEach-Object { $_.id }) -join ', '))
Write-Host ('  log    : ' + $log)
Write-Host ''
if (-not (Ask 'Start?')) { Stop-Transcript | Out-Null; exit 0 }

$result = @()
$sdk = $null
foreach ($it in $items) {
  Write-Host ''
  Write-Host ('[' + $it.id + ']') -ForegroundColor Cyan
  try {
    $dest = Join-Path $full $it.dir
    if ($it.kind -eq 'bundle') { Clone-Repo $it; $result += ($it.id + ': ok'); continue }
    $f = Get-Item2 $it
    switch ($it.kind) {
      'zip' {
        Expand-Into $it $f $dest
        if ($it.path) { Add-UserPath $dest }
        if ($it.pathSub) { Add-UserPath (Join-Path $dest $it.pathSub) }
        if ($it.id -like 'android-*' -or $it.id -eq 'platform-tools') { $sdk = $dest }
      }
      'msi' {
        if (Ask ('Install ' + $it.id + ' now?')) {
          $p = Start-Process -FilePath 'msiexec.exe' -ArgumentList ('/i "' + $f + '" ' + $it.msiArgs) -Wait -PassThru
          Write-Host ('    msiexec exit ' + $p.ExitCode)
        } else { Write-Host ('    later: ' + $f) }
      }
      'setup' {
        if (Ask ('Run the ' + $it.id + ' installer now?')) {
          $argList = $it.args
          if ($argList) { $p = Start-Process -FilePath $f -ArgumentList $argList -Wait -PassThru } else { $p = Start-Process -FilePath $f -Wait -PassThru }
          Write-Host ('    installer exit ' + $p.ExitCode)
        } else { Write-Host ('    later: ' + $f) }
        if ($it.id -eq 'git') { Link-Git }
      }
      'tool' {
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
        Copy-Item -LiteralPath $f -Destination $dest -Force
        Add-UserPath $dest
      }
      'keep' {
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
        Copy-Item -LiteralPath $f -Destination $dest -Force
        Write-Host ('    kept in ' + $dest + ' (copy this folder to a stick for the Win8 laptops)')
      }
      'claude' {
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
        $exe = Join-Path $dest 'claude.exe'
        Copy-Item -LiteralPath $f -Destination $exe -Force
        if (Ask 'Run "claude install" now?') { & $exe install }
        Link-Claude
      }
    }
    Refresh-Path
    $result += ($it.id + ': ok')
  } catch {
    Write-Host ('    FAILED: ' + $_.Exception.Message) -ForegroundColor Red
    $result += ($it.id + ': FAILED - ' + $_.Exception.Message)
  }
}

if ($sdk) {
  [Environment]::SetEnvironmentVariable('ANDROID_HOME', $sdk, 'User')
  $env:ANDROID_HOME = $sdk
  Write-Host ''
  Write-Host ('ANDROID_HOME = ' + $sdk)
  $sm = Join-Path $sdk 'cmdline-tools\latest\bin\sdkmanager.bat'
  $jh = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'Machine')
  if ($jh) { $env:JAVA_HOME = $jh }
  if ((Test-Path -LiteralPath $sm) -and $env:JAVA_HOME -and (Ask 'Accept the Android SDK licences now (sdkmanager --licenses)?')) { & $sm --licenses }
}

Write-Host ''
try { Write-Forwarders; $result += 'START/BACKUP/OTG.cmd: ok' } catch {
  Write-Host ('  FAILED: ' + $_.Exception.Message) -ForegroundColor Red
  $result += ('START/BACKUP/OTG.cmd: FAILED - ' + $_.Exception.Message)
}

Write-Host ''
$hRoot = Split-Path -Parent $Root
if ((Split-Path -Leaf $Root) -eq 'VRG' -and -not (Test-Path 'H:\')) {
  if (Ask ('Map H: to ' + $hRoot + ' for this logon (subst), so H:\VRG\Full works?')) { subst.exe H: $hRoot }
}

Write-Host ''
Write-Host 'RESULT' -ForegroundColor Cyan
foreach ($r in $result) { if ($r -like '*FAILED*') { Write-Host ('  ' + $r) -ForegroundColor Red } else { Write-Host ('  ' + $r) -ForegroundColor Green } }
Write-Host ''
Write-Host 'Open a NEW terminal so PATH, JAVA_HOME and ANDROID_HOME apply. Then: GO REMOTE, package R0.'
Write-Host ('Log: ' + $log)
Stop-Transcript | Out-Null
