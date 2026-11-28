# DECISIONS — Technician Pack round (TP-Q)

Answered: none yet (asked 2026-11-28). ★ = recommended.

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
| TP-Q13 | Where your own VRG builds are mirrored | ★A your private USB / Ubuntu server only · B tier-A dist builds also on the public repo (no client data, deny-checked) | SK-5 |

Also open, outside the table: **the UI inspiration images** (not received yet) — the UI fork waits for them.
