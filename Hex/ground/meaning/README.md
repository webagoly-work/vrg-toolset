# Layer 4, Meaning (`meaning/`)

What a stored thing *is*: items with a type, links, tags, type descriptions that are items themselves, checking, and converting an old
type to a new one. Plain JavaScript modules on layer 1 (`../matter/`), no packages, no build step, no storage of its own.
The draft specification: `docs/hex/foundation/L4.md`. The report: `docs/hex/reports/hexmeaning.md`.

| File | What it is |
|---|---|
| `core/index.mjs` | start here |
| `core/meaning.mjs` | items, links, the legend, types, checking, tags, conversions, the outline for layer 8 |
| `core/files.mjs` | file items (ID from the content), joining two descriptions, recognising a format from its first and last bytes |
| `core/builtin.mjs` | the built-in types `type-1`, `tag-1`, `file-1`, `format-1`, `conversion-1` as ordinary items |
| `core/needs.mjs` | what this layer needs from a store (layer 2): `get`, `put`, `ids` |
| `test/memory-store.mjs` | a store in memory, for the tests only |
| `builtin-draft.json` | the draft of all nine built-in items (four of them are not in `core/` yet) |

```js
import { typed, id } from '../matter/core/index.mjs';
import * as meaning from './core/index.mjs';

const lookup = idText => store.get(idText) || null;                 // the store is layer 2's
const anna = meaning.itemMake({ id: typed('id', id.make(host)), type: personType.id, tags: [family.id], fields: { name: 'Kovács Anna' } });
meaning.itemCheck(anna, lookup);                                    // [] or findings: { code, path, message }; never a refusal
meaning.itemLinks(anna);                                            // every link: { kind, to, path, by }
meaning.linksTo(anna.id, items);                                    // who links here; found by looking, never stored
meaning.convertApply(anna, [person1to2]);                           // a new value; the original is untouched
```

**Three habits to keep.** A finding never blocks saving; show `message` and let the person decide. A conversion is applied whole or not
at all; show the refusal, do not convert half. A field the type does not describe is carried, never dropped.

Tests, under a second:

```powershell
node --test "Hex/ground/meaning/test/*.test.mjs"
```
