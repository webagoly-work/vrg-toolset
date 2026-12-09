# GO REMOTE — the work lines while the Founder is away from the home desktop

*You were started with the codephrase **GO REMOTE**. Temporary: written 2026-12-07 by the Founder's rule, valid for
72 hours (until about **2026-12-10**) or until the Founder's next session started from the home desktop, whichever
comes first. After that this file is history: the session that sees it expired says so and goes back to `GO-MAIN.md`.*

## 0. The kit, and what is missing

| Have | Role while away |
|---|---|
| **Gaming laptop** (new, high-end, trusted) | **The local base.** The one working checkout for this window, Claude Code CLI, Node, Electron, the Android build. |
| **Phone** | VRG Mobile; second screen; hotspot if the travel router has no uplink. |
| **2 × Windows 8 laptops** | Secondary clients only: browser targets, a USB/serial station, a spare copy holder. Not dev machines (current Node, Chrome and Claude Code no longer run on Windows 8). |
| **Memory cards, USB sticks** | Off-machine copies (git bundles), the transfer path to the Win8 laptops, the OTG/USB kit. |
| **Travel router** (still boxed) | The kit's own LAN: laptop ↔ phone ↔ Win8 laptops, one uplink (hotel Wi-Fi, phone tether or cable). |

**Missing for 72 hours:** the home desktop, so `H:\VRG\...` (repo, `Full\tools`, `jobs`, `Backup`), `C:\VRG-master`
(VRG Master terminal), the BACKUP menu, the TL-WR1043ND, any USB device left at home, and **every commit on the
desktop's `main` that was not pushed** to GitHub or bundled to `%OneDrive%\VRG-offsite`.

*Laptop note (2026-12-09):* a `C:\VRG-master` on the laptop is a stand-in made there by hand; `vrg-master.ps1` is not in the repo, so the real VRG Master stays on the desktop.

## 1. Rules for this window (on top of CLAUDE.md and GO MAIN §5)

1. **One base, one branch.** The laptop clone is a temporary second checkout. Work on **`remote/2026-12`**, never on
   `main`; it is merged into `main` at home in the first desktop session (§4). Cloud sessions keep their `claude/*`
   branch and hand over to the laptop with a copy-paste prompt (the handoff rule).
2. **Start from the newest state.** On the laptop: `git fetch origin`, then compare with the newest bundle in
   `%OneDrive%\VRG-offsite` (`offsite.json` lists them). If the bundle has commits origin lacks, fetch from the bundle
   (`git fetch <x>.bundle main:offsite-main`) and branch from the newer one. Commits that are only on the desktop are
   out of reach: do not redo that work from memory, list it as "waiting for home".
3. **Backup = two copies off the laptop.** Push `remote/2026-12` to origin at the end of each session, and once a day
   write `git bundle create <stick>\vrg-remote-<date>.bundle --all` onto a USB stick or memory card. Never let the
   laptop be the only copy.
4. **H: paths stay in the repo as they are.** Do not rewrite `H:\VRG\...` paths for the trip. If a tool needs the
   layout, recreate it on the laptop and map it: the layout under `C:\VRG-H\VRG\Full\...` (what the Útravaló's
   `UTRAVALO.cmd` builds), then `subst H: C:\VRG-H` — START, check-start and the launcher see their usual paths.
   `subst` ends at logoff.
5. **Client data:** the laptop is trusted, so a job may be unzipped from `VRG-offsite` there, outside the repo, as on H:.
   Never onto a stick that leaves the bag, never onto the Win8 laptops.
6. **No secrets in transit.** Wi-Fi keys, router passwords, tokens: the Founder types them, nobody writes them down.

## 2. The lines, rewritten for this kit

