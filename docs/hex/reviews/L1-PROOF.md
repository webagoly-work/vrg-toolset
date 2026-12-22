# L1 proof: an independent reading of Matter (layer 1)

2026-12-22, devline Mesa (night job N5-short). The text read is `Hex/ground/matter/SPEC.md`, version 1, as it stands at `aabdba49`
(branch `claude/hex-ground-e81d35`), with `vectors.json` and the JavaScript in `core/`. Nothing in `Hex/ground/` was changed.

**The job** was to break the specification: find what it leaves open, where it contradicts itself or a cited standard, and what will be
dear to change once data exists. Every finding below was confirmed by a small case run against the JavaScript, or against Windows and
ICU on this PC; the cases are in `docs/hex/reviews/L1-PROOF-cases/` and each finding names its file. The cited standards were read on the
web on 2026-12-22 (list at the end).

**In one paragraph.** The core holds: no input was found that decodes to a value and encodes to other bytes, the check character does
what the text claims, the clash figure is right, and a reader who saw only the paper rebuilt four of the six sorting orders with keys
equal to the code's on 60,000 awkward texts. What does not hold is the promise of *for ever*. Three things silently change what a stored
byte string or a stored key means: a later version that adds a unit name, a kind or a hash (finding 1), the Unicode tables of the host
(finding 3), and the still open rules of two orders (finding 4). None is expensive today, because nothing is stored yet. Each becomes
expensive with the first stored document or index.

Ranking is by the cost of changing later, the dearest first. **F** = a fault in the text, **O** = left open, **C** = a fault in the code
only, **Q** = a design question, not a fault.

| # | Kind | Finding | Cost of changing later |
|---|---|---|---|
| 1 | F | A later version refuses or re-fingerprints bytes that version 1 stored (unknown unit, kind or hash) | every stored value of that sort |
| 2 | O | The byte form has no version of its own; `sha-256:` names only the hash | every value fingerprint |
| 3 | F | Stored sort keys depend on the host's Unicode tables | every stored index; a new name for every order |
| 4 | O | Two orders have rules the text does not give; two honest programs store different keys | a new name per order |
| 5 | F | The Windows and macOS orders differ from the real systems in places the promise covers | a new name per order |
| 6 | O | `id.derive` gives two IDs for one old name when the spelling differs unseen (NFC and NFD) | IDs are permanent |
| 7 | Q | An ID costs 36 bytes and a fingerprint 93 in the byte form | every fingerprint of a value holding one |
| 8 | F | "The shortest decimal" of a double is not one number for 46 in 100 doubles | values taken from doubles |
| 9 | F | "Any ordinary JSON file has a fingerprint" is not true for files with `$` keys | fingerprints of imported files |
| 10 | O | `fingerprint.read` takes `sha256:` beside `sha-256:`, and MD5-sized values | stored typed texts |
| 11 | F | "Sorts like Windows Explorer" is true only where Windows itself is set to Hungarian; this PC is not | none in data; an expectation |
| 12 | O | Smaller holes in the text: error order, half-even, 120 bits, heads `1f 3f df`, hyphens in an ID, order names | none or small |
| 13 | C | Two faults in the code only | none |

---

## 1. A later version refuses or re-fingerprints what version 1 stored

