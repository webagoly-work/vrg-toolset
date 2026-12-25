# VRG Teszt (hu.vrg.teszt): the phone-side test pages as one offline Android app (minSdk 21), for the home phone.
# No Gradle: aapt2 + javac + d8 + zipalign + apksigner from the Android SDK. Output: out\vrg-teszt.apk
#
#   powershell -File Mobile\vrg-teszt\build.ps1 [-Install]
#
# The pages are taken from where they live, at build time (nothing is copied into this folder):
#   web\index.html                         the start page
#   Archive\files\kettelefonos-teszt.html  the shared checklist (A, B, K · Kézjel, Közös)
#   Mobile\web\kezjel\*                    the Kézjel lab and the tester (generated: node Mobile/gesture/sync-web.js)
# MediaPipe tasks-vision 0.10.14 and its three models are downloaded once into .cache\cdn (≈39 MB, not in git) and
# served by the app in place of jsDelivr / Google Storage.
param([switch]$Install)
$ErrorActionPreference = 'Continue'   # native tools write notes to stderr; exit codes are checked
$here = $PSScriptRoot; $repo = (Resolve-Path "$here\..\..").Path
$android = "$env:LOCALAPPDATA\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Local\Android"
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif (Test-Path "$env:LOCALAPPDATA\Android\Sdk") { "$env:LOCALAPPDATA\Android\Sdk" } else { "$android\Sdk" }
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { (Get-ChildItem "$android\jdk-17*", "$env:LOCALAPPDATA\Android\jdk-17*" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1).FullName }
$bt = (Get-ChildItem "$sdk\build-tools" | Sort-Object Name | Select-Object -Last 1).FullName
$jar = (Get-ChildItem "$sdk\platforms" | Sort-Object Name | Select-Object -Last 1).FullName + '\android.jar'
$env:JAVA_HOME = $jdk; $env:Path = "$jdk\bin;$env:Path"
function Fail($what) { Write-Host "HIBA: $what" -ForegroundColor Red; exit 1 }

# ---- the MediaPipe cache --------------------------------------------------------------------------------------
$cdn = @(
  'cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
  'cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js',
  'cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm',
  'cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.js',
  'cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.wasm',
  'storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
  'storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task')
$ProgressPreference = 'SilentlyContinue'
foreach ($rel in $cdn) {
  $f = Join-Path "$here\.cache\cdn" ($rel -replace '/', '\')
  if (Test-Path $f) { continue }
  New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null
  Write-Host "letöltés: $rel"
  try { Invoke-WebRequest "https://$rel" -OutFile $f -UseBasicParsing } catch { Remove-Item $f -ErrorAction SilentlyContinue; Fail "letöltés: $rel ($_)" }
}
# the pages must ask for exactly these (a newer MediaPipe in the pages needs the list above updated)
$pages = Get-Content "$repo\Mobile\web\kezjel\teszter.html", "$repo\Mobile\web\kezjel\lab.js" -Raw
foreach ($u in [regex]::Matches($pages, 'https://(cdn\.jsdelivr\.net|storage\.googleapis\.com)/[A-Za-z0-9./_@+-]+') | ForEach-Object Value) {
  $rel = $u -replace '^https://', ''
  if (-not ($cdn | Where-Object { $_ -eq $rel -or $_.StartsWith("$rel/") })) { Fail "a lap ezt kéri, de nincs a listában: $u" }
}

# ---- stage the assets ------------------------------------------------------------------------------------------
$out = "$here\out"; Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
$as = "$out\assets"
New-Item -ItemType Directory -Force "$out\gen", "$out\obj", "$out\dex", "$out\res", "$as\kezjel" | Out-Null
Copy-Item "$here\web\*" $as -Recurse
Copy-Item "$repo\Archive\files\kettelefonos-teszt.html" $as
Copy-Item "$repo\Mobile\web\kezjel\*" "$as\kezjel"
Copy-Item "$here\.cache\cdn" "$as\cdn" -Recurse

# ---- compile, dex, package, sign ------------------------------------------------------------------------------
& "$bt\aapt2.exe" compile --dir "$here\res" -o "$out\res\res.zip"; if ($LASTEXITCODE) { Fail 'aapt2 compile' }
& "$bt\aapt2.exe" link -o "$out\unsigned.apk" -I $jar --manifest "$here\AndroidManifest.xml" `
  --java "$out\gen" --min-sdk-version 21 --target-sdk-version 34 "$out\res\res.zip"; if ($LASTEXITCODE) { Fail 'aapt2 link' }
# the assets go in with jar, not aapt2 -A: aapt2 on Windows writes nested asset paths with backslashes, which Android cannot open
& jar uf "$out\unsigned.apk" -C $out assets; if ($LASTEXITCODE) { Fail 'jar assets' }
$srcs = Get-ChildItem "$here\src", "$out\gen" -Recurse -Filter *.java | ForEach-Object FullName
& javac --release 8 -encoding UTF-8 -nowarn -Xlint:-options -classpath $jar -d "$out\obj" @srcs 2>&1 | Where-Object { $_ -notmatch '^Note:' }; if ($LASTEXITCODE) { Fail 'javac' }
$classes = Get-ChildItem "$out\obj" -Recurse -Filter *.class | ForEach-Object FullName
& "$bt\d8.bat" --min-api 21 --lib $jar --output "$out\dex" @classes; if ($LASTEXITCODE) { Fail 'd8' }
Push-Location "$out\dex"; & jar uf "$out\unsigned.apk" classes.dex; $j = $LASTEXITCODE; Pop-Location; if ($j) { Fail 'jar' }
& "$bt\zipalign.exe" -f 4 "$out\unsigned.apk" "$out\aligned.apk"; if ($LASTEXITCODE) { Fail 'zipalign' }

# the debug key lives outside the repo; the same key every time, so a new build installs over the old one
$ks = if ($env:VRG_TESZT_KEYSTORE) { $env:VRG_TESZT_KEYSTORE } else { "$env:LOCALAPPDATA\VRG\vrg-teszt-debug.keystore" }
if (-not (Test-Path $ks)) {
  New-Item -ItemType Directory -Force (Split-Path $ks) | Out-Null
  & keytool -genkeypair -keystore $ks -storepass android -keypass android -alias vrgteszt -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=VRG Teszt debug' 2>$null
}
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:android --key-pass pass:android --out "$out\vrg-teszt.apk" "$out\aligned.apk"; if ($LASTEXITCODE) { Fail 'apksigner' }
& "$bt\apksigner.bat" verify "$out\vrg-teszt.apk"; if ($LASTEXITCODE) { Fail 'verify' }
$apk = Get-Item "$out\vrg-teszt.apk"; Write-Host ("kész: {0} ({1:N1} MB)" -f $apk.FullName, ($apk.Length / 1MB))

if ($Install) {
  $adb = @("$sdk\platform-tools\adb.exe", "$env:LOCALAPPDATA\Android\platform-tools\adb.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $adb) { $adb = 'adb' }
  & $adb install -r $apk.FullName; if ($LASTEXITCODE) { Fail 'adb install' }
}
