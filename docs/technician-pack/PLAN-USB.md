# PLAN-USB: Pendrive Műhely (USB workshop): one modular storage core, many stick builders (plan only)

*Written 2026-12-02 from the Founder's request, as the "method 1" tangent of `PLAN-ROAM.md` (run from the stick).
This is a plan. Nothing is built until the questions in §9 are answered. First goal: the standalone **Kulcstartó**
(§5).*

## 0. The request, made precise

The same capability came up in several places:

- the Technician Pack's second-USB builder (SK-6);
- Containment's `STICK.cmd`;
- Vándor mód's USB vault (RM-9);
- the Scout and Launcher stick (TP-Q19).

The Founder wants it as **one modular core** with interchangeable modules, built the VRG way: a builder that puts out
variants.

1. **Detect** the sticks that are plugged in.
2. **Save** their contents first, if wanted.
3. **Reformat** each stick into the shape its job needs.
4. **Fill** it with content chosen from a growing list.

Stick types named so far:

- a **signing / token key stick**;
- a **deployer stick**: solo programs from the catalogue, custom modular sets, bundles;
- a **master-key stick** (Kulcstartó): website logins and tokens, encrypted, filled offline through a small setup page.
  Each login is handled automatically or behind a 4-digit PIN.
- and the ones above (boot media, the kit, the Vándor stick).

Where things go:

| What | Where |
|---|---|
| The core + modules + full builder | the Technician Pack (`ServiceKit/` → TP), with **premade templates** |
| The cookbook (recipe + rebuild instructions) | **DV** (`webagoly-work/data-vault`) |
| A standalone, offline, local desktop builder | for the Founder's own use |
| **First of all** | a standalone **Kulcstartó** (passkey / password stick) with the Founder's coding logins: Windows, Gmail, GitHub, Claude, and several git fine-grained tokens to choose from |

## 1. Architecture: one core, modules, recipes

```
Pendrive Műhely
├─ CORE (Tárolómag)       detect → guard → backup → format → fill → verify → eject
│   └─ the SK-6 disk guard is the only door to any write
├─ MODULES                each one: manifest {needs, layout, files, setup page}, own tests
│   boot · kit · deployer · roam · keyring · signer · container · backup
├─ RECIPES                {format:"vrg-stick-recipe", version:1}: layout + modules + options
│   premade templates ship with the TP; a user recipe is saved like a loadout
└─ BUILDER                full (TP) · standalone offline (desktop) · single-module (Kulcstartó)
```

**The core's steps.** Every one is shown on screen and journalled.

1. **Detect.** List USB disks with bus type, model, serial, size and partitions. A newly inserted disk is
   highlighted, the "insert the stick now" pattern from SK-6.
2. **Guard.** The SK-6 rules:
   - never the kit's own disk, the system disk or the boot disk;
   - USB only, within the size cap (TP-Q10: 256 GB);
   - BitLocker volumes are refused;
   - the user types the size or the last 4 characters of the serial;
   - the disk is re-read by `UniqueId` just before writing.
3. **Backup.** Copy the stick's files into `backups/<serial>/<stamp>/`, with a SHA-256 manifest. A full image of the
   whole stick (`.img`) is an option. The backup is checked before the format may run.
4. **Format.** To the recipe's layout (§2). Formatting needs admin, asked through UAC.
5. **Fill.** Each module writes its files and its manifest entry.
6. **Verify.** Re-hash everything against the manifest. The result is written to `STICK.json` on the stick, so any
   later run (or a bare `sha256sum`) can check the stick.
7. **Eject** safely.

**The seams** (DV P1). The recipe, the manifest and `STICK.json` are plain JSON with `{format, version}`. Modules are
folders with a manifest, so adding one adds an item to the "growing list" without touching the core.

## 2. Modules and their stick layouts

