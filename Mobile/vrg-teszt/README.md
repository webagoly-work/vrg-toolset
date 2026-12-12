# VRG Teszt (`hu.vrg.teszt`)

The phone-side test pages as one small offline Android app, for the **home phone** (the Founder's Sony Xperia XZ,
Android 8.0, no Wi-Fi, Chrome disabled), where neither GitHub Pages nor a browser can open them. It installs from
Android 5 (minSdk 21).

| Tile | Page | From |
|---|---|---|
| Kéttelefonos teszt | the shared checklist: A, B, **K · Kézjel** (M76), Közös | `Archive/files/kettelefonos-teszt.html` (plan: `node Sketcher/tools/test-plan.js`) |
| Kézjel teszter | every tracker, pose, filter, cursor, click, knob, movement, attention and vocabulary method side by side | `Mobile/web/kezjel/teszter.html` (generated: `node Mobile/gesture/sync-web.js`) |
| Kézjel labor | the K1 lab: border lamp, pose icons, simulated screen, ● recording | `Mobile/web/kezjel/index.html` |

**How it works.** A WebView serves the pages from `https://appassets.androidplatform.net/` (a secure origin, so the
camera and microphone are allowed) and answers the pages' MediaPipe requests (tasks-vision 0.10.14 from jsDelivr, the
hand, gesture and face models from Google Storage) from copies inside the APK, so nothing needs the internet. Files
the pages download (● recordings, tester results) are written to `Android/data/hu.vrg.teszt/files/Download`:
`adb pull /sdcard/Android/data/hu.vrg.teszt/files/Download`. The screen stays on while the app is open; the first
start asks for camera + microphone and offers a home-screen shortcut.

**Two icons.** *VRG Teszt* opens the start page; *Kézjel* (the hand icon, `KezjelActivity`) opens straight on the
Kézjel teszter in a task of its own and offers its own home-screen shortcut on first start. To ask for a shortcut
again from the PC: `adb shell am start -n hu.vrg.teszt/.KezjelActivity --ez pin true` (or `/.MainActivity`).

**Build and install** (Windows, the Android SDK and a JDK 17; no Gradle):

```
powershell -File Mobile\vrg-teszt\build.ps1 -Install
```

The pages are taken from their places in the repo at build time, so rebuild after any of them changes. The MediaPipe
files are downloaded once into `.cache\cdn` (≈39 MB, not in git); a page asking for a file the list in `build.ps1`
does not have stops the build. The signing key is `%LOCALAPPDATA%\VRG\vrg-teszt-debug.keystore` (or
`VRG_TESZT_KEYSTORE`); keep it, or the next build will not install over the old one.
