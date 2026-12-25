# PLAN-ROAM: Vándor mód (roaming workstation) for the Technician Pack and the VRG toolset (plan only)

*Written 2026-11-29 from the Founder's request. This is a plan; nothing is built until the questions in §10 are answered.
It extends `PLAN-SK.md` (SK-4 journal, SK-5 VRG shipping) and `PLAN-TP.md` (Scout → Core → Pack) on branch
`wt/technician-pack`, and reuses ServiceKit Terminal's phone-approved sign-in (branch `servicekit-terminal`).*

## 0. The request, made precise

On a PC that is not the Founder's (a relative's desktop, a client's laptop), the Founder wants to:

1. **Call in** the VRG Desktop with one authenticated step (a "protocol"), started from a private repo, a USB key or
   something better.
2. Have it **download and install itself** with the Founder's account, and get **the state of work from the home
   desktop**: the same Asztal layout, the same open pages and tabs, and the same terminals and Claude sessions, ready
   to continue. Terminals and browser windows are **already signed in**. Spending 20 minutes on passwords would defeat
   the purpose.
3. Work, then **end the session**. Before the window closes, a confirmation shows that everything synced and pushed.
4. On exit, be **signed out of everything automatically**, as a fallback, so nobody finds the account open.
5. Optionally choose **Felszámolás** ("fold up"). It sits below Exit and asks "Are you sure? Y/N". It closes
   everything and removes every program, file and trace the session installed or created. Repair and debug drivers
   stay. By default, the session's exports stay too.
6. In this mode, have **one `Launcher.exe` as the front door**: Launcher → (Kapu, if enabled) → Asztal. Every other
   program is reached from inside the Electron shell, not from START.cmd.
7. Have all of this in **both** the Technician Pack and the VRG toolset.

Plus a question: can the same thing run inside a **preconfigured VM or container** that deploys itself from the
protocol it was configured with? The answer is in §8.

### What the things you asked about are called

| Your words | Usual name | Name proposed here |
|---|---|---|
| fold up / erase itself, leaving nothing behind | **zero-footprint** or **leave-no-trace** mode; **self-uninstall on exit**; Tails calls its version **amnesic** | **Felszámolás** (Nyomtalan kilépés) |
| bring my home state to another PC and continue | **roaming workspace** / **session hand-off** (Apple calls the live version *Continuity / Handoff*) | **Vándor mód**, its state file the **Vándorcsomag** |
| the protocol that starts it | **enrolment** / **device pairing** with **bootstrap attestation** | **Behívás** (call-in) |
| signed out even if the window is killed | **session lease** with a **dead man's switch** | **Bérlet** (lease) |

## 1. The session, end to end

```
HOME DESKTOP (always the source of truth)        FOREIGN PC                              PHONE (VRG Mobile)
─────────────────────────────────────────        ──────────                              ──────────────────
[Asztal] "Vándorcsomag készítése" or auto at     1. one-liner / USB / Launcher.exe
 every Exit: layout, tabs, terminals, Claude        └ Scout: fingerprint, shows what is sent
 transcripts, git state → encrypted bundle       2. shows a QR + 6-digit code  ───────────────►  3. scan, see PC name / IP / time,
 → private repo `vrg-roam` (or home server)                                                         PIN or biometric, APPROVE
                                                 4. receives a per-session key  ◄──────────────    (phone re-wraps the bundle key
                                                    + short-lived tokens                             for this PC's one-time key)
                                                 5. per-user install, no admin (%LOCALAPPDATA%\VRG-Vandor)
                                                 6. pulls the bundle + repos, opens the Asztal
                                                    in the saved layout, terminals signed in
                                                 ... work ...
                                                 7. Exit → push branches + new bundle
◄────────────────────────────────── 8. "Szinkron kész" screen: N commits, bundle hash, ✓
 (next morning the home Asztal offers           9. sign-out ladder (§5) → tokens revoked
  "Vándor munkamenet érkezett: betöltöd?")      10. [Felszámolás?  Y/N] → journal replayed in reverse (§6)
                                                                                                11. phone shows "session closed,
                                                                                                    tokens revoked" (or the alarm, §5)
```

## 2. Behívás: the authenticated call-in, the options