| Line | While away | Needs | Waits for home |
|---|---|---|---|
| **Laptop setup** (first, R0) | Git, Node LTS, Claude Code; clone; `subst H:`; `node tools/check-start.js` and one suite per line as smoke tests | laptop + uplink | — |
| **Vezérlőmező / ModKit / night driver** | Fully workable on the laptop (CLI-local). A night run only if the laptop stays powered and on a trusted network. | laptop | Master-terminal glue (`C:\VRG-master`) |
| **START launcher, terminal family** | Code and self-tests on the laptop (`launcher\test\selftest.ps1`, `node --test launcher/test/terminals.test.js`). Desktop shortcuts only via `subst`. | laptop | VRG Master, the real desktop VRG folder |
| **VRG Asztal / Kokpit / Facility / Archive** | Fully workable: HTML + Electron on the laptop. | laptop | — |
| **Varler logo (power ON/OFF)** | Workable; the Mobile half via the phone (below). | laptop, phone | — |
| **VRG Mobile** | Two routes: **A** Actions builds the APK on every push → download it on the phone (no SDK needed); **B** JDK 17 + Android SDK on the laptop → `Mobile\mobile.cmd` builds and installs over USB. The BETA phone lists (M5, M7, M10, M13, M16, M20–M23, the Sketcher forks) can be worked through now: relay on the laptop, phone on the travel router's Wi-Fi. | phone, laptop | none, once R0 is done |
| **Planner, ROUTE, Topology** | Code and the 116 suites on the laptop. GO ROUTE still starts with the Founder's answers. | laptop | — |
| **CLA job** | Only with the job folder unzipped from `VRG-offsite` (rule 5). Otherwise questions only. | laptop | the live `jobs` folder |
| **VRG Kapu** | Setup steps 4–6 (share `VRG-Megosztott`, invite, 2FA) run through OneDrive from the laptop or the phone. | laptop / phone | — |
| **Kódváros** | Parked anyway; its network view measures the home desktop. | — | yes |
| **Weather, Térkép, Kocka, Böngésző** | Workable on the laptop with an uplink (`doctor --live` checks need internet). Böngésző on the phone: M68 checks. | laptop, uplink | — |
| **Firmware, ServiceKit CYD, ESP_lab** | Only for boards packed in the bag: `arduino-cli` on the laptop, or a Win8 laptop as the flashing station. | boards | boards left at home |
| **BRIDGE, Inventory** | Docs and code workable. | laptop | — |
| **BACKUP** | Replaced by rule 3 for the window. BACKUP 1–6 run again at home. | sticks | the real BACKUP |
| **OpenWrt** | **R-Q2 = A:** the travel router is the target. GO-OPENWRT's phases apply to it (P0 = its label and firmware; if it already runs OpenWrt, P3 shrinks to a check). The 1043ND waits for home. | travel router | the 1043ND |
| **Vándor mód (roam)** | This trip is its natural field test: the technician kit off-site. The Ubuntu-server mirror (TP-Q16) is still pending: remind the Founder whenever the network or server comes up. | all | the mirror |

## 3. New, short-lived packages (in order, stop at each ⏸)

- **R0 · Laptop base.** The **Útravaló** is one file on the stick, `docs/remote/utravalo/utravalo.html` (built from
  `kit.json` + `utravalo.template.ps1` by `build.js`). Opened on the laptop it lists every official download and saves
  `UTRAVALO.cmd` with the ticked items: it downloads, checks sha256/sha1, unpacks under `C:\VRG-H\VRG\Full`, asks
  before each installer, sets PATH / ANDROID_HOME, clones the OneDrive bundle onto `remote/2026-12`, offers
  `subst H: C:\VRG-H`. Then smoke tests and a first bundle back to a stick. ⏸
- **R1 · Travel-router LAN.** Unbox, note the model and firmware (photo of the label), set it up (the Founder types
  every password), put laptop, phone and one Win8 laptop on it; check the relay laptop ↔ phone across it. ⏸
- **R2 · Win8 laptops as clients.** Which browser runs there (Firefox ESR or the newest that installs), which VRG pages
  open from a stick (`file://` breaks localStorage: serve them from the laptop instead, e.g. `node MindMap/serve.js`
  on the LAN). Result: a short table in `docs/handoff/REMOTE-2026-12.md`. ⏸
- **R3 · Mobile phone lists** over the travel LAN (route A or B). ⏸
- **R4 · Home-coming merge** (§4).

## 4. Coming home (the first desktop session)

1. On the desktop: `git fetch origin`, `git status` (anything local first), then `git merge origin/remote/2026-12`
   into `main`; resolve; run the suites of the lines touched.
2. BACKUP 1 and 6. Then the stick bundles may be deleted.
3. Remove the temporary GO REMOTE pointer from `GO-MAIN.md` and `CLAUDE.md`; move this file to `docs/go-archive/`.
4. Remove the laptop's `subst H:` (it would shadow nothing at home, but must not become a habit).

## 5. Questions (answered 2026-12-07 unless marked open)

Answers: **R-Q1 = B** — not sure about the push, but BACKUP 6 ran. GitHub's `main` ends at `e988996` (2026-12-06 20:04,
"Varler power ON"); anything newer exists only in the OneDrive bundle, so R0 starts from the bundle and fetches origin
on top. **R-Q2 = A** — the travel router is the OpenWrt line's target for now (GO-OPENWRT P0–P5 apply to it once the
model is known; the 1043ND waits for home). **R-Q3 = A then B** — the signed release APK (`mobile-v1047`) first, then
the Android tools on the laptop. **R-Q4** open.


- **R-Q1** Was the desktop's `main` pushed (or bundled by BACKUP 6) before leaving? A: yes, both · B: only one · C: not sure → treat recent desktop work as out of reach.
- **R-Q2** The travel router: A: model first, then decide whether it becomes the OpenWrt line's target · B: keep it stock, OpenWrt stays the home 1043ND · C: skip routers for now.
- **R-Q3** The phone build: A: Actions APK (nothing to install) · B: full Android SDK on the laptop.
- **R-Q4** Which boards, if any, are in the bag?
