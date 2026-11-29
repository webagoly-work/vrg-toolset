# DECISIONS — Technician Pack round (TP-Q)

Asked and answered 2026-11-28. ★ = recommended.

## Answers (2026-11-28)

- Language of later rounds: **Hungarian**.
- **Q01 A**: public repo (Scout, Core, own releases) + your Ubuntu server.
- **Q02 B**: third-party tools are **never mirrored publicly**, only privately (USB / Ubuntu server). The `license` field stays, for information only.
- **Q03 A**: the kit runs installers itself (silent where possible), with a before/after snapshot.
- **Q04 A**: three levels; client job reports only by a separate, explicit choice.
- **Q05 B**: **permanent deletion by default**. The dry-run list and the explicit confirmation before each deletion stay.
- **Q06 C**: Win11 hardware/account bypass **always on**. It is shown on screen and written into the job report, because the client's PC then gets no Microsoft support guarantee.
- **Q07 A** own ISO + hash · **Q08 A** all backends with a ladder · **Q11 A** PC bootstrap = Scout (the phone slot is renamed "Helyszíni felmérés") · **Q12 A** tiers A+B · **Q13 A** own builds only privately.
- **Q14 A** (2026-11-29): the CLI/shell set in the table row above.
- **Q09, Q10 not answered**: taken as ★A (aspect toggles; strict disk guard, USB ≤ 256 GB, no override) until told otherwise.
- UI references and the colour requirement: `UI-BRIEF.md` (base hue/intensity sliders + a secondary colour, beside the light/dark theme).
- **UI-Q1 A · UI-Q2 – (taken as ★A dot field) · UI-Q3 B Szürkeárnyalat · UI-Q4 A** (2026-11-29), details in `UI-BRIEF.md` §8.

| Id | Question | Options | Blocks |
|---|---|---|---|
| TP-Q01 | Where do the B/C mirror rungs live? | ★A new public repo's Releases (redistributable only) + your Ubuntu server for the rest · B Cloudflare R2 (account + card) · C archive.org | SK-8, SK-2 rungs B/C |
| TP-Q02 | Licence gate for mirroring third-party tools | ★A `unknown` until each EULA is checked; unknown/no → private mirror only · B everything private only, nothing public | SK-1, SK-8 |
| TP-Q03 | Real installers (nmap, Wireshark, VirtualBox…) | ★A the kit runs them (silent where possible) and snapshots before/after · B you still run them, but always launched through the kit | SK-4 |
| TP-Q04 | What "delete data" covers | ★A three levels: program → + its user data → + kit data; client job reports a separate explicit choice · B job reports included in level 3 | SK-4 |
| TP-Q05 | How deletion happens | ★A Recycle Bin / `_removed` quarantine by default, permanent on request · B permanent by default | SK-4 |
| TP-Q06 | Windows 11 hardware / online-account bypass on install sticks | ★A off by default, per job with the client's sign-off in the report · B never · C always on | SK-6 |
| TP-Q07 | Windows 7 / 8.1 install media | ★A only your own ISO, hash recorded · B drop legacy media | SK-6 |
| TP-Q08 | What the "frozen container" is | ★A all backends with a ladder: Windows Sandbox → QEMU+WHPX → QEMU (no admin) → Ventoy live Linux · B Windows Sandbox only · C bootable live Linux only | SK-7 |
| TP-Q09 | What "select the needed aspects" means | ★A per-aspect toggles (network, clipboard, shared folders, memory, GPU…) and the programs follow · B screen aspect / resolution | SK-7 |
| TP-Q10 | Disk-guard strictness | ★A USB only, ≤ 256 GB, type the stick's size, no override · B override allowed with the typed serial | SK-6 |
| TP-Q11 | Name clash: "Scout" is already the phone site survey | ★A the PC bootstrap is the Scout; the phone slot becomes "Helyszíni felmérés" · B the PC bootstrap gets another name (e.g. Felderítő) | TP |
| TP-Q12 | "Every VRG software" means | ★A ship tiers A + B (tier C never: client data, prices, transcripts) · B tier A only | SK-5 |
| TP-Q14 | Which CLIs and shells the kit carries | ★A (answered A, 2026-11-29): **GitHub CLI** `gh` (portable zip, x64+arm64, MIT) tier B; **Claude Code CLI** only on request, only in the technician's own Kit Shell, never on a client PC by itself, installed from the official source only (never mirrored), per-session login, its account data removed by uninstall level 3, and stripped from the shipped portable Node; **AWS CLI no** (use **rclone** if a cloud mirror ever comes); **Bash = Git Bash** from PortableGit (already in the Kit Shell) + a Git Bash button in the Core's terminal opener, **busybox-w32** as a tiny fallback (Win7 / ARM64); WSL bash only with the host owner's consent; **Zsh no** on Windows (native only inside the Ubuntu stick / VM); plus **OpenSSH client** (built in from Win10 1809, portable Win32-OpenSSH for older) for the Ubuntu server, and portable **curl** for Win7/8.1 (SK-2). New catalogue category `cli`. | SK-1 data, SK-5, Core |
| TP-Q13 | Where your own VRG builds are mirrored | ★A your private USB / Ubuntu server only · B tier-A dist builds also on the public repo (no client data, deny-checked) | SK-5 |

Also open, outside the table: **the UI inspiration images** (not received yet) — the UI fork waits for them.
