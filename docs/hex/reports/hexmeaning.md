# HexMeaning: report (2026-12-23)

Layer 4 of the foundation, **Meaning**, has a first working core on the real layer 1: items with a type, links, tags, types that are
items themselves, checking with messages in words, converting an old type to a new one, and descriptions of files and file formats. It lives in `Hex/ground/meaning/`, has no
dependency beyond layer 1 and no storage of its own. Branch `hex/meaning`. Built in one short push (10:18 to 10:48), from the draft
written the night before.

**Built**

- `docs/hex/foundation/L4.md`: the draft specification (draft 2, after its independent reader), with a note at the top saying where layer 1 has since settled or corrected it.
- `Hex/ground/meaning/core/`: five plain JavaScript modules, 400 lines. No Node or browser call in them; they import only `../matter/core/index.mjs`.
  - **Items.** `itemMake`, `itemRead`: one layer 1 value with the keys `form`, `id`, `type`, `tags`, `fields`, `legend`, `origin`, `now`. Refuses only a wrong form or shape, and says where.
  - **Links.** `itemLinks`: every ID or fingerprint inside an item, each with its **kind** (the field it stands in) and target. The direction is outward by nature; `linksTo` finds the inward ones by looking, so nothing is stored twice. `linkFollow` follows merged items and survives a ring.
  - **Tags.** Several per item, overlapping freely. A tag is an item (name, other names, wider tags): `tagMatches`, `tagWider`, `itemsWithTag`. A merged tag still finds its items.
  - **Types as data.** A type is an item of the built-in type `type-1`: `typeRead`. `typeGrows` says whether a new version only grows, with the reasons in words. `typeJoin` joins two growths made on two devices and names what cannot be joined.
  - **Checking.** `itemCheck` gives findings `{ code, path, message }`, for example `"name" is needed by person-1 and is missing`. It never refuses and never changes anything.
  - **Converting.** `convertApply(item, conversions)`: nine kinds of declared steps, applied over a whole chain or not at all. Fields no step names are carried. The result names the version it was made from. `convertPath` finds the chain between two types.
  - **The legend.** `itemLegend`, `itemTitle`, `itemNeeds`: the remembered names of what an item links to.
  - **For layer 8.** `itemOutline(item)` gives `{ id, type, fields, text, links, tags }`.
  - **Files and formats** (`files.mjs`). `fileItem`: the description of a file gets its ID from the fingerprint of the bytes, so the same file is the same item on every device; `fileJoin` joins two descriptions; `fileCheck`. `formatIdentify(head, tail, names, formats)` gives candidates with a rank in a fixed order, and proposes a format to record only when one stands alone (PNG bytes under a `.jpg` name: nothing is recorded).
  - `needs.mjs`: the store this layer needs from layer 2 is three functions, `get`, `put`, `ids`. `builtin.mjs`: the built-in types `type-1`, `tag-1`, `file-1`, `format-1`, `conversion-1`.
- `Hex/ground/meaning/test/`: 18 tests on made-up items and made-up bytes, with a store in memory.

**Not built**

- Health (§10 of the draft), change records for file conversions (§9.2), imports, and the store's own manual (the two built-in format items of §8).
- The findings `fit.legend`, `fit.empty`, `fit.large`. `fileCheck` is a function of its own and is not yet called from `itemCheck`.
- Four of the nine built-in items (`change-1`, `outside-1` and the two formats). Their draft is in `builtin-draft.json`.
- No seed table of real formats: the tests describe PNG, JPEG, ZIP and DOCX themselves.
- No command line, no vector file, no test in a browser. The `unit` step with rounding (`step`, `mode`) is passed to layer 1 but has no test.
- Nothing was tried against layer 2's real store (HexKeep builds it beside this) or layer 8's real input.

**Where the draft and layer 1 disagreed (layer 1 wins)**

| # | Draft | Layer 1 | What was done |
|---|---|---|---|
| 1 | The version mark was an open input (Q1) | SPEC §7.1: later versions only add; unknown names are carried; no mark on a single value | The item keeps its own key `form: "hex/item-1"`. Noted at the top of L4.md |
| 2 | "SPEC's sample ID fails the check as I read it; one of the two is wrong" | `id.read("K7QM-4TZ9-P2RX-8HVN-3WBD")` refuses with `id.check` | My reading was right. HexTower reports the sample is now corrected to end in `F` on its own branch; that file was not touched or seen here. The tests make their IDs with `id.derive` |
| 3 | The built-in IDs "must be recomputed with layer 1's own `id.derive`" | `id.derive("hex/meaning", "type-1")` gives `4CNP-XD6P-FDBH-Y4N4-AEPQ`, the same as the draft | Nothing to change. One ID was compared; the others come from the same function |
| 4 | Typed values written as one-key maps (`{"$id": …}`), which is the text form | In memory they are `Typed` objects with `kind` and `text` | The core works on layer 1's in-memory values; the text form is left to `plain.write` |

## Verify

Run in the worktree `wt-meaning` (branch `hex/meaning`), from its top folder. Results are those of 23 Dec, about 10:24, Node v26.14.0.

```powershell
node --test "Hex/ground/meaning/test/*.test.mjs"
```

Result: tests 18, pass 18, fail 0, about 0.13 second.

```powershell
node --test "Hex/ground/matter/test/*.test.mjs"
```

Result: tests 45, pass 44, fail 0, about 3 seconds. One layer 1 test is skipped by layer 1 itself; this branch changes nothing in `matter/`.

No forbidden calls in the core (searched for `node:`, `process.`, `Buffer`, `window`, `document.`, `require(`): no match.

## Merge

- New folders only: `Hex/ground/meaning/`, `docs/hex/foundation/`, and this report. No existing file is changed, so a merge cannot conflict unless another branch also creates `docs/hex/foundation/L4.md`.
- `Hex/ground/README.md` (not mine) should get a section "Layer 4, Meaning" pointing at `meaning/README.md`.
- The commits carry the author "HexMeaning N2", given on the command line because this clone has no git identity set. No git setting was changed.

## To confirm

1. **`form` or `format` + `version`?** The charter (§3, rule 5) says new file formats open with `{ "format", "version" }`. Option A, as built: one key, `form: "hex/item-1"`; an item stays a map of eight keys. Option B: two keys, `format: "hex/item"` and `version: 1`, as the charter says; nine keys, and the same opening as every other HEX file. Changing is one constant and one check now, and costly once layer 2 stores its first item.
2. **Layer 8's input.** `itemOutline` gives `id`, `type`, `fields`, `text`, `links`, `tags`. `links` holds only the links inside `fields`, as `{ kind, to, by }`; `tags` and `type` are ID texts; `text` is every text in the fields, one per line. To be matched with the cloud session that builds layer 8.
3. **Layer 2's store.** Three functions are asked for: `get(idText)`, `put(item)`, `ids()`. The draft (§11) also asks layer 2 to keep every earlier version that a converted item names. To be matched with HexKeep.
4. **SPEC §9's sample ID** did not pass layer 1's own check on this branch. HexTower reports it corrected on its branch; to be seen after the merge.
5. The twelve questions for the Founder in `docs/hex/foundation/L4.md`, Part C, stand, except Q1, which the note at the top answers in part.
6. The end of this push was moved from 10:30 to 10:48 by a line in `shared\NIGHT-RULES.md`, written by the Laptop session on HexTower's word. The Founder did not type it to this session.
