# Dictation (Diktálás) — user manual

*Version 2026-11-29, English first. Hungarian comes later, once the English path is settled.*

Dictation turns what you say into text in a VRG Asztal text box: the Vezérlő's prompt box, a search field, a note. It runs offline
on this PC. The audio never leaves the machine and is never saved. Speaking never sends anything: you read the text, then press
Send yourself.

---

## 1. Before the first use

Dictation needs a speech engine and a model in `H:\VRG\Full\tools\voice`. On this PC both are already installed. On another PC:

```powershell
node H:\VRG\Full\Planner_VRG_U100\Voice\fetch.js engine engine-cuda turbo
```

| Piece | What it is | Size |
|---|---|---|
| `engine` | whisper.cpp v1.8.3, CPU build | ~10 MB |
| `engine-cuda` | the same engine for NVIDIA cards (CUDA 12.4), needs only the NVIDIA driver | 439 MB |
| `turbo` | the speech model (large-v3-turbo) | 547 MB |
| `small` | a smaller, faster model, weaker accuracy | 190 MB |

Every download is checked against the hash pinned in `Voice/voice-manifest.json`. `node Voice/fetch.js --list` shows what is
installed.

**Without an NVIDIA card** the CPU build is used. turbo is too slow for it (about 50 s per sentence on an i5-10400F), so there
set `voice.model` to `small` (see section 6).

## 2. Turn it on

Dictation is **off** until you turn it on, because when it is on, the microphone stays open.

1. Open the **Vezérlő** in the VRG Asztal.
2. **Right-click the 🎤 button** next to the prompt box. The pane answers *"Diktálás bekapcsolva (F9 nyomva tartva)."*
3. The model loads in the background (2–5 s). From then on it stays loaded until you turn dictation off.

Right-click 🎤 again to turn it off: the microphone closes and the engine stops.

## 3. Dictate

**Hold, speak, let go.**

1. Click into the text box you want to fill.
2. **Hold F9** (or hold the 🎤 button with the left mouse button).
3. Speak. A red dot and **DIKTÁLÁS** appear under the box, and the words appear in the box as you speak. Words still being worked on
   are selected and the box has a dashed red outline.
4. **Let go.** About 3 s later the final text replaces the provisional words. The cursor goes after it and the pane sees the text as
   if you had typed it.

Tips:

- **Start speaking right away.** The last 0.3 s before the key press is kept, so the first word is not cut off.
- **Selected text is replaced** by what you say. With no selection, the text goes in at the cursor.
- **Esc while holding** cancels. Nothing is written, and the provisional words are removed.
- **One recording at a time.** A new press cancels the one still running.
- **At most 5 minutes per press.** For longer text, dictate in parts.
- **A press with only silence or room noise writes nothing** (the silence gate). Without it, the model invents words on silence.

## 4. What it hears well, and what it doesn't

Measured 2026-11-26 and 2026-11-29 on this PC (GTX 1050 Ti, turbo, the CUDA build):

| | |
|---|---|
| English accuracy | about 98 % of words right (WER 1.7 %) |
| First words on screen | about 2.5–3 s after you start |
| Final text | about 3 s after you let go |
| CPU load while speaking | about 20 % |

- **Our names** (VRG, Planner, Kapu, Vezérlő, Rétegverem, the GO phrases, job codes) are passed to the model as a vocabulary hint,
  so they usually come out right. They can still come out lowercase ("planner").
- **Numbers** come out as digits ("32 A", "2300 W").
- **Punctuation** is added by the model. Say the sentence naturally, not word by word.
- **Hungarian** works, but less well (about 75 % of words right) and is not the default yet. See section 6 to switch.
- The words shown while you speak may change. Only the final text counts.

## 5. Where it works, and where it doesn't

- **Works:** text boxes on the VRG Asztal's own page (the Vezérlő, search fields, notes, the panes' inputs).
- **Does not type into other programs.** A browser tab, an app view inside the Asztal, Word or any other window never gets the
  dictated text. This is on purpose: spoken words never type into another program.
- **No text box in focus** (or Shift + F9): the press becomes a **voice command** for the Parancs-héj, not dictation. Commands are a
  separate feature with their own manual (to come).
- The key only works while the VRG Asztal window has the focus.

## 6. Settings

Settings live in `H:\VRG\Full\home\desktop\founder\settings.json`. Change them while the Asztal is closed, then start it again.

| Setting | Default | Values | What it does |
|---|---|---|---|
| `voice.enabled` | `false` | `true` / `false` | on / off (the same as right-clicking 🎤) |
| `voice.key` | `"F9"` | `F1`…`F12`, `Pause`, `ScrollLock`, `Insert`, `CapsLock`, `ContextMenu`, `AltRight`, `ControlRight` | the key you hold |
| `voice.lang` | `"en"` | `"en"`, `"hu"`, `"auto"` | the language you speak. `auto` guesses on every press and doubles the wait (and once heard Hungarian as Portuguese) |
| `voice.model` | `"turbo"` | `"turbo"`, `"small"` | turbo = accurate; small = quick, weaker |
| `voice.engine` | `"auto"` | `"auto"`, `"cuda"`, `"cpu"` | auto = the CUDA build when installed, and the CPU build if it does not start |
| `voice.gate` | `200` | `0`…`3000` | how loud a press must get before it counts as speech. Raise it in a noisy room, lower it for a quiet microphone; `0` = off |

## 7. When something goes wrong

| What you see | Why | What to do |
|---|---|---|
| *"A diktálás ki van kapcsolva."* | dictation is off | right-click 🎤 |
| *"Nincs letöltve a beszédmotor / beszédmodell"* | the engine or model is missing | run the `fetch.js` line in section 1 |
| *"A beszédmotor nem indult el."* | the engine did not start (no NVIDIA driver with `voice.engine = cuda`, a broken download) | set `voice.engine` to `auto`; run `node Voice/fetch.js --list` |
| *"A mikrofon nem érhető el"* | no microphone, or Windows blocks it | Windows Settings → Privacy → Microphone: allow desktop apps |
| You spoke, nothing came | too quiet for the silence gate | speak closer, or lower `voice.gate` (try 100) |
| Wrong language, odd words | `voice.lang` does not match what you speak | set `voice.lang` to the language you speak |
| Very slow (tens of seconds) | the CPU build with turbo | install `engine-cuda`, or set `voice.model` to `small` |
| *"A felismerés hibára futott."* | a decode failed | press again; if it repeats, restart the Asztal |

## 8. Privacy

- Audio stays in memory while you hold the key and is dropped when you let go. It is never written to disk.
- The text goes only into the box you dictate into. No transcript is logged (only lengths and timings).
- The engine listens on 127.0.0.1 only. Nothing goes to the internet.
- The microphone is open only while dictation is on. The VRG Asztal's own pages may use the microphone only then, and the camera
  only for one shot right after you press Fotó in the Vezérlő.

---

*For developers:* the engine side is `Voice/engine/` (host, whisper-server adapter, silence gate), the app side
`Dashboard/shell/lib/voice.js` and `Dashboard/page/voice.js`. Tests: `node --test Voice/test/` and `node Dashboard/test/run.js WP-54`.
The work log is in `docs/desktop/LOG.md` under WP-54.