| Module | What it puts on the stick | Layout | Builds on |
|---|---|---|---|
| **boot** | Ventoy + ISOs (Windows 10/11, Ubuntu, own legacy ISO), `ventoy.json` | GPT, Ventoy | SK-6 |
| **kit** | Scout + Core + chosen Pack, offline cache | exFAT (no MOTW, TP-Q19 option 1) | PLAN-TP |
| **deployer** | solo programs, custom sets and bundles from the catalogue, with hashes and the SK-4 install journal logic | exFAT | SK-1, SK-2, SK-5 |
| **roam** | Launcher, the cached Vándorcsomag, the offline unlock | exFAT + the encrypted vault file | PLAN-ROAM RM-9 |
| **keyring** | **Kulcstartó**: the encrypted login vault + its opener | exFAT, or a small second partition | §5 |
| **signer** | signing keys (SSH signing key, age identity, the `minisign` key for release manifests), encrypted | inside the keyring vault | §6 |
| **container** | a frozen VM image + profiles | exFAT / NTFS (images over 4 GB) | SK-7, Containment |
| **backup** | a plain data stick with a manifest | exFAT | the core |

**Premade templates** (TP, TP-Q25):

| Template | Modules |
|---|---|
| Szerviz stick | boot + kit |
| Telepítő stick | deployer |
| Vándor stick | kit + roam + keyring |
| Kulcstartó | keyring + signer |
| Karantén stick | container |
| Mentés | backup |

## 3. Builders: three variants of one program

| Variant | For | Shape |
|---|---|---|
| **Full builder** (TP) | the Technician Pack's Service Pack line | all modules, templates, the recipe editor, a page in the Core |
| **Standalone offline builder** | the Founder's own desktop, now | the same core + chosen modules, **no network needed**, ServiceKit's zero-dependency pattern (PowerShell 5.1 back end + an HTML page on localhost) |
| **Single-module builders** | one job | e.g. **Kulcstartó készítő**, the first one built |

All three come from one source tree and a variant list, the way Sketcher variants work: the builder **builds
itself**.

## 4. The DV cookbook

In `webagoly-work/data-vault`: `cookbook/usb-workshop/`:

- `RECIPE.md`: what the workshop is, the seams, every module, every template.
- `REBUILD.md`: rebuild from nothing, with pinned tool versions (Ventoy, KeePassXC, age, minisign) and their hashes.
- A restore drill, in the DV P7 style: **"take a blank stick and yesterday's backup, get a working Kulcstartó back"**.

The cookbook is written last for each part, from the working code. It is never written ahead of the code.

## 5. First goal: Kulcstartó (the standalone password / passkey stick)

### What can and cannot be done, honestly