You asked for the options beyond a private repo and a USB key. Here is the field, judged by what matters on someone
else's PC: **you should type no password on its keyboard** (it may have a keylogger), it should **work without
admin**, and **nothing reusable should be left behind**.

| # | Method | How it works | Typing on the foreign keyboard | Offline | Verdict |
|---|---|---|---|---|---|
| A | **Phone as the key (QR + approve)** ★ | The PC makes a one-time key pair and shows a QR code. VRG Mobile scans it and you approve with biometrics or a PIN. The phone re-wraps the bundle key and short-lived tokens for that one-time key and sends them (relay through the private repo or the home server). | none | no | **Primary.** Built from parts that already exist: ServiceKit Terminal's phone approval, VRG Mobile, and the Kapu's EC P-256 key (`Hub/src/access-pubkey.json`). |
| B | **Hardware security key (YubiKey or similar, FIDO2)** | The bundle key is wrapped with the FIDO2 `hmac-secret` extension (the age plugin `age-plugin-fido2-hmac` does this). Plug in, enter the PIN, touch. | the key's PIN only | **yes** | **Second factor and offline rung.** A key costs about 25–55 €. |
| C | **USB stick with an encrypted vault** | The stick holds Launcher.exe, a cached Vándorcsomag and the tools, encrypted (age, or a VeraCrypt container). Unlocking needs B or A, never the stick alone. | passphrase if used alone | **yes** | **The transport, not the key.** A lost stick must be worthless. |
| D | **Private GitHub repo + device flow** | `github.com/login/device` approved on the phone, as ServiceKit Terminal does today. | a code on the phone, none on the PC | no | **The transport for the bundle and the repos** (already proven). On its own it gives repo access, not the decryption key. |
| E | **Passkey (WebAuthn hybrid)** | Windows shows a QR and the phone's passkey answers over Bluetooth. | none | no | Good for **web logins** (Google, GitHub, claude.ai) inside the shell; needs Bluetooth on the PC. Use it where a site offers it. |
| F | **Tailscale (ephemeral node)** | A one-time auth key joins the PC to your private tailnet. Ephemeral nodes are removed when they go offline. The PC can then pull from the home desktop directly, or just remote into it. | none (the key comes via A) | no | **Optional rung.** It also allows a third mode: no install at all, just a remote desktop to home. |
| G | TOTP code (authenticator app) | You type a 6-digit code. | 6 digits | no | Fallback only. |
| H | Magic link by e-mail | A link in your mail opens the session. | your mail login | no | **No.** It signs your mailbox in on the foreign PC first. |

**Recommendation:** **A + D** by default: approve on the phone, data over the private repo. **B + C** for the offline
or "phone is dead" case. **E** for web sites inside the shell. **F** as an extra rung, later.

**Two factors, always.** Something you have (the phone, or the security key) **plus** something you know (the PIN or
biometric on that device). The PC itself is never trusted with a long-lived secret.

## 3. "Already signed in", honestly

Each signed-in thing has a different safe way to get there. The rule: **the foreign PC gets short-lived credentials,
held in memory, never copied from home.**

| Thing | How it arrives signed in | Lifetime | On exit |
|---|---|---|---|
| **git / GitHub** (`gh`, push and pull) | A **VRG Roam GitHub App** (your own, private) issues **expiring user tokens** (8 h, through the device flow approved on the phone). The token is handed to git through a credential helper that answers from memory only. | 8 h max | revoked through the API + forgotten |
| **Claude Code terminals** | Recommended: Claude's own `/login`, with the URL opened on the phone, once per session (about 30 s; ServiceKit Terminal already does this). Alternative: a `claude setup-token` token **kept on the phone or the home server**, released per session into the pty environment only (`CLAUDE_CODE_OAUTH_TOKEN`), never written to disk. Caution: that token lives a year and is revoked only from claude.ai. | session / 1 year | pty killed; `~/.claude` of this session wiped |
| **SSH to the Ubuntu server** | An SSH **certificate** signed for 8 h by your CA (`ssh-keygen -s ... -V +8h`), with its key in `ssh-agent` memory | 8 h | agent killed |
| **Browser panes in the Asztal** | An **in-memory Electron partition** (a name without `persist:`) in Vándor mód, so cookies die with the process. Sign-in through **passkeys on the phone** (E) where the site has them. | until exit | the partition is gone |
| **Asztal's own secrets** (`Dashboard/shell/lib/secrets.js`, DPAPI) | In Vándor mód the store is a **RAM-only map**, filled by the call-in. Nothing goes to `secrets.bin`. | until exit | gone with the process |

