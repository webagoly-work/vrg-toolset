# HEX on Android: the companion app

*HexPhone, 2026-12-23. The first frame in `Hex/phone/`: an app that opens, wears the HEX look and shows one feature at a time, offline.
The Android half has never been compiled; the state is in `reports/hexphone.md`. The desktop's side: `ARCHITECTURE.md`.*

## 1. The parts

```
MainActivity.java      one WebView, no network permission, two file actions, the back button
   │  hexHost: { id, do: 'read' | 'write', path, text? } → { id, ok, value? | code? }      the shell page only
shell page (web/)      https://shell.hex.invalid      switcher, settings, store.mjs (all storage rules)
   │  the desktop's own ui/bridge.mjs
feature page           https://<id>.hex.invalid       the desktop's own feature folder in an iframe, on its own origin
```

`tools/build.mjs` puts `web/` and the desktop's files together in `build/www` (not in git), and `www.json` lists every file with its source
and SHA-256. Everything comes from inside `Hex/`.

| Choice | Why |
|---|---|
| **`core/`, `design/`, `ground/` and the features are copied byte for byte** | One truth. A test compares every hash. |
| **Two files get another address:** `client.mjs` and `bridge.mjs` have `hex-app://` written in | An Android WebView gives a scheme of our own no real origin; `https` hosts have one. The page works the other addresses out from its own, so the browser test and the app use the same build. The build stops if one of the two lines is no longer found exactly once. |
| **`.hex.invalid`** | `.invalid` can never exist on the internet. |
| **A feature that names a connector stays out** (today MindSpace and Munkamenetek) | There is no connector on the phone. The settings page names them and says why. |
| **The settings and the last feature are in `hex-settings` v1** | The same file as the desktop's: `mix`, and `phone.feature` for what was open last. No new format. |
| **Java, one library (`androidx.webkit`)** | `addJavascriptInterface` would hand the file actions to every feature page too; the library's message line goes to the shell's origin only. Plain Java needs no Kotlin plugin, and a JDK can test two of the three classes. |

## 2. Storage

`web/store.mjs` follows `desktop/main/storage.mjs`: the same paths under the app's private folder, `hex-document` v1, a `.bak` of the last
good file, a broken file kept aside, a newer or foreign file never written over. The tests give the same files to both and compare the answers
and the files that come out. The host below it only reads and writes whole files (temp file, flush, rename).

A second host, in memory, stands in when there is no Android: for the browser and the tests. The settings page then says that nothing is kept.

The rules are written twice, because the desktop's use Node's files. If they move into `core/` one day, both can use one copy.

## 3. Behaviour

- **One feature at a time.** The one that leaves saves first (`onFlush`, 2 seconds at most). The shell also asks it to save when the app is hidden.
- **Back:** out of the settings, then to the feature before; with nothing left, the app is put away.
- **A link to a website does nothing** and the page stays: every foreign address is answered with "204 No Content".
- **No backup and no sync.** Android's own backup is switched off. The data is on the phone only, and removing the app deletes it.

## 4. Not there yet

Exchange with the desktop (not designed, `ARCHITECTURE.md` §7), connectors, feature commands (there is no palette, so the example's "Mai
dátum beszúrása" cannot be reached), the system's font size, an icon of its own, a signed release.
