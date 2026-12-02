# ServiceKit/usb — Pendrive Műhely (USB workshop), Kulcstartó first

The plan is `docs/technician-pack/PLAN-USB.md` (answers TP-Q23..Q26 in its §9). This folder is the **cloud half** of
the Kulcstartó build (TP-Q26 B): the parts that run and are tested on Linux. Disks, UAC, KeePassXC and every Windows
check belong to the H: local session.

| Folder | What | State |
|---|---|---|
| `formats/` | readers + validators for `vrg-stick-recipe` v1, `vrg-stick-manifest` v1 (`STICK.json`), `vrg-keyring-profile` v1; `stick-verify.js` hashes a folder into / checks it against `STICK.json` | tested here |
| `recipes/templates/` | the six premade templates of PLAN-USB §2 | tested here |
| `keyring/` | `profile.json` (the setup page's presets, no secrets) | tested here |

Tests: `node --test "ServiceKit/usb/test/*.test.js"` (Node 22+; the quoted glob is needed on Node 22).

All fixtures are invented. Nothing here holds a real account, serial, password or token.
