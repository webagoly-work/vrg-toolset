# GO TNT — bring the shared job archive into the VRG environment

*You were started with the codephrase **GO TNT**. This file is the whole briefing. Written 2026-10-30 from a read-only
pass over `C:\Users\webag\OneDrive\TNT`. No client name belongs in this file: it uses job codes, and the code-to-folder
key lives in `H:\VRG\Full\jobs\_elozmenyek\REGISZTER.md`, outside Git.*

## 0. Merge gate

This file lives on branch `docs/go-tnt` (worktree `.claude\worktrees\go-tnt`). **Merge it only when the list in
`GO-MAIN.md` §4 is finished and the user says so.** Before that, nothing here runs. At merge time, re-check §3 below
against the current TNT, because the numbers will have drifted.

## 1. First, every session

1. Confirm the checkout, branch and clean state as in `GO-MAIN.md` §1.
2. Confirm `H:\VRG\Full\jobs\_elozmenyek\REGISZTER.md` exists. It is the starting point; it is not in Git.
3. Tell the user which phase is next and what it would change. Ask before starting it.

## 2. Hard rules for TNT

TNT is a live working folder used by other people. These rules replace the older "retire TNT" note in `GO-HUB.md`.

- **The path stays.** `OneDrive\TNT` and the folders under it are not renamed, moved or deleted, and no file is edited.
- **The share stays.** Never change who has access. Claude does not touch OneDrive sharing at all.
- **Reading is free, writing is not.** Everything Claude produces goes outside TNT.
- **No junction or symlink from `H:` into TNT.** Deleting through a link would delete the real file for everyone.
- **Client data stays out of Git.** Job codes only in tracked files; run `node tools/anonymise.js` before any push.
- **Never open or run** `Varler\Programok\vscode\data`, the key generator or the activator. List names only.

## 3. What the first pass found

TNT is 9 174 files and 5.11 GB, almost all pinned locally on C:. Only 985 files (3.45 GB) are job or business data, and
of those the 129 documents and drawings are 95 MB; the rest is mostly site photos and video.

| Part | Files | Use |
|---|---|---|
| Job folders (`-Jelenleg futó munkák-`, `Befejezett`, `Meghíusult`) | 789 | 19 past jobs, carded in the register |
| `Varler\Sablonok`, `Varler\Legal` | 17 | The real document system: primer, quote, material sheet, extra work, site log, receipt |
| Calculators in `Varler\Programok` and `Varler Online` | 8 | Earlier generations of the pricing tools, with presets |
| `számlák` | 4 | Personal invoices; not job data, and they sit in the shared tree |
| `suli` | 158 | School portfolio with reusable methods; personal, and in the shared tree |
| `Varler\Programok\vscode` and installers | about 8 170 | **Not data.** 1.7 GB, 89% of the file count |

The method visible across the jobs: **primer → plan → material sheet → quote → extra work → site log → invoice**, tracked
in `Varler munka tervezet.xlsx`. The Workflow Kit automates the middle of that line; the two ends are still manual.

Extracted so far, in `H:\VRG\Full\jobs\_elozmenyek\`: `arkatalogus.csv` (453 products, 105 with an article number, from
978 price rows), `munkadij-tetelek.csv` (59 labour items, **partial**: template-shaped budgets only), `osszegek.csv`,
`manifest.json` (985 SHA-256 prints) and one `JOB.md` per job.

Not done: photos and video were counted, not analysed. 8 scanned PDFs have no text. `.sxe` drawings were not opened.

**Problems to raise with the user:**

- **Tax wording drifts.** Older quotes add 27% VAT; budgets from 2026-06 state AAM (no VAT). `Pótmunka sablon.xlsx` still
  has a 27% column. One template is wrong for the current status.
- **Sharing is unverified.** Local files cannot show who has access to TNT. T0 settles this.
- **`Varler\Programok\vscode\data`** has `Local State` and `state.vscdb`, which can hold sign-in state, inside the shared tree.
- **Cracked tools in the shared tree:** a ProfiCAD key generator and a Windows activator. All `.sxe` drawings depend on ProfiCAD.
- **BK1's folder name** has the wrong town; the card has the right one.

## 4. Phases

Stop at every ⏸.

### T0 — Verify the share ⏸

The user opens OneDrive on the web and reads off who has access to TNT and at what level. Record it in the register.
Claude changes nothing. Everything below assumes this answer.

### T1 — Confirm the register ⏸

Walk the user through the 19 cards. Confirm job codes, status (several "running" jobs may be finished), and the links
BK1→BK2 and DM0→DM1. Add the code to the job's card only, never to the TNT folder name.

### T2 — Storage ⏸

Goal: job data usable from `H:`, less room used on C:, nothing different for other people. Ask TNT-Q1.

- Test on one small folder first. Check the other person's view is unchanged, then do the rest.
- Copy before unpinning, and compare against the manifest before freeing anything on C:.
- The `H:` copy is generated and read-only, like an OTG build, so `GO-MAIN.md` §6 "one copy" still holds: TNT stays the master.

### T3 — Feed the tools ⏸

One work package each, tests green before the next:

1. **Prices.** Clean `arkatalogus.csv` (two thirds have no article number; merge name variants), then feed Inventory and
   the Workflow Kit. Store price date and supplier; prices older than 6 months count as stale.
2. **Labour.** Redo the mining for all sheet layouts and add the Word and PDF quotes, then compare against the rates the
   Kit uses. Report differences; the user sets rates.
3. **Budget benchmarks.** Labour and material per job type and floor area, so a new estimate can be checked against history.
4. **Calculators.** Compare the 8 HTML versions, take the newest of each line, list presets the Kit lacks. Do not add a
   ninth calculator.
5. **Templates.** Make primer, extra-work, site-log and receipt generated outputs of the Kit, one tax setting throughout.
6. **Job tracker.** Replace the manual tracker sheet with a view over the register, including invoice and payment state.

Every number going into a tool keeps its source job code and date.

### T4 — Widen the sweep ⏸

Run the same extraction over `10_Projektek\_VARLER Documents` (jobs missing from TNT, its `_utkozesek` first),
`OneDrive\TT`, and the job files at the OneDrive root. Add cards. The extraction scripts must first be moved into
`tools/` and pointed at an output folder outside the repo.

### T5 — Clean up the shared tree ⏸

The user decides each item, and agrees it with the other people first, because this one does change TNT. Candidates:
`vscode`, installers, key generator, activator, `suli`, `számlák`. Rule 2 applies until the user lifts it for that item.

## 5. Questions

- **TNT-Q1, storage:** **A** — read-only copy on `H:`, then set TNT to online-only on C:. Frees about 4.8 GB of C:, costs
  5.1 GB of `H:` (or 3.4 GB with TNT-Q2 = A). **B** — move the whole OneDrive folder to `H:`; bigger and needs a re-link.
  **C** — leave storage alone; C: has 526 GB free and `H:` has 70 GB.
- **TNT-Q2, copy scope:** **A** — job and business data only. **B** — everything, including `vscode`.
- **TNT-Q3, photos:** **A** — index by job only. **B** — review them for reusable site evidence, later, a job at a time.

## 6. Done means

Register confirmed, tools fed with sourced data, `git status` clean, TNT's paths and sharing exactly as found, and the
"TNT" row in `GO-MAIN.md` §3 updated.
