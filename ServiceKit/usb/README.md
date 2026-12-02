# ServiceKit/usb — Pendrive Műhely (USB workshop), Kulcstartó first

The plan is `docs/technician-pack/PLAN-USB.md` (answers TP-Q23..Q26 in its §9). This folder is the **cloud half** of
the Kulcstartó build (TP-Q26 B): the parts that run and are tested on Linux. Disks, UAC, KeePassXC and every Windows
check belong to the H: local session.

| Folder | What | State |
|---|---|---|
| `formats/` | readers + validators for `vrg-stick-recipe` v1, `vrg-stick-manifest` v1 (`STICK.json`), `vrg-keyring-profile` v1; `stick-verify.js` hashes a folder into / checks it against `STICK.json` | tested here |
| `recipes/templates/` | the six premade templates of PLAN-USB §2 | tested here |
| `keyring/` | `profile.json` (the setup page's presets, no secrets) | tested here |
| `keyring/setup.html` + `setup.js` + `setup.css`, `serve.js` | **K-3** the setup page, served on `127.0.0.1:8818` (`node ServiceKit/usb/keyring/serve.js --vault <stick>\kulcstarto.kdbx`); `model.js` maps entries to KDBX 4 via the vendored `kdbxweb` + `hash-wasm` (Argon2id, ChaCha20); `tokens.js` holds the expiry / picker rules | tested served in Chromium here; not yet opened in a real KeePassXC (H:) |
| `git-credential/` | **K-4** `git-credential-kulcstarto.js`: the git credential protocol, the token picker, PIN (3 tries, then locked), the 14-day expiry warning, `password_expiry_utc`, memory only; the vault behind an interface (`vault.js`) | tested here with a fake vault and real git pushing to a local smart-HTTP server; the `keepassxc-cli` driver and the Windows console prompter are for H: |
| `core/` | **K-1 plan**: `README.md` (detect, the SK-6 guard, backup, exFAT format, verify, `STICK.json`), `usb-core.ps1` stubs that all throw, `test/usb-core.Tests.ps1` (Pester 3.4, all pending except the ASCII rule) | **not built, not run**: the H: session builds it on a throwaway VHD |

Vendored (fetched, never committed): `node tools/fetch-vendor.js kdbxweb hash-wasm`. Both are npm-pinned with their
sha512 in `vendor-manifest.json`; `fetch-vendor.js` now refuses a registry digest that differs from a pinned one.

### What the vault holds (KeePassXC-compatible)

Standard fields (`Title`, `UserName`, `Password`, `URL`, `Notes`) plus KeePassXC's own `otp` (an `otpauth://` URI, so
KeePassXC makes the TOTP codes). Ours are custom fields with the `VRG.` prefix, which KeePassXC keeps:
`VRG.Kind`, `VRG.Preset`, `VRG.Behaviour` (auto / pin / manual), `VRG.Via`, `VRG.TokenName`, `VRG.Repos`,
`VRG.Expires`, `VRG.Host`, and the protected `VRG.PinHash` (an entry's own PIN). The stick PIN's check value sits on
the `Kulcstarto beallitas` entry. Groups: `Bejelentkezesek`, `Git tokenek`, `Tokenek`.

### git-credential-kulcstarto: the vault contract the H: driver must meet

```
listTokens()     -> [{ id, name, host, username, repos[], expires, behaviour }]     no secrets
release(id, pin) -> { ok: true, secret } | { ok: false, reason: 'pin' | 'locked' | 'missing' }
```

`release` checks the entry's own PIN (`VRG.PinHash`) or else the stick PIN (`Kulcstarto beallitas` entry), counts
wrong PINs (3, then locked for the process) and returns the token as a string in memory. The real driver reads the
open vault through `keepassxc-cli` (`ls`, `show -s -a Password`, `show -a VRG.*`) with the master passphrase taken
once per session; it must never pass the passphrase or a token on a command line or through a file. The helper
answers `https` only, never writes a file, and says why on stderr when it answers nothing (git then falls back).

## K-6: what registration will add (not done yet: paths are final only after H:)

Nothing here is in `launcher/vrg-menu.json` or `launcher/vrg-catalog.json` yet, on purpose (the cloud half's
brief). The H: session adds, in one change, then runs `node tools/check-start.js`, `node tools/check-catalog.js` and
`node tools/build-hub.js`:

1. **`servers`**: `{ "key": "U", "id": "kulcstarto", "name": "Kulcstartó · beállító lap", "port": 8818,
   "js": "{repo}\\ServiceKit\\usb\\keyring\\serve.js", "args": ["--vault", "<the stick's vault path>"] }`.
   Server keys in use today: 0-9 B C F H J K M N P R T V W; `U` is free. Port 8818 is free (a test checks it).
   The `--vault` argument depends on the stick's drive letter, so the menu item may instead start the opener on the
   stick (K-5) and pass the path itself; decide on H:.
2. **The menu entry goes inside A (Programok)** (the Founder's decision, 2026-12-02): a `programs` entry with key
   `K` (free there today; in use: 0-9 C D I N V W), e.g. `{ "key": "K", "name": "Kulcstartó · Pendrive Műhely",
   "hint": "beállító lap, stick készítő", "exe": "{repo}\\ServiceKit\\usb\\KULCSTARTO-MUHELY.cmd" }`. The `.cmd`
   (ASCII, CRLF, written on H:) starts the setup page server with the stick's vault path and offers the builder
   (K-1 core + K-2) and the two test suites (`node --test "ServiceKit/usb/test/*.test.js"`,
   `Invoke-Pester ServiceKit\usb\core\test`). No new top-level START key.
3. **`vrg-catalog.json`**: `pendrive-muhely` (type `application`, level `dev` until K-5 passes, parent `servicekit`,
   group `alkalmazasok`, sub `terep`, status `dev`, `from: ["dir:ServiceKit/usb"]`) and its child `kulcstarto`
   (type `feature module`, parent `pendrive-muhely`, `launch.server: "kulcstarto"`).
4. **`docs/desktop/INVENTORY.md` / `CLASSIFICATION.md`** refreshed (`node Dashboard/tools/inventory.js`,
   `node Dashboard/tools/classify.js`).
5. **The DV cookbook chapter** (`webagoly-work/data-vault`, `cookbook/usb-workshop/`): written from the working code
   after K-2 works (PLAN-USB §4, session B), never ahead of it.

Tests: `node --test "ServiceKit/usb/test/*.test.js"` (Node 22+; the quoted glob is needed on Node 22).

All fixtures are invented. Nothing here holds a real account, serial, password or token.
