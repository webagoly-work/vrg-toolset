# HexFinding: layer 8, Finding

Built 2026-12-23 in a cloud session, on `worktree-hextower` at `1b96557f`. How it works and every rule: `Hex/ground/finding/README.md`.

## Built

- **The query as plain data** (`hex-query`, version 1): words, fields, type, tag, ID, "at most N links from here", and / or / not, order, skip, limit. An unknown part is refused with its place and a hint.
- **The index of words**: with or without accents, beginnings of words, exact accents higher. Every hit says why it stands where it does, and those points add up to its rank.
- **One item at a time**: put and remove without rebuilding; `sync` takes a full list and touches only what differs.
- **Links**: neighbours, the shortest way, everything within N steps, from one start or several; circles and missing ends are safe.
- **What changed since**: a position the caller keeps, then added / changed / removed as seen from there.
- **`overview`**: which types, tags and fields there are, with counts. MindSpace can fill its choices from it. Not in the task; small.
- **A command line** for all of `find` and `overview`.

The shape of an item is defined in one file, `core/item.mjs`.

## Added after HexTower's check (layer 4, `origin/hex/meaning` at `9b07a61c`)

All its outlines are now taken as they are: the five built-in items and a made-up person, 6 of 6, nothing left out. Tried against a copy of layer 4 outside the repo; nothing is imported from it.

- **`by` on a link** is allowed and not used. A link to a fingerprint shows as `missing`, because a fingerprint is not an item.
- **Maps are opened into dotted names**: `meaning.en`, `fields.key`. In a list of maps the pairs are lost: `fields.key` and `fields.kind` are two separate lists.
- **One bad value no longer stops an item.** `put` now answers `{ did, leftOut }` instead of one word, and `sync` has `leftOut` too. Wrong id, type, links or tags are still refused.
- **`type: null`** is an item without a type: found with `{ type: null }`, counted in `overview`, last when sorted by type. The type of types itself has a type, its own; only an item made without one gives null.
- **Changed in the earlier tests:** the assertions on what `put` and `sync` answer, and two that expected a refusal for a map and for `0.1` in a field; those cases are now in the new test for left-out values.

## Not built

- **Groups and counts along an axis.** MindSpace places items on axes; today it takes the hits and groups them itself.
- **A phrase, the middle of a word, typing mistakes.** `contains` on one field finds the middle of a word, slowly.
- **Hungarian word stems.** A beginning finds `árvízről`; `lovak` does not find `ló`.
- **Saving the index or the changes.** After a restart the index is built again and `since` answers `whole: true`.
- **Forgetting old removals.** The list of changes keeps one line for every ID ever seen, until the next restart.
- **Reading layer 4's store.** The caller hands over the outlines.
- The Android WebView and Electron were not tried. A test keeps the core free of Node calls, browser calls and syntax newer than 2020.

## Verify

```powershell
node --test "Hex/ground/finding/test/*.test.mjs"
node --expose-gc Hex/ground/finding/tools/bench.mjs
```

Tests: 23, all pass, 9 seconds (Node 22, Linux). Five mistakes put into a copy of the core on purpose were each caught by the tests.

The comparison with the plain scan asks 6,000 random questions while items come, change and go; the scan shares no code with the core.

**50,000 made-up items**, 1.7 million words, 60,000 different ones; Node 22 in a cloud container, one run, middle value of 40 tries:

| What | Result |
|---|---|
| Building | 3.6 s |
| Memory | 71 MB for the finder, 121 MB with the texts and the caller's items |
| One word, 23,335 hits | 22 ms |
| Two words, 7,716 hits | 12 ms |
| One letter, 34,149 hits | 38 ms |
| Number or day range | 11 to 18 ms |
| `contains` in the titles | 134 ms |
| Everything, by day | 101 ms |
| Everything by title in the Windows order | 0.9 s the first time, then 123 ms |
| The way between two items | 118 ms, the slowest 227 ms |
| Changing one item | 0.3 ms |
| `sync` with the full list, nearly all the same | 0.8 s |

A made-up word stands in far more items than a real one would, so real searches should be faster. The laptop was not measured.

## Merge

New files only, in `Hex/ground/finding/` and this report. Needed elsewhere:

- `docs/hex/FOUNDATION.md`, row 8: the state. `Hex/ground/README.md`: a section "Layer 8, Finding" that points to its README.
- **Layer 1**: `core/words.mjs` uses `nfc` and `nfd` from `matter/core/unicode.mjs` directly, because `matter/core/index.mjs` does not pass `nfd` on. Exporting it would be cleaner.
- **Layer 1, the shorter stored ID**: no effect here; an ID is any text that is not empty. Items and links must use the same form.
- **Layer 4**: nothing. An outline does not say which field is the title; `title` and `name` count as one, others need `titles` in the constructor.

## To confirm

1. **Days and moments are not compared.** A question "since 1 December" on a `date` does not find an `instant`, because its day depends on the time zone. For one time axis, MindSpace has to give every item a day in one field. Should layer 8 take a time zone and do it instead?
2. **The points** (8, 6, 4, 3 and title × 3, tag × 2) are my choice. They have not been tried on real items.
3. **Without a named order, texts sort by `hu-1`**, as in layer 1. A list a person reads must ask for `hu-windows-1`.
4. **Uncertain dates**: `from` and `to` keep what may fit, `above` and `below` only what fits for certain.
