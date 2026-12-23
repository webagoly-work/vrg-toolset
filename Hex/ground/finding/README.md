# Layer 8, Finding

Search, filter, sort, follow links, and "what changed since". Plain JavaScript modules, no packages, no build step. It uses layer 1
(`../matter`) and nothing above itself. It keeps everything in memory, asks no network, and **is never the only copy of anything**: throw it
away and put the items in again.

```js
import { Finder } from './finding/core/index.mjs';
import { id, typed } from './matter/core/index.mjs';
import host from './matter/host/today.mjs';

const f = new Finder({ life: id.make(host) });                    // a new life each time the index is made
f.put({ id: 'a', type: 'idea', fields: { title: 'Árvíz', day: typed('date', '2026-12-22') }, links: [{ to: 'b' }] });
f.put({ id: 'b', type: 'ask', text: 'Mi lett az árvízzel?' });

f.find({ format: 'hex-query', version: 1, where: { words: 'arviz' }, limit: 50 });   // a, then b, each with the reason
f.neighbours('a');  f.way('a', 'b');  f.within('a', 2);
const kept = f.position();  f.remove('b');  f.since(kept).changes;                   // [{ id: 'b', how: 'removed' }]
```

Without a screen: `node cli.mjs items.json arviz`, `node cli.mjs items.json query.json`, `node cli.mjs items.json` (what there is to ask for).

## The files

| File | What it is |
|---|---|
| `core/index.mjs` | what other layers import |
| `core/item.mjs` | **the adapter**: the shape of an item. It takes what `itemOutline` of layer 4 gives |
| `core/query.mjs` | the query: reading it, refusing what is wrong |
| `core/finding.mjs` | the finder: puts the parts together, answers a query, sorts |
| `core/words.mjs` | taking a text apart into words; the points |
| `core/text-index.mjs` | the index of words |
| `core/values.mjs` | comparing numbers, dates, times and quantities |
| `core/links.mjs`, `core/changes.mjs` | following links; what changed since |
| `core/error.mjs` | every refusal, with a hint |
| `test/scan.mjs` | the plain scan the index is compared with |
| `tools/bench.mjs` | size and speed |

## An item

`{ id, type, fields, text, links, tags }`. Only `id` and `type` must be there; `type: null` is an item without a type.

- **fields**: a map. A value is a yes or no, a number, a text, a typed value of layer 1 (date, instant, quantity …), bytes, or lists and maps of these. `null` is the same as not there.
  **Maps are opened into dotted names**: `meaning: { en: … }` is asked for as `meaning.en`. A list of maps becomes one list for each name: `fields: [{ key: 'a' }, { key: 'b' }]` is `fields.key` with `a` and `b`; which key stood beside which kind is no longer known. `meaning` alone is then no field.
- **links**: `[{ to, kind }]`; without a kind it is `link`. A `by`, as layer 4 writes it, is allowed and not used. The other item need not be there. It is then shown as `missing`, and no way leads through it.
- **tags**: a list of texts, compared exactly.

`put(item)` answers `{ did, leftOut }`: `added`, `changed` or `same`, and the values that cannot be searched, as `[{ at: 'fields.part', why }]` (a binary fraction, half a character, more than 64 deep …). They never stop the rest.
Only an item whose id, type, links or tags are wrong is refused, and the one before it stays. `remove(id)` answers `removed` or `absent`. `sync(list)` takes a full list and
touches only what differs: use it to read the source again; its `leftOut` names the item too.

## A query

Plain data. What it does not know is refused, with the place (`where.and[1]`) and a hint, never left out.

```json
{ "format": "hex-query", "version": 1,
  "where": { "and": [ { "words": "árvíz" }, { "field": "day", "from": { "$date": "2026-12-01" } }, { "not": { "tag": "made" } } ] },
  "order": [ { "field": "title", "as": "hu-windows-1" } ],
  "skip": 0, "limit": 50 }
```

`{"$date": …}` is how layer 1 writes a typed value in JSON. Read and write queries with its `plain.read` and `plain.write`, not with `JSON`.

| Condition | It holds when |
|---|---|
| `{ words: 'árvíz raj' }` | every word is there, or a word that begins so. `whole: true`: only whole words |
| `{ field: 'price', … }` | one value of the field fits all that is asked: `is`, `oneOf`, `from` (or more), `to` (or less), `above`, `below`, `begins`, `contains`; or alone `exists: true` / `false` |
| `{ type: … }`, `{ tag: … }`, `{ id: … }` | it is this one, or one of a list. `type: null`: it has no type |
| `{ near: 'a', steps: 2 }` | it is at most so many links from `a` (or from one of a list), `a` itself too. `along: 'out'` or `'in'`, `kinds: […]`; without `steps`: 1 |
| `{ and: […] }`, `{ or: […] }`, `{ not: … }` | as they say. `not` also holds for an item that has no such field |

**Values are compared only with their like.** The number 5 is not the text "5", and a length is not a weight; 5 m is 5000 mm. A `date` and a `when` are both days; an
`instant` and a `zoned` are both moments; a day and a moment are not alike, because which day a moment falls on depends on the place. An uncertain date covers several days: `below` and
`above` mean for certain, `from` and `to` keep what may fit. `is` on a text means exactly that text; `begins` and `contains` ignore accents and capitals.

**The answer:** `{ total, hits: [{ id, rank, why }], notes, position }`. `total` counts all, also beyond `limit`. `rank` and `why` are there only when words were asked for. `notes` says, when nothing was
found, that a field does not exist or holds another sort of value, and always when a `near` item is not here. `position` is for `since`.

**Order:** `by: 'rank'`, `'id'` or `'type'`, or `field: 'price'`; `down: true` turns it round. Texts follow a named order of layer 1 (`as`; without it `hu-1`; **a list a person reads in the desktop asks for
`hu-windows-1`**). An item without the field, or without a type, comes last both ways. What is equal is ordered by ID. Without `order`: by rank when words are asked for, else by ID.

## Words and points

A word is a row of letters and digits; anything else stands between words, so `3x2,5` is `3x2` and `5`. Capitals never count. Each word is kept with accents and without. Searched are the texts in fields, the tags
and `text`; not numbers, dates, types and IDs, which are asked for by condition.

| The word found | Points | | Where | Times |
|---|---|---|---|---|
| the same word | 8 | | the title (fields `title`, `name`; `titles` in the constructor) | 3 |
| the same word with other accents | 6 | | a tag | 2 |
| it begins so | 4 | | anywhere else | 1 |
| it begins so with other accents | 3 | | | |

For each word asked for, the best place counts once. The rank is the sum, and `why` lists what it is made of. Nothing else plays a part: not how often a word stands there, not how rare it is.

## What changed since

Keep the `position` and later call `since(position)`: one line for each item that differs, `added`, `changed` or `removed`, as seen from that position. What came and went in between is left out.

**`whole: true`** means: forget what you had, this is everything. It comes without a position, and with one from another life of the index. A new index cannot know what was removed before it began, so it says so instead of guessing.
The lasting history belongs to layers 2 and 4.

## Refusals

A `FindingError` has `code`, `message`, `hint` and mostly `at`. Codes: `argument`, `item.shape`, `item.value`, `item.text`, `item.unknown`, `query.format`, `query.unknown`, `query.condition`, `query.value`, `query.words`, `query.depth`,
`position.form`, `position.ahead`. A wrong number or typed value in a query is refused by layer 1 itself, as a `MatterError`.

## Tests

```powershell
node --test "Hex/ground/finding/test/*.test.mjs"
```