**Sections:** §5 ("new rows may be added", "a quantity whose unit this table does not know is still carried"), §7 ("an unknown kind is
carried unchanged", "`value.decode` accepts exactly what `encode` writes"), §10 (an unknown method is accepted with 32 hex digits or more).

**The case:** `L1-PROOF-cases/11-fingerprint-and-later-versions.mjs`, part 3. It builds a "version 2" (a copy of `core/` in the temp folder
with one unit row that has an ASCII "also read" name, one new kind with a canonical form, and `sha-512` known) and gives it what version 1
stored.

| Version 1 stores | Version 2 reads those bytes | Version 2 reads the same JSON text |
|---|---|---|
| `{"$quantity":"5 kWh/m2"}` (unit unknown, carried) | `value.not-canonical` | `5 kW.h/m2`, **another fingerprint** |
| `{"$email":"Kis.Pista@Example.hu"}` (kind unknown, carried) | `value.not-canonical` | `kis.pista@example.hu`, **another fingerprint** |
| `{"$fingerprint":"sha-512:` 64 hex digits `"}` (hash unknown, any length from 32) | `fingerprint.text` | `fingerprint.text` |
| `{"$quantity":"5 kW.h/m2"}` (the later code itself) | reads it | same fingerprint |

**Expected:** what a correct version 1 wrote is readable for ever, with the same fingerprint. The text promises both halves separately
(carry what you do not know; exactly one byte form), and they collide the day a name that was *carried* becomes *known*. The other
direction is safe: version 1 carries what version 2 wrote.

**Who writes such bytes:** not only a newer HEX. `plain.read` turns any hand-edited or imported JSON with a one-key `$name` map into a
typed text of that kind (finding 9), and any quantity with a visible ASCII unit is carried.

**Cost later:** every stored value with a later-defined kind, alias or hash is either refused whole (a document does not open) or
changes its fingerprint without anyone touching it. It cannot be repaired afterwards without knowing which version wrote each value.

**Proposed fix** (any one closes it; they can be combined):

- *Say the rule for later versions in §7:* a later version may give meaning to a name only so that every text version 1 could have
  carried under it stays valid and canonical as it is. In practice: a new unit gets **no ASCII "also read" name** (non-ASCII ones are
  safe: they cannot be carried), a new kind or hash must accept old texts as they are, or
- *Fence the names now:* kinds and unit codes that layer 1 may define later are refused today unless they are in the table (no
  carrying of plain names), and carrying is kept for a marked space such as `x-…`, which layer 1 promises never to define. This is the
  cleanest, and costs the `{"$colour-2":"x"}` and `3 parsec` vectors.
- *For hashes:* a method name from IANA's registry is checked against the registry's own length even while the method cannot be
  computed (the registry has under twenty names), so `sha-512:` with 64 digits is refused today, not later.

## 2. The byte form has no version of its own

**Sections:** §7, §10, the first line ("Version 1").

**The case:** none to run; it is an absence. `11-…mjs` part 2 shows the fact it rests on: `fingerprint.ofValue(v)` is exactly
`fingerprint.ofBytes(value.encode(v))`.

**Observed:** a sorting order has a versioned name and "a changed rule is a new name". A hash has a name, "so replacing it one day
means a new name beside the old ones". Files carry `{format, version}`. The byte form, on which every value fingerprint rests, has
neither: `sha-256:…` says which hash, not which rules turned the value into bytes. §1 itself expects movement ("Not stable yet, so not
relied on: the IETF's stricter CBOR profiles").

**Cost later:** any correction to §7 (findings 1 and 7 are two candidates) gives old and new fingerprints of one value that look
alike and cannot be told apart.

**Proposed fix:** one paragraph in §7: *the bytes that version 1 writes for a value never change; later versions only add (new tags,
new kinds), and never write differently anything version 1 could write.* If that promise is too strong to give, reserve the way out now:
a second rule set gets its own first byte (CBOR's self-describing tag 55799 exists for this) so its fingerprints can never be mistaken
for version 1's. RFC 8949 §4.2.2 puts this duty on the protocol: "the protocol's deterministic encoding needs to specify" such choices.

## 3. Stored sort keys depend on the host's Unicode tables

**Sections:** §1 ("Unicode 18.0, UAX #15 revision 58"), §3.3 ("Take the NFD form", "Keys may be stored"), §3.4 ("stored indexes stay
right for ever"), §3.3's own reason against `Intl.Collator` ("its rules change with the version, so a stored index would silently
become wrong").

**The case:** `32-keys-and-unicode.mjs`. It asks two hosts on this same PC for the NFD form of twelve texts: Node 24.18 (Unicode 17.0)
and Windows PowerShell 5.1 (.NET Framework, which asks Windows 10).

| Text | NFD in Node | NFD in .NET on this Windows | `hu-1` key |
|---|---|---|---|
| U+11938 (added in Unicode 13) | 11935 11930 | 11938 | **differs** |
| U+105C9 (Unicode 16) | 105D2 0307 | 105C9 | **differs** (and a mark appears at level 2) |
| U+16D68, U+11383 (Unicode 16) | two characters | one | **differs** |
| `a` + U+1AC7 + U+0323 | 61 0323 1AC7 | 61 1AC7 0323 | **differs** (the order of marks) |
| `é`, and characters up to Unicode 7 | same | same | same |

**Expected:** one text and one order name give one key, on every device and in every language.

**The standard's text:** Unicode promises that the normalised form of *assigned* characters never changes; a code point that was not
assigned in the host's version is left alone by that host and taken apart by a newer one. Every Unicode version adds such characters.
The text also names Unicode 18.0 (published 2026-09-16, UAX #15 revision 58: the citation is right), while the engine the vectors were
made on carries 17.0, and no engine with 18.0 was tried.

**How much it matters:** Hungarian and every text made of characters older than about 2014 are safe. The risk is rare scripts and
stacked marks. But the failure is the silent kind: two devices hold one index, each sorted by its own keys, and a search by halving
misses entries. It is the very failure the text gives as its reason for not using the system's sorting.

**Cost later:** once keys are stored, a repair changes keys under a published name, which §3.4 forbids, so it needs a new name for
all five orders that use NFD.

**Proposed fix:** in §3.3, pin the tables: "NFD by the data of Unicode *N*; a code point not assigned in Unicode *N* is kept as it is,
whatever the host's own tables say", with *N* the version the vectors are made on, and add the four texts above to the vectors so that a
host with other tables fails loudly. An implementation on an older host then needs a short list of the later additions (dozens of
characters). The cheaper wording, if that is too much: "keys are equal across hosts only for texts whose characters were all assigned in
Unicode *N*; a stored key of another text may be recomputed". The same sentence belongs beside `text.same`.

## 4. Two orders have rules the text does not give

**Sections:** §3.4, `hu-windows-1` and `hu-linux-1`.

**The case:** `33-paper-vs-code.mjs` and `34-paper-vs-code-rest.mjs`. A separate reader (a fresh agent that was given lines 1 to 176 of
`SPEC.md` and nothing else: no code, no vectors, no report) wrote all six orders from the paper: `paper-orders.mjs`, with its 23 guesses
and 11 other remarks in `paper-orders-notes.md`. Its keys were then compared with the code's on 60,000 texts built from awkward pieces.

| Order | Texts with another key | Pairs in another order | Where |
|---|---|---|---|
| `hu-1`, `hu-akh-1`, `hu-macos-1`, `codepoint-1` | 0 of 60,000 | 0 | |
| `hu-windows-1` | 6,465 | 391 of 161,250 | a doubled long letter with capitals |
| `hu-linux-1` | 11,834 | 0 | level 4, the count after a doubled long letter |

- **Windows, doubled letters.** The text gives the capitals of a doubled letter only as a macOS "addition" (`ccs`, `Ccs`, `CCS`). For
  Windows it says nothing, and the code does something else: any first sign followed by a titled long letter, so `cCs`, `CCs`, `cCS`
  and `sSZ` are doubled (cs cs) in `hu-windows-1` and are c + cs in `hu-macos-1`. The code is the one that is right: it agrees with
  Windows itself on all 149,629 pairs of the class (`30-orders-real.mjs`, class C). *Fix:* say it in the Windows paragraph.
- **Linux, level 4.** "count(1 + the number of elements skipped since the last one)": for `ssza` the code counts the doubled sz as one
  skipped (`02 ff`), the reader as two (`03 ff`), because "a doubled long letter gives its place twice". The order of texts is the same
  either way; the stored key is not. *Fix:* "a doubled long letter is one element here".

The paper version passes all 76 sorting vectors (`text.sortKey` 28, `text.sort` 39, `text.compare` 9), so **the vectors do not catch
either difference**. *Fix:* add `cCs`, `CCs`, `sSZ` (Windows and macOS keys) and `ssza`, `CCS!` (Linux key) to the vectors.

**The other 21 guesses** happened to fall the way the code does, which says the text is close, not that it is closed. The ones that
touch ordinary texts and should become sentences: the ¨ that makes `ö` is used up in the three variants too (the word "remaining"
is only in §3.3; guess 12); what a "place" is in the Windows table: every element of level 1, also a sign and a character of several
bytes (the word is defined as "the letter's byte"; guess 11); a number gives one `02` at level 2 of `hu-macos-1` (guess 17); digits and
`$ £ €` give `02` at level 3 of `hu-linux-1` (guess 19); letters are formed from left to right (guess 4); a mark at the start of a text
is a sign of its own (guess 1); with both ¨ and ˝ the first one in NFD order decides (guess 5); a hyphen that "gives nothing" still
keeps `s-z` and `1-2` apart (guess 14); the code point of every mark name (only two are given; guess 3). `paper-orders-notes.md` has
all of them with a smallest example each.

**Cost later:** each is a sentence today. After keys are stored, two programs that read the text differently hold different keys under
one name, and the repair is a new name.

## 5. The Windows and macOS orders against the real systems

**Section:** §3.4: "All variants promise the order of the real system for ASCII, the Hungarian letters, Latin letters with the marks
named, and the signs listed."

**The cases:** `30-orders-real.mjs` (362,229 pairs in 19 classes chosen to be awkward, asked of `CompareStringEx` with hu-HU, of
`StrCmpLogicalW`, and of ICU 78.3) and `31-windows-letters.mjs` (letters of the neighbouring languages and real names).

**Held, and worth saying first:** hyphens and apostrophes in every position (0 of 127,195 pairs the other way), leading zeros against
what follows (0 of 189), long letters in every mixture of capitals (0 of 180,825), all listed signs, digits beside letters, a hyphen
after 255 places, Vietnamese letters with two marks (0 of 231), and 27 spellings of real names such as `Timișoara`, `Łódź`, `Nguyễn`, `Škoda`,
`Rīga` (0 of 351). ICU against `hu-macos-1`: 0 in the same classes.

**Not held:**

| What | The real system | The order here | Inside the promise? |
|---|---|---|---|
| `ǘ ǚ ǜ` (pinyin), `ȫ ṏ ṻ` (Livonian): o or u with ¨ and a second mark | Windows: the letter is `u` / `o`; ICU: `ö`/`ü` only when the ¨ is the first mark, so `ṏ ṻ` are `o`, `u` | always the letter `ö` / `ü` | yes: Latin letters with named marks. 17 of 171 pairs (Windows), 8 of 171 (ICU) |
| control characters U+0001–U+001F, U+007F | Windows and ICU do not count them at the first level (`a␁z` after `ab`) | level 1 byte `01` (`a␁z` before `ab`) | by the letter yes ("ASCII"). 60 of 204 pairs (Windows), 39 of 186 (ICU) |
| macron `ā ē ī ō ū` in `hu-windows-1` | before tilde, ring and ogonek | after them ("others") | no: the Windows table does not name it (the macOS table does). 147 of 3,054 |
| `ß æ œ ı ð þ ŋ` | Windows and ICU: `straße` beside `strasse`, `æ` beside `ae`, `ı` beside `i` | all after `zs` | no, but they are Latin letters, and *Differs* does not list them. 84 of 374 |
| odd pairs of two named marks on one letter (cedilla with ogonek) | sums do not always match | "several marks add up" | at the edge. 233 of 13,084 |

**Also:** names that differ only in capitals are equal for Windows and "here the text decides (`A`, then `a`)". That puts `Jácint`
before `jácint`, against AkH 12 rule 14 a) ("a kis kezdőbetűs szó megelőzi a nagy kezdőbetűst") and against `hu-1`
(`35-akh-lists.mjs`). Since Windows has no opinion there, the tie could follow the Hungarian rule at no cost to the likeness.

**Cost later:** "A published order never changes; a changed rule is a new name." Every row above is free today and a
`hu-windows-2` or `hu-macos-2` afterwards, with the old order kept in every implementation.

**Proposed fix:**

1. State in §3.4 that the four orders added on 2026-12-22 are **not published yet** (their keys must not be stored) until a second
   reader and the real-system checks have passed, and say what makes an order published.
2. `ö`/`ü` rule per order: only mark (Windows), first mark (macOS). Control characters: give nothing at levels 1 and 2 in the two
   orders, or narrow the promise to "printable ASCII". Name the macron in the Windows table (its weight can be measured as the others
   were). List `ß æ œ ı ð þ ŋ` under *Differs*, or place them.
3. Decide the capitals tie in `hu-windows-1` (question 4 below).

## 6. `id.derive` gives two IDs for one old name

**Section:** §9: "each device gets the same new ID for the same old one."

**The case:** `10-id.mjs`, part 7.

**Observed:** `id.derive('src', 'é')` is `6WRC-NJKE-BQZW-PX78-JKQK` when the é is one character and `8YDK-2CGJ-AQJJ-6VQ8-AQW1` when it
is `e` with an accent. The two look the same on every screen; a file name is the first form on Windows and often the second when it
comes from a Mac. Capitals and a trailing space also give other IDs (that part is to be expected, but is not said).

**Expected:** by §3.2 this follows (stored text is never changed), but the sentence promises more than that: the same *old ID*, as a
person sees it, gives the same new one.

**Cost later:** IDs are for ever. A migration run on two devices with two spellings makes two things out of one, and later merging
is a higher layer's problem.

**Proposed fix:** decide before the first migration, because either choice fixes the outputs: (a) `derive` takes the NFC form of both
texts (old names are names, not content; the two vectors keep their answers, both being ASCII), or (b) keep the bytes and say it:
"exactly the same characters; normalise first if the names passed through file systems". Also say what `derive` does if the 95 bits are
all zero (the code returns nothing, without an error; it cannot be reached by trying).

## 7. What an ID and a fingerprint cost in the byte form (a question)

**Section:** §7, "every other kind: tag 27".

**The case:** `10-id.mjs`, part 8.

**Observed:** an ID is 12 bytes of content and 36 bytes in a value (`d8 1b 82 66 "hex/id" 78 18` and 24 characters). A fingerprint is
32 bytes of content and 93 in a value. `instant` and `date` have short tags of their own; the two kinds that layers 2 to 5 will write
most often (every reference, every link to content) do not.

**Cost later:** moving either to a shorter form changes the fingerprint of every value that holds one.

**Not a fault:** the text form is uniform and readable in a hex dump. It is a choice to confirm while it is free (question 3).

## 8. "The shortest decimal" of a double is not one number

**Section:** §4: "`number.fromDouble` takes one over on purpose, as the shortest decimal that gives the same double back".

**The case:** `20-number.mjs`, part 6.

**Observed:** for 183,423 of 399,807 random doubles there is a second decimal of the same length that reads back as the same double
(`8697636093.528997` and `8697636093.528998`). For the smallest double the text allows `3e-324` to `7e-324`; the vector says `5e-324`.

**The standard's text:** ECMA-262, Number::toString, step 5: "the least significant digit of s is not necessarily uniquely determined
by these criteria"; only its Note 2 *recommends*: "choose s such that s × radix^(n−k) is closest to ℝ(x). If there are two such
possible values of s, choose the one that is even." Every current engine follows the note, C's `printf` does not.

**Cost later:** a value taken from a double differs by one digit between two implementations, so its fingerprint differs.

**Proposed fix:** one sentence: "… the shortest; of several, the one nearest to the double's exact value; of two equally near, the
even one", and three vectors where the candidates differ.

## 9. "Any ordinary JSON file has a fingerprint"

**Section:** §8, last line, and "for taking over existing JSON files".

**The case:** `21-value.mjs`, part 6.

| An ordinary file | `plain.read` |
|---|---|
| `{"$schema":"https://…","name":"x"}` (most config files today) | `plain.dollar` |
| `{"$ref":"#/definitions/a"}` (JSON Schema, OpenAPI) | read **silently** as a typed text of kind `ref` |
| `{"$id":"https://example.com/s.json"}` | `id.character` |
| `{"$date":"2026-12-22T10:00:00Z"}` (database exports) | `time.date` |
| `1e999`, a number of 40 digits, 65 lists deep, `"\ud83d"`, a key twice | refused, each with its code |

**Expected:** by the sentence, a fingerprint. The report already says it more carefully ("unless a key starts with `$`").

**Cost later:** small for the refusals. The silent case is the dear one: a schema file read today has `hex/ref` typed texts inside its
fingerprint, and any later way of importing such files gives it another.

**Proposed fix:** say in §8 what is not taken (keys beginning with `$`, numbers beyond §4, depth), and give importing a name of its
own: a reading mode in which every key is an ordinary key (it writes `$$schema` back), so that someone else's file is never mistaken
for HEX's own typed texts.

## 10. What `fingerprint.read` takes

**Section:** §10.

**The case:** `11-…mjs`, part 1.

- `sha256:` with 64 digits is accepted as an unknown method. It is the same digest as `sha-256:…` written as container tools write
  it, and the two are different values with different fingerprints. `md5:` with 32 digits and `sha-1:` with 40 are accepted too: the
  floor of 32 digits is exactly MD5's size.
- "The method's name comes from IANA's registry", but four of its names (`sha-256-120`, `-96`, `-64`, `-32`) can never be written
  (fewer than 32 digits), and `blake3`, used in the vectors as the unknown one, is not in it. Neither is wrong; the sentence claims
  more than the rule does.
- §8 says typed texts are read leniently in the text form; a fingerprint is not (`{"$fingerprint":"sha-256:BA78…"}` is
  `fingerprint.text`, while `{"$bytes":"00FF"}` is read). PowerShell's `Get-FileHash` prints capitals.

**Cost later:** widening what is read is free at any time. Narrowing (`sha256:`) breaks stored typed texts.

**Proposed fix:** refuse the registry's names in other spellings (`sha256`, `sha1`, `sha_256`) now; read capitals in the text form
and write small letters; say "at least 128 bits" in words so the floor is a decision and not an accident.

## 11. "Sorts like Windows Explorer": only where Windows is set to Hungarian

**Section:** §3.4, `hu-windows-1`: "That is what Explorer's `StrCmpLogicalW` does with the user's own language; both gave the same
answer on 200,000 pairs."

**The case:** `30-orders-real.mjs`, the last lines of the Windows part.

**Observed on this PC** (DESKTOP-EE24ALH, Windows 10 build 19045, the user's regional format is **en-GB**):

- `StrCmpLogicalW` (Explorer's own function) and `CompareStringEx` with the *user's* locale agree on all 362,229 pairs. That confirms
  how Explorer works.
- `StrCmpLogicalW` and `CompareStringEx` with **hu-HU**, which is what `hu-windows-1` was measured against, disagree on 6,347 pairs:
  here Explorer puts `cs` before `cz` and `gy` before `gz`, and sees `cS` and `cs` as equal.

So the order is right for a Windows in Hungarian and was never compared with Explorer in Hungarian, only with the function Explorer
calls. The text does say "on an English PC it sorts `cs` as c and s"; what it does not say is that the PC the lists will be looked at
on is such a PC.

**Cost later:** none in data. It decides what "as in Explorer" will look like next to a real Explorer window (question 1).

## 12. Smaller holes in the text

Each is a sentence to add; none changes stored data unless noted.

- **Which error when two limits break at once** (§4). 35 digits *and* out of range gives `number.too-long`; division by zero wins over a
  bad step, a bad step over a bad mode (`20-number.mjs`, part 1). Only §7 says "any one of their codes is right". Either say the same
  for §4 or give the order; the vectors hold no such case.
- **`half-even` on a step that is not a power of ten** (§4): "even" is the even *count of steps*: 2.5 to a step of 5 gives 0, 7.5 gives
  10, 0.125 to 0.25 gives 0 (`20-number.mjs`, part 5). The text shows only 2.5 → 2.
- **"Whole numbers of 120 bits or more"** (§11): enough to hold 34 digits, not to compute with them. `5^48 × 2^112` is a valid product
  of 20 digits whose value before lowering has 224 bits; `number.compare('1e399', '1e-400')` done plainly lines up 800 places
  (`20-number.mjs`, part 3). A layer 0 in machine code needs to be told.
- **The lower limit is on the last digit** (§4): `1e-400` is a number, `1.5e-400` is `number.range`, `2e-400` is a number. The text
  says so in symbols (e ≥ −400); a sentence would spare the surprise.
- **Heads `1f`, `3f`, `df`** (§7): additional information 31 on a whole number or a tag is not an indefinite length and not "readable
  but written differently"; the code answers `value.not-canonical`, the text names no code and there is no vector (`21-value.mjs`, part 2).
- **"Hyphens" in `id.read`** (§9): only U+002D. U+2010 and U+2011, which §3.4 itself calls hyphens and which a word processor puts into a
  printed ID, are `id.character`, while the no-break spaces are skipped (`10-id.mjs`, part 5). "Missing" bytes in `id.make` means "not
  exactly 12" in the code (13 bytes are refused too).
- **Order names** (§3.4): no pattern is given ("a name with a version"), nor the order of `text.orders` after `hu-1`; adding an order
  changes the answer of the existing `text.orders` vector. The table "the same six names" has five rows (`codepoint-1` is missing).
  "A space or hyphen counts and comes first" (§3.3) is true of U+0020 and U+002D only: a no-break space sorts after `zs` in `hu-1`.
- **What a stored key is.** A key holds the text again and is 3 to 5 times its size (`Kovács János`: 14 bytes of text, 52 of key in
  `hu-1`, 72 in `hu-linux-1`). Keys of two orders compare without any error and give an order neither would (`32-…mjs`, part 4). Worth
  one sentence: a key is a cache, never part of a fingerprinted value, and a reader that meets an order name it does not know sorts
  again from the texts.
- **A zone name in a `zoned` text** is checked for form only (as the text says), so `[europe/budapest]` and an offset the zone never
  had are valid, different values (`21-value.mjs`, part 4). Fine as designed; the consequence, two byte forms for one appointment,
  could be said.

## 13. Faults in the code only

- `plain.read`: a typed text at depth 64 is refused as `value.depth` when more than about 200 white-space characters stand between `{`
  and the key, against "a typed text does not count as a level of nesting" (`21-value.mjs`, part 7; `typedAhead` in `core/plain.mjs`
  looks at 200 characters).
- `id.derive` returns nothing instead of refusing if the first 95 bits of the hash are zero (`core/id.mjs`; one case in 2^95).

---

## What held up

| Claim | How it was tried | Result |
|---|---|---|
| The check character catches every single wrong character and every swap of two | the 20 weights are distinct and non-zero (the proof); 248,000 single errors and 73,609 swaps at any distance | 0 missed |
| "31 of 32 other mistakes" | two wrong characters; one character typed late | 1 in 30; 1 in 32 slip through |
| Clash: 1 in 80 thousand million for a thousand million IDs | n² / 2·2^95 | 1 in 7.9 × 10^10 |
| The alphabet and the reading rules are Crockford's | his page | they are; his check symbol (modulo 37) is a different one, which the text does not claim |
| `decode` accepts exactly what `encode` writes | 90,480 damaged byte strings; 12,431 still decode | every one writes back the same bytes; no crash |
| value → bytes → value, value → text → value | 4,000 random values | all equal |
| Map keys "in the byte order of their encoded form (so shorter first)" | RFC 8949 §4.2.1; a key of 24 bytes after one of 23 | right |
| Numbers: lowest form, tag 4, bignum limits, integers to ±2^64 | RFC 8949 §3.4.3, §3.4.4, §4.2.2 | right, and the text makes the choices §4.2.2 asks a protocol to make |
| The 34-digit limit fits decimal128; `sha-256` is IANA's name; tags 0, 1004, 27 | the registries | right |
| `hu-1` and `hu-akh-1` against AkH 12 rule 14 a) to d) | all 22 columns of the book's lists | `hu-akh-1` keeps every column; `hu-1` differs only at 14 d), as it says |
| Rule 14 e) "allows other customs for lists" | the rule's text | it does |
| "Signs on both sides of one never join" (`hu-akh-1`) | the book's `kis számban` before `kistányér` | right, and needed |
| `hu-windows-1` against Windows | 362,229 awkward pairs | 0 the other way outside finding 5 |
| `hu-macos-1` against ICU 78.3 | the same pairs | 0 the other way outside finding 5 |
| The paper is enough for §3.3 | a reader without code or vectors | `hu-1`, `hu-akh-1`, `hu-macos-1`, `codepoint-1`: equal keys on 60,000 texts; all 76 sorting vectors pass |
| The six example names in each order | the reader's version and the code | all five rows as printed |

## Questions

1. **For the Founder: which Explorer?** On this PC Explorer is set to en-GB and does not sort the Hungarian way (`cs` before `cz`).
   `hu-windows-1` matches Explorer on a Windows whose regional format is Hungarian. Is that the look that was meant? *Taken for now:*
   yes, nothing changed; easiest to undo, since only the text's wording depends on it.
2. **For the Founder: may a later version refuse something an earlier one stored?** (Finding 1.) If never, one of the three fixes
   must go in before layer 2 stores a value. *Taken for now:* never, as §7 reads.
3. **For HexTower: 36 and 93 bytes** for an ID and a fingerprint inside a value: confirm, or give them a short form while it is free
   (finding 7).
4. **For HexTower: the capitals tie in `hu-windows-1`**: `Jácint` before `jácint` (as now) or the Hungarian rule, small first?
5. **For HexTower: are the four new orders published?** Proposed: not until findings 4 and 5 are settled and a Mac and a Linux were
   asked (the report's own item 2).
6. **`id.derive`: normalise the old name or not** (finding 6)? To decide before the first migration.

## Standards read (2026-12-22)

IANA Named Information Hash Algorithm Registry; Crockford, *Base 32*; RFC 8949 §3.4.3, §3.4.4, §4.2.1, §4.2.2; ECMA-262 (the
current draft), Number::toString, step 5 and Note 2; AkH 12 rules 14 a) to e), 15, 16 (szotar.net, helyesiras.mta.hu); Unicode 18.0 release page and UAX #15
revision 58. Not read: ISO and IEC texts (sold), glibc's locale files, Apple's sources; `hu-linux-1` and the Finder could not be asked
here.

## How to run the cases

```powershell
cd docs\hex\reviews\L1-PROOF-cases
node 10-id.mjs
node 11-fingerprint-and-later-versions.mjs
node 20-number.mjs
node 21-value.mjs
node 30-orders-real.mjs        # asks Windows through 30-windows.ps1; about a minute
node 31-windows-letters.mjs
node 32-keys-and-unicode.mjs   # asks Windows PowerShell 5.1 through 32-unicode.ps1
node 33-paper-vs-code.mjs
node 34-paper-vs-code-rest.mjs
node 35-akh-lists.mjs
```

Each prints what it found; none writes into the repo (two use a folder in the system's temp place and delete it). The numbers in this
document are from runs on Node 24.18.0 (Unicode 17.0, ICU 78.3) and Windows 10 build 19045.