**What cannot be done well:** copying home browser cookies (Google, Microsoft) to another PC. Google now binds session
cookies to the device (Device Bound Session Credentials), so copied cookies fail or trigger a security alert. Opening
the same **list of pages** is easy (§4). Being logged in to Gmail on them still takes one phone-approved sign-in per
site, which a passkey makes a 5-second step.

## 4. What syncs: the Vándorcsomag

One file, `{ "format": "vrg-roam-bundle", "version": 1 }`, encrypted with **age** (X25519, to the phone's and the
security key's recipients; a small, auditable format). It holds **pointers and state, not the repos**: the repos travel
as git.

| Part | Source today | In the bundle |
|---|---|---|
| Asztal layout tree, Lapok (sheets), window grid | `Dashboard/shell/lib/layout.js` (`{v:1, root}`), `sheets.js`, the user dir | as is |
| Open panes and their state (files, term, web, note, sessions, …) | the layout tree's `pane.state` | as is |
| Web panes: URL list, scroll, zoom | `web.js` / `views.js` | URLs + state, **no cookies** |
| Terminals: cwd, shell, title, scrollback tail | `pty.js`, `claudeterm.js` | cwd + last 2 000 lines (optional) |
| **Claude sessions**, to `claude --resume` them | `~/.claude/projects/<proj>/<id>.jsonl` | the transcripts of sessions open at exit, so `--resume <id>` continues them |
| Work in progress in each repo | git | **pushed as commits** to `roam/<date>` branches (never `main`, never `--force`, as `vrg-git.ps1` does with `launcher-collect`); uncommitted work as a WIP commit, so nothing waits in a working tree |
| Notes, post-its, bookmarks, palette history | `notes.js`, `postit.js`, `bookmarks.js` | as is |
| Which tools / programs the session needs | the layout + `vrg-catalog.json` | a list of catalog ids, so the install picks only those (fast) |

**Not in it, ever:** tier C content (client data, prices, transcripts of client jobs, per `PLAN-SK.md` SK-5), `.pdf`s,
`Planner/home`, secrets. The bundle builder runs the **same deny check as SK-5**, and refuses to build if one matches.
Client job folders reach the PC only when you open one on purpose, and then they are listed for Felszámolás.

**Conflicts.** Home is the source of truth. A bundle carries the hash of the bundle it started from. If home moved on
meanwhile (you worked at both), the Asztal at home shows both states side by side. Nothing is merged silently, and git
branches never collide, because the roam branches are separate.

**Where it lives.** A new private repo `vrg-roam` (bundles only: small, encrypted, history kept for 30 days), or the
Ubuntu server. The relay for A (the QR hand-off) uses the same place.

## 5. Ending the session: sync confirmation and the sign-out ladder

**Exit (Kilépés)** runs, in order, and shows each step on one screen:

1. Every repo: WIP commit → push to `roam/<date>`. If a push fails, it stays on screen with **Retry / save to USB /
   leave**. It never silently drops work.
2. New Vándorcsomag → pushed. The screen shows "**Szinkron kész** – 3 repó, 7 commit, csomag a1b2…, otthon látható".
3. The sign-out ladder (below).
4. Below Exit: **Felszámolás** (§6).

**The sign-out ladder.** Each rung covers the case where the one above did not run:

| Rung | When it fires | What it does |
|---|---|---|
| 1. Clean exit | you press Exit | revokes the GitHub App token through the API; kills ssh-agent and the ptys; clears the in-memory partitions; tells the phone |
| 2. Window killed / app crash | the Electron main process dies | a tiny watchdog process (started at call-in) notices, then does rung 1 from its own memory copy of what to revoke |
| 3. Power off / the watchdog killed | nothing on the PC can run | **the lease (Bérlet):** the session sends a heartbeat to the relay every 2 min. With no heartbeat for 15 min, the home server or the phone revokes every token it issued, by itself. |
| 4. You notice later | any time | VRG Mobile: **"Minden vándor munkamenet leállítása"** revokes all roam tokens at once |
| 5. Nothing at all ran | — | by design, every credential **expires within 8 h** anyway, and none was ever on disk |

Rung 3 is the one that makes "nobody finds it open with my account" true even when someone pulls the plug.

## 6. Felszámolás: leave-no-trace removal

It is the uninstaller **already planned in SK-4**, replayed automatically for one session instead of chosen package by
package in the Installer.

- **One journal per session** (`{ "format": "vrg-kit-journal", "version": 1 }`, SK-4). Every file, folder, registry
  key, PATH entry, scheduled task, shortcut and Windows feature the session added is recorded **as it is added**.
- **The install is per-user and needs no admin by default**: `%LOCALAPPDATA%\VRG-Vandor`, Node, Git and Electron
  portable, no system-wide installers. Then there is almost nothing outside one folder to undo, and no UAC prompt on a
  relative's PC. Anything that needs admin (a driver, a Windows feature) is asked separately and journalled as such.
- **The traces outside the folder are swept too**, from a fixed list. Each item is journalled when touched and shown
  before removal:
  - PowerShell history (PSReadLine `ConsoleHost_history.txt` lines added this session);
  - the git global config and credential entries (Windows Credential Manager `git:` / `gh:` targets);
  - `~/.claude` and `~/.config/gh` if this session created them;
  - npm / Electron caches;
  - the Windows Terminal state;
  - Recent files and Jump Lists entries pointing into the session folder;
  - the session's `%TEMP%` subfolder;
  - Start Menu / desktop shortcuts.
- **Kept by default:**
  1. **drivers** installed for repair or debugging, listed with how to remove them by hand;
  2. **the exports folder** (default `Desktop\VRG-export-<date>`, or the USB stick), shown on the confirmation screen.

  Both can be unticked.
- **The confirmation:** "Biztos? (I/N)" plus the dry-run list (N files, M registry keys, K MB). Per TP-Q05 B, deletion
  is permanent.
- **Removing itself.** A running exe cannot delete its own folder. Launcher.exe copies a tiny `felszamol.cmd` to
  `%TEMP%`, starts it and exits. The script waits for the PID to end, deletes the folder, then deletes itself. Files
  that stay locked are scheduled for deletion at the next reboot (`MoveFileEx` with `MOVEFILE_DELAY_UNTIL_REBOOT`). A
  final toast or console line says "Felszámolva, N elem, 0 maradt" (or which ones remain and why).
- **It runs after the sync and the sign-out, never before.** If the sync failed and you did not save to USB,
  Felszámolás refuses: "nem szinkronizált munka maradna el".

**What it is not.** It removes files. It does not forensically wipe them: on an SSD a deleted file cannot be reliably
overwritten, and Windows keeps its own records (Prefetch, the Event Log, Defender history), which need admin to touch.
The kit leaves those alone. The protection is that **nothing secret is written to disk in the first place** (§3). An
optional rung, **Sandbox mode (§8)**, gives a real "nothing touched the host" guarantee on PCs that have it.

## 7. Launcher.exe: the Asztal as the front door

- **One Electron app**, the existing Asztal shell (`Dashboard/shell`), packaged as a **portable exe** with its runtime
  inside (no `H:\VRG\Full\tools\electron` needed).
- **The boot route:** Launcher → (Kapu, when enabled: the sign-in and allowed-list check, `Hub/`) → Asztal. In Vándor
  mód, the Kapu step **is** the call-in screen: the QR and the approval.
- **START becomes a page inside it.** The registry `launcher/vrg-menu.json` already drives both START and the Asztal's
  acts (`launch.act` in `vrg-catalog.json`). The Asztal gets a "Programok / Eszközök" pane that runs the same acts, so
  START.cmd stays for the home dev machine but is not needed on a foreign PC.
- **It is relocatable today.** `Dashboard/shell/lib/paths.js` already reads the home from `VRG_DESK_HOME`, and
  partitions are parameters (`views.js`). Vándor mód sets `VRG_DESK_HOME` to the session folder, switches partitions
  to in-memory and the secrets store to RAM.
- **Code signing.** An unsigned `Launcher.exe` from the internet gets a SmartScreen warning and may be blocked by Smart
  App Control. Options: Azure Trusted Signing (about 10 USD a month), or run from a stick, where there is no Mark of
  the Web. See TP-Q19.

**Free ways around SmartScreen** (TP-Q19, asked 2026-11-30). SmartScreen reacts to the **Mark of the Web** (MOTW), the
"downloaded from the internet" tag that browsers and mail clients put on a file.

| Free option | How | Limits |
|---|---|---|
| **No MOTW: run from the stick** | Files on a FAT32 / exFAT stick carry no MOTW. | Only when you carry the stick. |
| **No MOTW: the Scout downloads it** | `curl.exe` / PowerShell downloads add no MOTW. The Scout one-liner fetches the Launcher zip, checks its SHA-256 against the hash in the Scout, extracts it and starts it. | It is the one-liner that you trust, so it must stay short and show its source (PLAN-TP §2). |
| **Microsoft-signed hosts** | The Asztal page runs in Edge's app window (`msedge --app=...`, signed and on every Win10/11 PC) with a signed `node.exe` (OpenJS Foundation) as the back end, so no own exe runs at all. | Electron-only features (pty, WebContentsView panes) need a port: a reduced "Launcher Lite". |
| **SignPath Foundation** | Free certificate-backed signing for **open-source** projects, built by CI from a public repo. | Only the public Technician Pack repo (TP-Q01) could qualify, with an OSI licence. The private toolset cannot. |
| Self-signed certificate | Free to make. | Trusted only where you install it. Installing your own root certificate on someone else's PC is wrong. **Not an option.** |

Not free: **Azure Trusted Signing** (about 10 USD a month, identity check, availability for individuals varies by
country) and **Certum's open-source certificate** (cheap, yearly, a card reader). **Smart App Control**, which is on
only on some fresh Windows 11 installs, judges unsigned exes **with or without MOTW**. Of the free options, only the
Microsoft-signed hosts get past it.


## 8. The VM / container question

**Yes, it is feasible, and in one form it is the best version of Felszámolás.** It is a rung on the ladder, not the
default, because a random PC often cannot run it.

| Backend | Needs on the foreign PC | What you get | Problem |
|---|---|---|---|
| **Windows Sandbox** ★ when present | Windows Pro/Enterprise/Education, virtualisation on in the BIOS, the feature enabled | A clean Windows that is **destroyed on close: true zero-footprint for free.** The `.wsb` file's `LogonCommand` runs the Scout with the protocol inside, so it deploys itself. | Off by default. Turning it on needs **admin + a reboot**, and then it stays on unless SK-4 journals and reverts it. Home editions don't have it. Every start installs from scratch (a few minutes; a cached Pack on the stick makes it faster). |
| QEMU + WHPX | Hypervisor Platform enabled (admin, reboot) | a preconfigured Linux or Windows VM image on the stick, with a throwaway overlay | big image (GBs); the Asztal is Windows-first, so a Linux guest means a port |
| QEMU TCG (no admin) | nothing | runs anywhere | too slow for Electron + Claude work: fine for quarantine, not for a workday |
| **Boot from your own stick** (Ventoy + a persistent, encrypted Linux or Windows-To-Go-style image) | permission to reboot the PC from USB | **never touches the host disk at all**; your environment, preconfigured | the BIOS boot menu, Secure Boot, BitLocker prompts; a relative may not want their PC rebooted |
| Docker / WSL | already installed | — | rarely there; installing WSL is admin + reboot + a heavy footprint. Not a fit. |

**Recommendation:** Vándor mód **picks a backend from the fingerprint** (SK-3's `env.ps1`), as SK-7's ladder does
(TP-Q08 A):

1. Sandbox already enabled → offer **Sandbox mode**. The protocol runs inside, the work syncs out, and closing it
   is a Felszámolás with a guarantee.
2. Otherwise → **direct per-user install with Felszámolás** (§6). This is the default.
3. For your own laptop or a PC you may reboot → **your stick boots your environment**.

The Sandbox config is just a `.wsb` generated from the same `vrg-safe-profile` (SK-7) with an extra
`roam: { protocol, relay }` block. **One protocol, three hosts.**

## 9. Work packages (after the answers)

Each package has its acceptance test. The ones marked 🪟 can only be proven on Windows (the local H: list).

| WP | What | Builds on | Done when |
|---|---|---|---|
| **RM-1** | `vrg-roam-bundle` v1: builder at home (from the Asztal at Exit, or on demand), reader, deny check, age encryption | layout.js, sheets.js, SK-5 deny list | a fixture desktop round-trips byte-equal; a planted client file stops the build |
| **RM-2** | Vándor mód in the Asztal: `VRG_DESK_HOME` to the session folder, in-memory partitions, RAM secrets store, restore the bundle's layout, tabs and terminals, `claude --resume` the open sessions | paths.js, views.js, secrets.js, claudeterm.js | 🪟 a bundle from H: opens on a second PC in the same layout, with the same tabs and resumable sessions |
| **RM-3** | Behívás A: one-time key + QR, VRG Mobile approve screen (PC name, IP, time, PIN or biometric), key re-wrap, relay via `vrg-roam` | ServiceKit Terminal gate.ps1, VRG Mobile, the Kapu key | a denied or expired QR gives nothing; an approved one gives exactly one session key |
| **RM-4** | Credentials: the VRG Roam GitHub App (expiring tokens), the memory-only git credential helper, SSH certificates, the Claude sign-in path (TP-Q17) | ServiceKit Terminal device flow | no secret appears in any file under the session folder or the user profile (scanned) |
| **RM-5** | Exit: push to `roam/<date>`, new bundle, the "Szinkron kész" screen, the sign-out ladder rungs 1–2 (watchdog) | vrg-git.ps1 rules | 🪟 killing the Electron process still revokes the token within 30 s |
| **RM-6** | The lease (rung 3) + the phone's "stop every roam session" | the relay, VRG Mobile | with the network cut, every token is revoked 15 min after the last heartbeat |
| **RM-7** | Felszámolás: the per-session SK-4 journal, the trace sweep list, keep drivers and exports, the dry run, the I/N confirmation, the self-delete via `%TEMP%` | **SK-4** (must exist first) | 🪟 on a clean VM: call-in → work → Felszámolás leaves the before/after diff empty, except the exports folder |
| **RM-8** | Launcher.exe: the portable Electron package, the Launcher → Kapu → Asztal route, START acts as an in-shell pane | Dashboard/shell, Hub, vrg-menu.json | 🪟 runs from a stick and from `%LOCALAPPDATA%` with nothing else installed |
| **RM-9** | Behívás B + C: the security-key unlock (FIDO2 hmac-secret) and the USB vault with a cached bundle and Pack, for offline use | SK-5 VRG shipping | 🪟 phone off, network off: stick + key + PIN opens yesterday's state |
| **RM-10** | Sandbox mode: a `.wsb` with `LogonCommand` → the Scout with the protocol; the work syncs out; close = gone | SK-7 | 🪟 on Win11 Pro, a session in the Sandbox pushes its work, and the host diff is empty |
| **RM-11** | Registration in both products: the Technician Pack's Core gets a "Vándor" module; the toolset gets the `launcher/vrg-menu.json` + `vrg-catalog.json` entries, `check-start`, `check-catalog`, `build-hub` | — | both checks pass |

**Order:** RM-1 → RM-2 can start now (pure JS, testable here). RM-3, RM-4 and RM-5 next. RM-7 waits for SK-4.
RM-8 and RM-10 run in parallel later.

## 10. Questions for the Founder (TP-Q15…)

### Answers (2026-11-30)

- **TP-Q15 A**: phone (QR + approve) by default; USB vault + FIDO2 security key + PIN as the offline rung.
- **TP-Q16 C, staged**: both, repo first. **Build only the repo side now** (private repo `vrg-roam`). The Ubuntu
  server mirror waits: **remind the Founder once the Ubuntu server is up and running.**
- **TP-Q17 B**: a `setup-token` kept on the phone / home server and released into the terminals' memory per session
  (`CLAUDE_CODE_OAUTH_TOKEN` in the pty environment only, never on disk). Consequence: the lease (RM-6) and the phone's
  "stop every roam session" cannot revoke this token. Only claude.ai can. So the phone's stop screen must also link to
  claude.ai's session settings, and RM-4 must prove the token never reaches a file, a crash dump or a log.
- **TP-Q18 A**: Exit = sync + sign-out; Felszámolás offered every time, preselected on a PC not marked trusted.
- **TP-Q19 (2026-12-02)**: free options 1 (run from the stick) and 2 (the Scout downloads it, no MOTW) by default;
  option 3 (Microsoft-signed hosts) later, as the fallback for PCs with Smart App Control on. Paid signing is not
  planned. The stick side becomes a template of the USB workshop (`PLAN-USB.md`).
- **Smart App Control and admin rights** (asked 2026-12-02): an admin **cannot** allow one file past Smart App
  Control. It has no per-file exception or allow-list, and elevation does not matter. The only way is the PC owner
  turning Smart App Control **off** for the whole PC. On older Windows 11 builds that cannot be turned back on without
  a reinstall. The kit never does it. If the owner chooses it, the kit shows what it means and writes it into the job
  report. The step-down is option 3. To check on H: **option 3b**: run the app folder with the **stock
  `electron.exe`** from the official release, which is Authenticode-signed (check with `Get-AuthenticodeSignature`),
  instead of a repacked `Launcher.exe`. The Asztal already starts this way (`electron.exe Dashboard\shell`). If the
  signature holds, Smart App Control passes it, and no port to Edge is needed.
- **TP-Q20 A**: Sandbox mode only when the feature is already enabled; never enable it on someone else's PC.
- **TP-Q21 C**: ask each time. The exit screen lists each repo's changes and offers, per repo: WIP commit to
  `roam/<date>` / stash into the bundle / leave. **Felszámolás still refuses** while a repo has unsynced changes that
  were answered "leave".
- **TP-Q22 A**: Vándor mód / Behívás / Felszámolás / Bérlet.

### The questions as asked

★ = recommended.

| Id | Question | Options |
|---|---|---|
| TP-Q15 | The call-in's key | ★A phone (QR + approve) by default, security key + USB vault as the offline rung · B USB stick + PIN only · C GitHub device flow only (as today; no encrypted state) |
| TP-Q16 | Where bundles and the relay live | ★A a new private repo `vrg-roam` · B the Ubuntu server · C both (repo first, server as a mirror) |
| TP-Q17 | Claude Code in a roam session | ★A Claude's own `/login`, approved on the phone, each session (≈30 s, nothing long-lived travels) · B a `setup-token` kept on the phone or the home server and released into memory per session (instant, but a 1-year token is exposed while it is in use) |
| TP-Q18 | Default exit | ★A Exit = sync + sign-out; Felszámolás is offered every time, preselected on a PC not marked trusted · B Felszámolás by default on every foreign PC · C Exit only, Felszámolás from the menu |
| TP-Q19 | Launcher.exe signing | ★A run from the stick unsigned for now, Azure Trusted Signing once Launcher.exe is downloaded from the web · B sign from day one · C never sign (SmartScreen warning accepted) |
| TP-Q20 | Sandbox mode | ★A offer it when already enabled; never enable the feature on someone else's PC without asking · B enable it when possible (admin + reboot, journalled, reverted) · C skip VMs for roaming |
| TP-Q21 | Uncommitted work at Exit | ★A WIP commit to `roam/<date>` (nothing is left only in a working tree) · B a stash inside the bundle · C ask each time |
| TP-Q22 | Name | ★A Vándor mód / Behívás / Felszámolás / Bérlet · B other names you prefer |

## 11. What this plan will not promise

- **Forensic erasure** of a host disk. It removes files; it does not shred them (§6). For that guarantee, use Sandbox
  mode or boot your own stick.
- **Copied web logins.** The page list comes along; Google and Microsoft sessions need one quick passkey sign-in each
  (§3).
- **Safety on a compromised PC.** A keylogger or remote-access tool already on the foreign PC can watch the session
  while it runs. The design limits the damage: no passwords typed, short-lived tokens, a lease that revokes them. It
  does not make an infected PC safe. The Scout's fingerprint flags an unknown remote-access tool it sees running, and
  you decide.
- **Getting around policy.** On a managed PC that blocks scripts or unsigned exes, the Pack's failure ladder applies
  (`PLAN-TP.md` §3): it reports the block and steps down. It never tries to defeat the block.
