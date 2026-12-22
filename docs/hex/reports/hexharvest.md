# HexHarvest report (2026-12-22)

**Built:** [`docs/hex/HARVEST.md`](../HARVEST.md), a census of the features worth remaking for Hex: a one-screen summary, nine
groups by use, the overlaps, the work tools to connect to, and the shell parts HexFrame could copy. No code was changed.

## What was checked, and what was not

- The listed paths were checked on disk or in git, and the test suites below were run in this worktree.
- **Not read:** the repos `living-space3d`, `data-vault-lf`, `lan-hub` and `torony`. Auto mode blocked the command that read
  their README files and git logs ("Unauthorized Access"). HARVEST §4 has only what this repo says about them.
- **Not run:** Kotlin tests, relay tests, Console tests and anything that needs a real Electron window, phone, microphone or
  account. Auto mode also blocked one combined command with the relay and Console tests; it was not retried.
- Proof of daily use is thin. The clearest records are the phone features marked LIVE and MindMap ("in use").
- The Stack was last built on 2026-12-11; newer work was taken from git.

**Failures seen**, none caused by this session:

| Suite | Result | Reason |
|---|---|---|
| `Browser/test` (8 of its files) | 67/68 | The built page `dist/vrg-bongeszo.html` is behind its sources |
| `Tablet/test` | 7 pass, 1 skipped, 1 fail | The failing check is "no absolute path, and the dist is current" |
| `Dashboard/test`, voice group | 53/54 | At least eight catalog items, `mindspace` among them, have no Fényjel glyph |
| `Map/test/run.js` | stopped at the time limit | Its page tests could not load the map; this worktree has no `Vendor/`. Ten logic tests pass alone |
| `tools/living` | 1 failure in a parallel run | The same test passed when run with less beside it |

## Verify

From the worktree root, in Git Bash:

```bash
node --test "Otletter/mindspace/test/*.test.js"   # 64 pass
node --test "Otletter/core/test/*.test.js"        # 20 pass
node --test "shared/circle/test/*.test.js"        # 9 pass
node --test "PromptHarness/test/*.test.js"        # 30 pass
node Weather/test/run.js                          # 51 passed, 0 failed
node nooro/creation/test.js                       # all checks passed
VRG_FULL='C:\VRG-rescue\VRG\Full' node --test Dashboard/test/wp-08.test.js Dashboard/test/wp-46.test.js   # palette, sheets
git diff --stat worktree-hextower...claude/hex-harvest-6f28c7   # two files, both under docs/hex/
```

## Merge

- Branch `claude/hex-harvest-6f28c7`, cut from `worktree-hextower` at `fe6b5ee0`.
- It adds two files that no other Hex session owns, so no conflict is expected. Not pushed, not merged.

## To confirm

1. **Sibling repos:** may a session read the README files and git logs of `living-space3d`, `data-vault-lf`, `lan-hub` and
   `torony`? Do this before the notes or idea store is designed, because `data-vault-lf` may already cover part of it.
2. **MindSpace and Ötlettér** (also open in the charter): the census ranks the idea space first. If they stay separate programs,
   item 1 becomes a connector.
3. **Notes:** one store with two record types (idea and entry) is a proposal, not a decision.
4. **Personal needs:** question Q4 in `docs/mobile/PERSONAL-APP.md` is still open there.
5. **Follow-ups outside this task:** rebuild the Browser and Tablet pages, and add the missing Fényjel glyphs.
