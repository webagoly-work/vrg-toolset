# Kör — Circle to Search and Circle to Text

Circle something on the screen or in a photo, then search for it or take its text. One feature in three places:

| Where | How it opens | Reads text with | Code |
|---|---|---|---|
| **VRG Asztal** (Desktop) | `Ctrl+Alt+C` from any program (`Dashboard/config/keymap.json` → `circle`), or the tray: *Bekarikázás (Kör)* / *Kép bekarikázása…* | tesseract.js 7, Hungarian + English, offline (`Voice/screen/ocr.js`) | `Dashboard/shell/lib/circle.js`, `circle-preload.js`, `page/circle.html` + `circle.js` |
| **VRG Mobile** (M76) | the Kör tile, or *Megosztás → Kör: bekarikázás* from a screenshot or the gallery | ML Kit text recognition, bundled Latin model, on the phone | `Mobile/android/feature-circle`, `kit-core/…/core/Circle.kt`, `docs/mobile/WP/M76.md` |
| **Data Vault** | the `circle-text` plugin tile (Iroda page of the Founder edition) | the platform `TextDetector` where it exists, otherwise typed | `plugins/circle-text` in `webagoly-work/data-vault` |

## What a stroke means

The same rules everywhere (`shared/circle/circle-core.js`, its Kotlin twin `Circle.kt`, the vault's copy `circle.js`):

- **circle / loop / box** (the stroke encloses an area and comes back near its start): that shape, padded a few pixels so letters are not cut;
- **underline / highlight / scribble along a line**: a band one line tall around the stroke;
- **tap**: a word-sized box around the point.

The circled part is cut out with everything outside the shape painted white, so the OCR reads only what was circled.

## What happens then

1. **Circle to Text:** the text is read, tidied (hyphenated line ends joined, spaces collapsed) and **copied to the clipboard at once**. It stays editable in the result card.
2. **Every capture is kept as a clip** (text only, never the picture). On the Asztal it goes to `<user folder>/circle/clips.json`, on the phone to the app's private `circle/clips.json`.
3. **Keresés:** a web search for the text (Google, Bing or DuckDuckGo; `circle.engine` setting). The URL is built in main / native code from the fixed engine list; the page only sends the text.
4. **Képkeresés:** the circled image goes to the clipboard (Asztal) or the share sheet (phone), and Google Lens opens. Nothing is uploaded by VRG; the user pastes or picks it there.
5. **Export → Data Vault:** all clips as one file, which the vault's `circle-text` plugin imports and merges without loss.

## The clip bundle (`vrg-circle-clips`, version 1)

```json
{ "format": "vrg-circle-clips", "version": 1, "platform": "desktop", "at": "2026-12-05T10:00:00.000Z",
  "clips": [ { "id": "cmiq3x0a1b2c3", "at": "2026-12-05T09:00:00.000Z", "platform": "desktop", "source": "screen",
               "mode": "text", "text": "Villanyszerelés NYM-J 3x1,5", "conf": 90, "engine": "tesseract-js", "w": 830, "h": 150 } ] }
```

- `platform`: `desktop` | `mobile` | `vault`; `source`: `screen` | `photo` | `shared` | `camera` | `paste`; `mode`: `text` | `search`.
- Optional: `conf` (0–100), `engine`, `w`/`h` (the circled area in pixels), `label`, `note`.
- A reader refuses another `format` or a newer `version`, and skips (and counts) a malformed clip. A merge is a union by `id`: a clip never changes once made.
- `shared/circle/fixtures/clips-v1.json` is read by the JS test, the Kotlin test and the vault plugin's test.

## Privacy

- The Asztal's screenshot stays in memory; the overlay window and its preload see only the `circle:*` channels, and every call from any other window is refused.
- Clips can hold whatever was on the screen (client names, addresses). They stay in the user folder or the phone's private storage, never in a repository. Exporting them is the user's act.
- The phone adds no permission. It cannot yet circle on top of *another* app; that needs screen capture or the assistant role (a Founder decision, see M76).

## Tests

```bash
node --test shared/circle/test/circle-core.test.js     # the rules and the fixture (9)
node --test Dashboard/test/circle.test.js              # the Asztal side with fake Electron objects (10)
```

Mobile: `gradlew :kit-core:test` (CircleTest reads the shared fixture). Data Vault: `node tools/test-plugins.js`.

The Asztal was also checked end to end in its own Electron (v44.7.1) on 2026-12-05. A mouse circle round "Villanyszerelés NYM-J 3x1,5" on a synthetic screen was read at 90% confidence in about 1.5 s and reached the system clipboard, and text outside the circle was left out. Lens received an 830×150 PNG, and search opened the Google URL built in main.

**Electron 44 note:** the clipboard became asynchronous and `writeImage` is gone. Images go in as `clipboard.write([new ClipboardItem({ 'image/png': Blob })])`, and `lib/circle.js` handles both APIs.

## Setup on a new machine (Asztal OCR)

```bash
cd Voice/screen && npm ci --ignore-scripts      # tesseract.js 7.0.0, pinned with sha512
node Voice/screen/fetch-ocr.js                  # hun + eng traineddata into <Full>/tools/voice/tessdata, sha256-checked
```

Without them Kör still opens: the card says the OCR is missing, and typing the text, image search and saving all work.
