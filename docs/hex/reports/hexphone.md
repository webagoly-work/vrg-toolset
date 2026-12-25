# HexPhone: the first frame of the Android companion

2026-12-23, branch `claude/tender-faraday-r7jebg`, on top of `worktree-hextower` (`1b96557f`). Design and reasons: `docs/hex/PHONE.md`.
The earlier report, on the desktop's phone view, is kept below.

**The Android app has never been compiled.** The cloud machine has no Android SDK, and its network refuses Google's download host. The pages
were tested in Chromium; nothing has run on a phone or in an Android WebView.

## Built

- **The pages** (`Hex/phone/web/`): one feature at a time, a switcher at the bottom, a settings page with the six sliders of the look,
  back, and storage by the desktop's rules. Today one real feature runs on it: **Példa**.
- **The build** (`tools/build.mjs`) and a small server for the browser (`tools/serve.mjs`).
- **The Android project** (`android/`): written in full, `hu.hexfields.phone`, no permission asked, storage in the app's private folder. Its
  address table and its file actions were compiled and tested with a plain JDK. `MainActivity.java`, the manifest and the Gradle files were not.

Not built: MindSpace and Munkamenetek on the phone (both need a desktop connector), exchange with the desktop, feature commands, a real
icon, a signed release.

![390 × 844](hexphone-390x844.png)

*The second button, "Próba űrlap", is a made-up feature that only the test adds.*

## Verify

From the repo root:

```bash
node Hex/phone/tools/build.mjs
node --test "Hex/phone/test/*.test.mjs"
node Hex/phone/tools/serve.mjs          # then http://shell.localhost:8141/ in Chrome, at phone size
```

Result here (Node 22, Linux): 82 files, `example` in, `mindspace` and `sessions` left out; **30 of 30 tests pass**. Six of the tests need Playwright and one needs `javac`;
without them they are skipped, not failed.

The desktop's tests, whose files were not touched: 110 of 117 pass on this Linux machine. The failures are about reading the Hex Stack and the connectors; they were
not looked into; that they are due to Linux is a guess.

**Building the app on the laptop** (PowerShell, repo root; needs JDK 17 or newer and the Android SDK that VRG Mobile uses):

```powershell
node Hex\phone\tools\build.mjs
Copy-Item Mobile\android\local.properties Hex\phone\android\
cd Hex\phone\android
.\gradlew.bat assembleDebug
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

If `gradlew` finds no Java, set `JAVA_HOME` to Android Studio's `jbr` folder first. Then check that the permission list is empty:
`aapt2 dump permissions app\build\outputs\apk\debug\app-debug.apk` (in the SDK's `build-tools`).

**To try on the phone:** the page opens in flight mode; a note is there after the app was swiped away; back from the settings, then out;
the keyboard does not cover the note; the bars at the top and bottom cover nothing; a slider also changes the feature.

**A workflow, proposed and not added:** on a push that touches `Hex/phone`, `Hex/desktop`, `Hex/design` or `Hex/ground`: checkout, Temurin 17,
Node 22, the build and the tests above, `./gradlew assembleDebug`, a step that fails if the APK asks for any network permission, and the debug
APK as an artifact. Read-only rights, no secrets.

## Merge

Only new files: `Hex/phone/`, `docs/hex/PHONE.md`, the screenshot; and this report. Nothing in `Hex/desktop`, `Hex/design`, `Hex/ground` or `Mobile`
changed. `ARCHITECTURE.md` §7 can point to `PHONE.md`.

From now on a change to the `hex-app://` line in `client.mjs` or `bridge.mjs` stops the phone's build until `ADDRESS` in `tools/build.mjs` follows it.

## To confirm

1. **The application id** `hu.hexfields.phone`. After the first real use it cannot change without losing the phone's data.
2. **No Android backup:** removing the app deletes its notes. Chosen because HEX's data should not go to Google unasked.
3. **Which feature comes next.** The phone needs a real one; the two on the desktop wait for a connector.
4. **Only a phone can tell:** that the WebView serves the made-up `https` addresses without the network permission (expected), the "204" answer to
   web links, the insets with the keyboard, and saving when the app is hidden.
5. The strips behind the phone's own bars keep the default mix's background, also when the sliders change the look.

---

# HexPhone: the phone view in the HEX shell

2026-12-22, branch `wt/hex-phone`, on top of HexFrame (`aa37b513`). Design and reasons: `docs/hex/ARCHITECTURE.md` §9.

Built: a right-side panel that runs the active feature a second time at a phone's size, live, with shared documents; three phone sizes,
turning, mirroring on / off, a draggable width, all remembered. The example feature follows the other copy.

## Verify

From the repo root, in PowerShell:

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/desktop/test/*.test.mjs"
& $node Hex/desktop/tools/selftest.mjs
& $node Hex/desktop/tools/start.mjs
```

The self-test now runs two windows side by side (about 9 seconds). Not tried: a maximised window, a window at the edge of a real
screen (only the calculation is tested), high DPI scaling, a real phone.

## Merge

Changes HexFrame's files in `Hex/desktop/`, so it goes in after, or instead of, `claude/hex-frame-8fd6de` (it contains that branch).
HexSuit's plug-in point, `core/look.mjs`, is untouched; the panel uses only the agreed `--hx-*` roles.

## To confirm

1. **Phone sizes:** 360 × 800, 412 × 915 and 411 × 960 (Xperia 21:9) are typical values, not measured on the Founder's phone.
2. **The phone's own frame** (HEX button, feature list) is a stand-in until the companion app is designed.
