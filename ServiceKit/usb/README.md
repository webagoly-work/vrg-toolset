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

Vendored (fetched, never committed): `node tools/fetch-vendor.js kdbxweb hash-wasm`. Both are npm-pinned with their
sha512 in `vendor-manifest.json`; `fetch-vendor.js` now refuses a registry digest that differs from a pinned one.

### What the vault holds (KeePassXC-compatible)

Standard fields (`Title`, `UserName`, `Password`, `URL`, `Notes`) plus KeePassXC's own `otp` (an `otpauth://` URI, so
KeePassXC makes the TOTP codes). Ours are custom fields with the `VRG.` prefix, which KeePassXC keeps:
`VRG.Kind`, `VRG.Preset`, `VRG.Behaviour` (auto / pin / manual), `VRG.Via`, `VRG.TokenName`, `VRG.Repos`,
`VRG.Expires`, `VRG.Host`, and the protected `VRG.PinHash` (an entry's own PIN). The stick PIN's check value sits on
the `Kulcstarto beallitas` entry. Groups: `Bejelentkezesek`, `Git tokenek`, `Tokenek`.

Tests: `node --test "ServiceKit/usb/test/*.test.js"` (Node 22+; the quoted glob is needed on Node 22).

All fixtures are invented. Nothing here holds a real account, serial, password or token.