| Wish | Reality | What the plan does |
|---|---|---|
| **"passkey"** on a plain stick | A real FIDO2 passkey needs **secure hardware** that signs on its own: a YubiKey or similar, or the phone. A plain flash stick only **stores files**; it cannot be a passkey. | The Kulcstartó is an **encrypted vault** of passwords, tokens and *software* passkeys (KeePassXC stores passkeys since 2.7.7 and answers them in the browser). A hardware key (TP-Q15 already plans one) is an optional extra for the strongest sites. |
| **4-digit PIN encrypts the stick** | A 4-digit PIN has 10 000 values. With the strongest settings (Argon2id, about 1 s per try) a stolen stick still opens in **under 3 hours** offline, because a copied file has no retry counter. | ★ The **vault is encrypted by a master passphrase** (or passphrase + hardware key). The **4-digit PIN guards each autofill** while the vault is open (default: one PIN per stick, set at format time). Optionally: unlock with **PIN + hardware key** (KeePassXC's YubiKey challenge-response), where the key's own retry counter makes a short PIN safe. |
| **Windows login** | The Windows **sign-in screen** cannot be filled from a stick without installing a system credential provider on that PC. | Stored as an entry for the Microsoft account (used in apps and on the web). On your own PCs, Windows Hello with a FIDO2 key is the real "stick signs me in". |
| **Gmail, GitHub** | Both take passwords + 2FA, and passkeys. | Entries with password + the **TOTP secret** (KeePassXC makes the 2FA codes). A passkey where you choose. |
| **Claude** | claude.ai has **no password**: it signs in with Google or an e-mail link. | The entry says "via Google", so the Gmail entry covers it. For Claude Code, the `setup-token` (TP-Q17) sits in the vault and is released to a terminal only after the PIN. |
| **git fine-grained tokens, several, chosen when asked** | Can be done well. | A **git credential helper** (`git-credential-kulcstarto`). When git asks, a picker shows the saved tokens (name, repos, expiry) plus the PIN. The chosen token goes to git from memory, never to disk. An expiry warning shows 14 days ahead. |
| **open only inside a small VM** | A VM on each open is heavy (Windows Sandbox: 20–40 s, only where it is enabled). From inside it, autofill into the host browser is impossible; only the clipboard reaches out. | ★ Default: no VM. A locked-down process, memory protection, the clipboard cleared after 20 s. **Optional "páncél" (armour) mode:** open the vault in Sandbox, copy out only. |

### The design

- **The vault format is KDBX 4** (KeePass): Argon2id + ChaCha20, an open standard. If our tool is ever gone, the free,
  open-source **KeePassXC** (GPL-3, portable) still opens the stick (DV P6: verifiable without the vendor).
- **The engine on the stick is portable KeePassXC**, pinned to a tag and hash-checked (vendor rules). It brings:
  - **Auto-Type**: a hotkey types the user name + password into any window, no browser extension needed;
  - the TOTP codes;
  - the passkeys;
  - `keepassxc-cli`.

  We do not write our own crypto.
- **Our part, the mini setup page** ("beállító lap"). Offline, served from localhost. Pick the sites from a preset
  list (Microsoft, Google, GitHub, Claude, …) or add one, type the e-mail and password, paste the TOTP secret or a
  token, and choose how each entry behaves:
  - **auto**: fill when the site's login form appears;
  - **PIN**: ask the 4-digit PIN first (the default);
  - **manual**: copy or Auto-Type only on request.

  The page writes the KDBX through `keepassxc-cli` (or `kdbxweb`, MIT, pinned, if the page has to work without the
  engine). The behaviour lives in the entry's custom fields, so KeePassXC keeps them.
- **Formatting a new stick:**
  1. the core formats it, exFAT, label `KULCSTARTO`;
  2. it asks for the master passphrase and the default PIN (shown once, never stored in plain);
  3. it writes the empty vault, the engine and the opener (`KULCSTARTO.cmd`, ASCII, CRLF).
- **Inside VRG:** the Asztal's browser panes and Vándor mód (RM-4) ask the Kulcstartó for a login through a local,
  PIN-gated call, instead of KeePassXC-Browser. On a foreign PC, nothing gets installed in its browsers.
- **Backup:** a second Kulcstartó ("tartalék") cloned by the core, plus the vault file in the encrypted Vándorcsomag
  repo. **A lost stick plus a forgotten passphrase is unrecoverable by design**, so the paper recovery sheet (the
  passphrase hint + the backup stick's serial) is part of the format step.

### Kulcstartó work packages

| WP | What | Done when |
|---|---|---|
| **K-1** | Core minimum: detect, guard (SK-6 rules), backup, format exFAT, verify, `STICK.json`. PowerShell 5.1, ASCII, a throwaway VHD as the test disk | 🪟 the guard refuses the system and kit disks in every path; a VHD "stick" is backed up, formatted, verified |
| **K-2** | Vault: KeePassXC portable fetched by the vendor rules, KDBX 4 created, master passphrase + PIN set, the recovery sheet | the vault opens in a stock KeePassXC; a wrong PIN gives nothing |
| **K-3** | The setup page: presets (Microsoft, Google, GitHub, Claude), add / edit, behaviour per entry, the TOTP, the tokens with repo and expiry | page tests served, not from `file://`; a fixture vault round-trips |
| **K-4** | `git-credential-kulcstarto`: the token picker + PIN, memory-only, the expiry warning | a test repo pushes with the chosen token; no token in any file afterwards (scanned) |
| **K-5** | Use: the opener, Auto-Type defaults, the clipboard clear, the optional páncél mode (Sandbox) | 🪟 Gmail and GitHub sign-in on a foreign-style test account |
| **K-6** | Registration: `launcher/vrg-menu.json` + `vrg-catalog.json`, `check-start`, `check-catalog`, `build-hub`; the DV cookbook chapter for the Kulcstartó | both checks pass; the restore drill works from the cookbook alone |

## 6. The signer module (later)

**A "fine-grained token passkey for signing"**, read as: a stick that holds **signing keys** for:

- git commit signing (an SSH key, `gpg.format ssh`);
- the release manifests (PLAN-TP §5: `ssh-keygen -Y sign` / minisign);
- the Kapu's allowed list (`tools/hub-sign.js`, whose owner key lives outside the repo today).

The keys live **inside the Kulcstartó vault**, released per use behind the PIN. The strongest version is a FIDO2
hardware key holding an `ed25519-sk` key, which never leaves the hardware. A plain stick can only store a file.

## 7. Where it fits in VRG

- **Folder:** `ServiceKit/usb/` (the core + modules), so the Technician Pack gets it as a Service Pack page. The
  standalone builders are packaged from there.
- **START:** a new item under A (Programok), key `K` (decided 2026-12-02). Catalog id `pendrive-muhely`, with
  `kulcstarto` as its first child.
- **Formats:**
  - `vrg-stick-recipe` (the recipe);
  - `vrg-stick-manifest` / `STICK.json` (written on the stick);
  - `vrg-keyring-profile` (the setup page's preset list, with no secrets).

## 8. Sessions (forks)

| Session | Where | Does |
|---|---|---|
| **A — Kulcstartó build** | **H: local** (needs Windows: disks, UAC, KeePassXC, a VHD test disk) | K-1 … K-6, plan first, then build after the answers |
| **B — DV cookbook** | cloud, `webagoly-work/data-vault` | the cookbook skeleton + the Kulcstartó chapter, after K-2 works |
| **C — the full builder + templates** | later, after A | the other modules, the recipe editor, the TP page |

## 9. Questions (TP-Q23…)

### Answers (2026-12-02)

- **TP-Q23 A**: a master passphrase encrypts the vault (a hardware key can be added later); the 4-digit PIN, set per
  stick at format time, gates each autofill while the vault is open.
- **TP-Q24 A**: no VM by default; páncél mode (Sandbox, copy-out only) as an option.
- **TP-Q25 A**: KDBX 4 + portable KeePassXC on the stick, our setup page on top.
- **TP-Q26 B**: cloud first for the parts testable on Linux, then a H: local session for disks, UAC, KeePassXC
  and the Windows tests.
- **K-6 menu place** (2026-12-02): the Pendrive Műhely / Kulcstartó entry goes inside **A (Programok)**, key `K`;
  no new top-level START key (every top-level letter is taken).

### The questions as asked

| Id | Question | Options |
|---|---|---|
| TP-Q23 | What encrypts the Kulcstartó vault | ★A master passphrase (+ optional hardware key); the 4-digit PIN gates each autofill · B PIN + hardware key only · C the 4-digit PIN alone (accepted risk: a stolen stick opens in hours) |
| TP-Q24 | The VM when the vault opens | ★A no VM by default; páncél mode (Sandbox, copy-out only) as an option · B always in a VM (only where Sandbox is enabled) |
| TP-Q25 | The vault engine | ★A KDBX 4 + portable KeePassXC on the stick, our setup page on top · B our own format and opener (no third-party engine) |
| TP-Q26 | Where the first build runs | ★A H: local session (Windows needed for disks and UAC) · B cloud first for the pure parts (setup page, recipe format, tests), H: after |
