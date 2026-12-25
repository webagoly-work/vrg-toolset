# Matter: layer 1 of the HEX foundation

Version 1, 2026-12-22. This text is enough to write the layer again in another language. The proof is `vectors.json`: an
implementation is correct when it gives every answer in that file. If this text and the vectors disagree, that is a fault to be fixed,
not a choice.

**What may still change.** Nothing has been stored in this form yet. Until the first value is stored by layer 2, and at the latest until 2026-12-31, a form, a rule or a
sorting order may still be corrected under its present name. After that the promise of §7.1 holds, and a changed order gets a new name.

**The one idea.** Everything the layers above handle is a *value*: nothing, yes/no, a number, a text, bytes, a list, a map, or a
*typed text* (a date, a quantity, an ID …). Every value has exactly one byte form, so it has exactly one fingerprint.

## 1. Standards relied on

Read on 2026-12-22 in their current text, except those marked *, which are sold and were checked only for edition and status.

| Standard | Used for |
|---|---|
| RFC 3629 (STD 63) | UTF-8 |
| Unicode 17.0 (UAX #15), on purpose not the newest: §3.2 | NFC and NFD, for comparing only |
| AkH 12, rule 14; CLDR collation `hu` | Hungarian order |
| RFC 8259 (STD 90) | JSON, the text form |
| RFC 8949 (STD 94) §4.2.1; RFC 8943; CBOR tag 27 | the byte form |
| IEEE 754-2019* decimal128 | the 34-digit limit |
| SI Brochure 9th edition, version 4.01 (June 2026); UCUM 2.3 (2026-12-08); IEC 80000-6:2022*; ISO 4217:2015* | units |
| ISO 8601-1:2019 with Amd 1:2022*; RFC 3339; RFC 9557 | dates, instants, times in a zone |
| ISO 8601-2:2019 with Amd 1:2025*, through the Library of Congress EDTF text | uncertain dates |
| FIPS 180-4 (August 2015); IANA Named Information registry | SHA-256 and its name |
| Crockford, Base 32 | the alphabet of IDs |

**Not stable yet, so not relied on:** the IETF's stricter CBOR profiles (CDE has expired; `cbor-serialization` and dCBOR are drafts).
FIPS 180-5 is announced; it removes SHA-1 and does not touch SHA-256. Both parts of ISO 8601 are being revised.

## 2. Conventions

- **Errors.** A function gives a right answer or refuses with a *code* (such as `number.text`). It never guesses and never returns
  "not a number". The codes in the vectors are binding, the wording is free. All codes with their explanation: `core/error.mjs`.
  An input of the wrong sort altogether (nothing where a text belongs) is `argument`.
- **Byte order** is big-endian (highest byte first) everywhere. *Why:* CBOR and SHA-256 both use it, and it reads like a written number.
  Little-endian matches today's processors, but saves nothing here.
- **Text patterns** below are exact: ASCII digits, capitals as shown, nothing before or after.
- **Bytes as text** are lower-case hex; `bytes.fromHex` also reads capitals. Error `bytes.hex` for anything else. *Why not Base64:* a third shorter than
  hex, but it has several dialects and nobody can read it.
- `bytes.compare`: by the first differing byte; if there is none, the shorter one is first.

## 3. Text

### 3.1 Bytes and text

`text.encode`: text → UTF-8. Half of a surrogate pair is `text.surrogate`. `text.decode`: UTF-8 → text, strictly; an overlong form, a
surrogate, a code above U+10FFFF or a cut sequence is `text.utf8` with the position of the first byte of the bad sequence. Never replaced by "�". A byte
order mark is kept, like any character.

### 3.2 The same text?

`é` can be stored as one character or as `e` and an accent. **Stored text is never changed**, so these are two different values with two
fingerprints. `text.same(a, b)` says whether their NFC forms are equal; `text.normalise` gives the NFC form for whoever asks for it.

*Alternative:* normalise everything on the way in, as dCBOR does. Rejected: it changes what the person wrote, a file could no longer be
given back bit for bit, and layer 0 would need Unicode tables just to compute a fingerprint.

**NFC and NFD are those of Unicode 17.0, on every host and for ever**, here, in the orders (§3.3, §3.4), in unit names (§5) and in `id.derive` (§9). A character
that Unicode 17.0 does not have is left as it is: not taken apart, not joined, and no mark (combining class 0), so nothing moves past it. *Why:*
every Unicode version adds characters that are taken apart and marks that change places. With the host's own tables one text gets two sort keys on two
devices, and a search in a stored index misses entries without any error. So do not call the host's function, unless the text has only characters
below U+0300 or the host carries exactly 17.0. The data: `UnicodeData.txt` and `CompositionExclusions.txt` of 17.0; the same in
`core/unicode-data.mjs` (2,081 characters, 964 marks). U+1ADE, a mark only since Unicode 18.0, is in the vectors to catch a newer host.

### 3.3 Hungarian order, `hu-1`, the default

`text.sortKey(text, order?)` → bytes; comparing keys byte by byte gives the order. `text.compare` and `text.sort` do that. Without a name the
order is `hu-1`; §3.4 has the others. A text without a UTF-8 form is `text.surrogate`. Keys may be stored; if the rule ever changes, it gets a new name.

A stored key is a cache: it holds the text again and is 3 to 5 times as long, it is never part of a fingerprinted value, and a reader that does not know the
order's name sorts again from the texts. Compare whole keys as unsigned bytes with their length; the text at the end may hold a 00.

Take the NFD form. A *sign* is a character with the combining marks (U+0300–U+036F, no others) after it; a mark with nothing before it is a sign of its own.
Then form *letters* from left to right, at each place the longest that fits, a doubled one included (`cssz` is cs, sz; `dzzs` is dz, zs). Capitals do not
matter here. Only signs without marks go into a letter of more than one sign:
`a b c cs d dz dzs e f g gy h i j k l ly m n ny o ö p q r s sz t ty u ü v w x y z zs`. A doubled long letter counts as two (`ssz` = sz sz,
`ddzs` = dzs dzs). `o` or `u` with ¨ or ˝ is the letter ö or ü; if it has both, the first of them in NFD order decides. That mark is then used up, here
and in every order of §3.4. *Capital* and *small* mean A–Z and a–z only, *digit* means 0–9 only, in all orders.

In the lists of signs here and in §3.4, `\|` is one sign, `|` (the backslash is only for the table), and `\` alone is a backslash.

Key = level 1, 00, level 2, 00, level 3, 00, the original text in UTF-8. Bytes of each level, in hex:

| Level | Each letter or sign gives |
|---|---|
| 1, letters | its place in the list above, a = 40 … zs = 64 |
| 1, other | a digit: its ASCII code. One of ``␠_-,;:!?.'"()[]{}@*/\&#%`^+<=>\|~$`` (␠ is the space): 02 … 22 in that order. Another character below U+0080: 01. Anything else: its UTF-8 bytes |
| 2, accents | every letter or sign: 02 (03 for ő and ű), then one byte per remaining mark: acute (U+0301) 10, grave (0300) 11, breve (0306) 12, circumflex (0302) 13, caron (030C) 14, ring (030A) 15, diaeresis (0308) 16, double acute (030B) 17, tilde (0303) 18, others 20 + (code − 0300) |
| 3, capitals | a capital A–Z (with or without marks) 03; every other sign 02, also `Ł`, digits and punctuation. For a letter of several signs: all small 02, mixed 03, all capital 04. In a doubled letter the first half gives 05, or 06 if the word's sign there is a capital; the second half gives the byte of its own signs (`Ssz` 06 02, `sSZ` 05 04) |

*Why:* AkH 12 rule 14, whose own examples are in the vectors: `a` and `á` count as equal unless nothing else differs, small before
capital, `cs` after every `c`. *One difference:* a space (U+0020) or hyphen (U+002D) counts and comes first ("kis virág" before "kisebb"); a no-break space
and the dashes stand after `zs`, like every sign the table does not name. Rule 14 d)
ignores word boundaries, rule 14 e) allows other customs for lists. Browsers, Node and Android's ICU count both as `hu-1` does. Windows counts
the space but looks at a hyphen only when all else is equal; `hu-windows-1` does it that way.
*Limits:* in compounds such as "házszám" (ház + szám) the `zs` is really z + sz, which cannot be told without a dictionary; no program does. Letters
that Unicode does not take apart (ł, đ, ß) come after `zs`.

*Alternative:* the system's own sorting (`Intl.Collator`). Rejected as the base: its rules change with the version, so a stored
index would silently become wrong, and layer 0 has none.

### 3.4 Other orders

An order has a name with a version and turns a text into *levels*: lists of bytes 01 to FF, the most important first. The key is every
level followed by 00, then the original text in UTF-8, so only identical texts are equal. A name is `[a-z][a-z0-9-]*-[1-9][0-9]*`, compared exactly.
`text.orders` lists the names, in the order of this table; a version with more orders has a longer list.
**Keys of two orders cannot be compared: store the name of the order beside the keys.** An unknown name is `text.order`, never the default
instead. A published order never changes; a changed rule is a new name.

| Name | Mimics | Checked against |
|---|---|---|
| `hu-1` | nothing in particular: the default of HEX | ICU, the AkH 12 examples |
| `hu-akh-1` | the Hungarian spelling rules, AkH 12 | the book's own examples |
| `hu-windows-1` | Windows Explorer with Hungarian settings | Windows 10 itself |
| `hu-macos-1` | the Finder of macOS in Hungarian | documents and ICU only, no Mac |
| `hu-linux-1` | `sort` and `ls` with `hu_HU.UTF-8`, glibc 2.28 and later | the published table of glibc, no Linux |
| `codepoint-1` | the C locale, plain character order | GNU `sort` with `LC_ALL=C` |

The same six names, as each order puts them:

| `hu-1` | file-2, file1, file10, file2, kis virág, kisebb |
|---|---|
| `hu-akh-1` | file1, file10, file-2, file2, kisebb, kis virág |
| `hu-windows-1` | file1, file2, file-2, file10, kis virág, kisebb |
| `hu-macos-1` | file-2, file1, file2, file10, kis virág, kisebb |
| `hu-linux-1` | file1, file10, file-2, file2, kisebb, kis virág |
| `codepoint-1` | file-2, file1, file10, file2, kis virág, kisebb |

**What they share.** Text is taken apart into letters as in §3.3, with these additions:

- *Strokes:* `ł`, `đ`, `ø` and their capitals are l, d and o with a mark (stroke U+0335, for ø slash U+0338), which stands before the other marks. In all but `hu-1` and `codepoint-1`.
- *Titled:* a letter of several signs is one only as `cs`, `Cs` or `CS` (`dzs`, `Dzs`, `DZS`); `cS` is c and s, and `DZs` is dz and s. In `hu-windows-1` and `hu-macos-1`.
- *ö or o:* with one mark there is no question. With more, §3.3's rule holds in `hu-akh-1`; in `hu-windows-1` and `hu-linux-1` ¨ or ˝ makes ö or ü only if it is the only mark (`ǘ` is
  u with two marks); in `hu-macos-1` unless a mark of the same combining class stands before it (`ǘ` is ü with an acute, `ṏ` is o with two marks).
- *Place* is the letter's byte of §3.3 (a = 40 … zs = 64); a doubled long letter gives its place twice. A sign named nowhere below gives its UTF-8
  bytes at level 1; so does a digit with a mark, which is no number. At the other levels it counts like a small letter.
- *Marks* are named as in §3.3, and: dot (above) U+0307, macron U+0304, cedilla U+0327, ogonek U+0328, stroke U+0335, slash U+0338.
- A sign that gives nothing still separates: `s-z` is never sz, `1-2` is two numbers. Marks on it give nothing either (`hu-akh-1` leaves out only signs without marks).
- *Number:* a run of digits without marks: *zeros* is how many zeros lead, *digits* what is left ("0" is one zero and no digits).
- *count(n)*, for n of 1 or more: FF for as long as n is 255 or more, taking away 254 each time, then n.

Four orders mimic a system. They promise its order for ASCII with the control characters (but U+0000), the Hungarian letters, the 331 Latin letters that Unicode has ready-made
with one or two of the marks named, and the signs listed. Everything else is in a fixed order, by code point, which need not be the system's: other scripts and
symbols, other marks and rare pairs of marks, and **ß æ œ ı ð þ ŋ**, which stand after `zs` here, while Windows and ICU put `straße` beside `strasse`.

**`hu-akh-1`.** Source: *A magyar helyesírás szabályai*, 12th edition (2015), rules 14 and 15. As `hu-1`, but a space, no-break space,
hyphen (U+002D) or U+2010, U+2011 without a mark gives nothing at any level (14 d: word boundaries do not count); signs on both sides of one never join
into a long letter. Strokes count as marks (15). *Differs:* the rules say nothing about digits and other signs, so those are as in `hu-1`. Old
family names are to be split (`cz` = c + z), which happens; an old name with `cs` or `sz` for two letters cannot be recognised. Rule 16, the
general Latin alphabet for international lists, is another order and not here.

**`hu-windows-1`.** Source: measured on Windows 10 build 19045 (sorting version 60305) with `CompareStringEx`, hu-HU, digits as numbers,
case ignored. That is what Explorer's `StrCmpLogicalW` does with the user's own language; both gave the same answer on 200,000 pairs.

| Level | Gives |
|---|---|
| 1 | a letter: its place. A number: 3E, count(how many digits + 1), the digits in ASCII, then FF − zeros (at least 01), so 01 comes before 1. One of ``␠⍽⇥!"#$%&()*,./:;?@[\]^_`{\|}~‘’“”„£€+<=>±«»×§°…`` (⍽ is the no-break space, ⇥ stands for the five signs U+0009 to U+000D): 02 … 34 in that order |
| 2 | for each *element* of level 1 one byte, whatever the element is (a letter, half of a doubled letter, a sign of any length): 02 (1B for ő and ű) plus the marks, at most FF: acute 0C, grave 0D, dot 0E, circumflex 10, diaeresis 11, caron 12, breve 13, macron 15, tilde 17, ring 18, ogonek 19, cedilla 1A, stroke 1D on l and 1C elsewhere, slash 1F, others 2E + (code − 0300). A number gives 02 02 |
| 3 | only for U+0000–0008 02 … 0A, U+000E–001F 0B … 1C, U+007F 1D, `'` 1E, `-` 1F, `–` 20, `—` 21, which give nothing at the other levels: FF − ⌊p / 255⌋, FF − (p mod 255), then that byte. p is the number of elements before it (a number is two), a larger one than 60,000 taken as 60,000 |
| 4 | capitals, as level 3 of §3.3, for every element of level 1; a number gives one 02 |

In a doubled letter the first sign may be small or capital, whatever follows: `ccs`, `cCs`, `CCs`, `CCS` are all cs cs (`hu-macos-1` differs here). So `co-op` stands right
after `coop`. *Differs:* names that differ only in capitals are equal for Windows; here the small letter goes first, as AkH 12 rule 14 a) has it.
ö, ő, ü or ű followed by one more, separate mark stays ö or ü for Windows; here it is o or u.
Windows cuts a number longer than 19 digits, zeros included, into pieces; here it is one number. Explorer follows the language of the user's Windows, so on
an English PC it sorts `cs` as c and s. Microsoft says the order may change with a Windows version; this one will not.

**`hu-macos-1`.** Source, documents only: Apple calls `localizedStandardCompare` the Finder's order. Its published source uses the options
case-insensitive, numeric, width-insensitive and forced ordering, and CoreFoundation (the version published in 2015) hands texts to ICU with punctuation
counted, numbers by value, then accents, then capitals. The order here is ICU 78's for Hungarian with numbers by value.

| Level | Gives |
|---|---|
| 1 | a letter: its place. A number: 3E, count(how many digits + 1), the digits in ASCII. One of ``⇥␠_-–—,;:!?.'"«»()[]{}§@*/\&#%`^°+±×<=>\|~$£€``: 02 … 31 in that order (⇥ as above). The other control characters give nothing at any level. `‘ ’` as `'`, `“ ” „` as `"`, a no-break space as a space, `…` as three full stops, its marks on the last |
| 2 | 02 (03 for ő and ű, 04 for `‘ “`, 05 for `’ ”`, 06 for `„`), then a byte per mark: 10 to 18 as in §3.3, dot 19, stroke 1A, slash 1B, cedilla 1C, ogonek 1D, macron 1E, others 20 + (code − 0300). A number gives one 02 |
| 3 | a small letter or a sign 02; a capital 04; a long letter 02, 04 (`Cs`) or 06 (`CS`). A doubled long letter: 03 (`ccs`), 05 (`Ccs`) or 07 (`CCS`), then 02. A number: count(zeros + 1), so 2 comes before 02 |

Two additions when it finds long letters: the last sign may have marks, which count (`dzš` is dzs with a caron); a doubled one is one
only as `ccs`, `Ccs` or `CCS`. *Differs, or may:* no Mac was asked. A published Finder list of 15 names (English, 2026) comes out the same. CoreFoundation
starts comparing at the first difference, which could split a long letter there; Finder also has its own arrangement by kind and folder.

**`hu-linux-1`.** Source, documents only: glibc 2.42, `locales/hu_HU`, `locales/iso14651_t1_common` (unchanged since 2.28, 2018) and
`string/strcoll_l.c`. Only the facts were taken from these files, no text or code (they are LGPL). A long letter is one in any mixture of capitals.

| Level | Gives |
|---|---|
| 1 | a letter: its place. A digit: its ASCII code. `$` 02, `£` 03, `€` 04. The *late signs* (level 4) give nothing at levels 1 to 3 |
| 2 | 02; ö and ü 04; ő and ű 05; a long letter 07, a doubled one 06 07. Then a byte per mark: acute 03, diaeresis 04, double acute 05, grave 08, breve 09, circumflex 0A, caron 0B, ring 0C, tilde 0D, dot 0E, slash 0F, cedilla 10, ogonek 11, macron 12, stroke 13, others 20 + (code − 0300) |
| 3 | small and capital, written s and c, by the letter's signs: s, ss, sc, sss, ssc, scs, scc, c, cs, cc, css, csc, ccs, ccc are 02 to 0F. The first half of a doubled letter gives before that the byte of its one sign (02 or 09). Then 02 per mark |
| 4 | for each late sign: count(1 + the number of elements skipped since the last element that gave something here), then 02 … 51 in this order: U+0000–0008, 000E–001F, 007F, 0009–000D, then ``␠!"#%&'()*+,-./:;<=>?@[\]^_`{\|}~⍽§«°±»×–—‘’“”„…``. For everything else the same count and FF, except that long letters, ö, ő, ü and ű give nothing here and count as skipped, **a doubled long letter as one** |

So signs count only when all letters and digits are equal, and digits go one by one: file10 before file2. *Differs:* glibc does not join a letter and
a separate combining mark; here both spellings of `é` sort together. When glibc finds two lines equal, `sort` compares bytes, as here. Alpine
Linux (musl) has no language orders; there it is `codepoint-1`.

**`codepoint-1`.** No levels: the key is the text in UTF-8 (POSIX, the C locale). Capitals before small letters, every accented letter after `z`.

*Why in this form:* a program can offer the order its user knows, while stored indexes stay right for ever. *Alternative:* asking the system
itself. It changes with updates, differs between devices, and layer 0 has none.

## 4. Numbers

One kind of number: **an exact decimal**, c × 10^e with whole c and e. It is always kept in lowest form: c does not end in 0, and zero is 0 × 10^0. So
`1.50`, `1.5` and `15e-1` are the same number, and `2.0` is the whole number 2. A trailing zero does not say how precise a
measurement was; that must be written down separately.

**Limits:** c has at most 34 digits (`number.too-long`); e ≥ −400, and e + digits ≤ 400 (`number.range`). *Why 34:* it is what decimal128
holds, so databases and C libraries can take every number over. It is also enough: the world's yearly output in fillér has about 19 digits.

- The lower limit is on the last digit: `1e-400` is a number, `1.5e-400` is not. A number with too many digits is `number.too-long`, also when it is
  out of range too. In `divide` and `round`: a zero divisor is reported before a bad step, a bad step before a bad mode.
- `number.read(text)`; pattern `-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?`, at most 1000 characters (`number.too-long`). `1,5`, `+1`, `.5`,
  `1.`, `007` and `1 000` are `number.text`: a comma means a thousand to some and a tenth to others, so the screen has to settle that.
- **Written form.** With digits D (n of them) and exponent e: if e ≥ 0 and n + e ≤ 34, D and e zeros. If e < 0 and −e < n, a point
  inside D. If e < 0 and −e ≤ 34, `0.`, zeros, D. Otherwise `d.ddde±x`, without `+`, and without a point if n = 1. Minus in front.
- `add`, `subtract`, `multiply`: exact, or an error. `compare`: −1, 0, 1.
- `number.divide(a, b)`: exact, or `number.inexact` if the result never ends (1/3). `number.divide(a, b, step, mode)`: the multiple of `step`
  nearest to the true quotient, rounded once. By zero: `number.zero-division`.
- `number.round(x, step, mode)`: to a multiple of `step`: `0.01` for cents, `5` for Hungarian cash, `0.25` for quarter hours. A step of zero
  or less is `number.step`. **There is no default mode**, because the choice is worth money: `half-away` (2.5→3, −2.5→−3, usual in trade), `half-even` (2.5→2; it is the count of steps that becomes even: to a step of 5, 2.5→0 and 7.5→10),
  `down` (towards zero), `up` (away from it), `floor`, `ceiling`. Another name is `number.mode`.
- **Binary fractions** (what most programs call a number) are refused (`number.float`), since 0.1 + 0.2 is not 0.3 there.
  `number.fromDouble` takes one over on purpose, as the shortest decimal that gives the same double back; of several equally short ones the nearest to the double's exact value, of two equally near the even one,
  as ECMA-262 recommends and every browser does; C's `printf` does not (infinity and "not a number" are `number.range`); `toDouble` goes the other way and may lose digits.

*Alternatives:* whole fillérs or millimetres (every field then needs its own secret scale); fractions such as 1/3 (exact, but they grow
without limit and nobody writes a price that way); keeping `1.50` and `1.5` apart (the same price would have two fingerprints).

## 5. Units

A **quantity** is a number and a unit code: `2.5 mm2`. Written form: the number, one space, the code. In `unit.read(text)` the space may be
missing, several or non-breaking (U+00A0, U+202F), and the names under "also read" work too, after NFC (`2.5mm²`). The characters `0-9 . -` at the start, with an
  exponent if there is one, are the number, with the errors of §4. No number, no unit, or a unit that begins with a digit, a point or a comma: `unit.text`. The one exception is the unit `1`,
  which needs its space. A unit not in the table: `unit.unknown`.

- `unit.convert(q, code)`: exact, or `number.inexact` (10 min in hours). With a step and a mode, it rounds the result once. Base value = (x + plus) × times.
- `unit.compare(a, b)` never rounds. `unit.add(a, b)`: in the unit of `a`, exact. `unit.multiply(q, number)`.
- Different **kinds** never mix (`unit.kind`). *Why it matters:* W, V.A and var have the same dimension, but adding them is the classic mistake;
  the same goes for N.m and J, and for forint and euro (a rate is not a unit).
- °C and °F cannot be added or multiplied (`unit.offset`): 20 °C + 20 °C means nothing.
- `1000 mm` and `1 m` compare as equal but are **different values** with different fingerprints: the unit a person wrote is content.

Codes come from UCUM, because they are plain ASCII, unambiguous and case-sensitive; the symbol is only for showing. Not in UCUM, so taken from
their own standards: `var` (IEC) and money (ISO 4217). `{pcs}` is a UCUM annotation, that is, a plain 1. **A code never changes its meaning**; new
rows may be added, by the rules of §7.1; `unit.list` gives the table. A quantity whose unit this table does not know is still carried in a value (§7, §8), stored and fingerprinted, just not calculated with, provided
that its text is already in written form and the unit is visible ASCII (21–7E, so no space) that does not begin with a digit, a point or a comma. Otherwise `unit.unknown` or `unit.text`
(`3.0 parsec` is refused, `3 parsec` is carried).

Left out on purpose: radians (π has no exact decimal), horsepower (several exist), AWG (a numbering, not a unit), sums on decibels, and
general unit algebra (V × A = W), which belongs to a calculator in layer 10.

<!-- units:begin -->
| Code | Shown as | Kind | Times this = the kind's base unit | Also read |
|---|---|---|---|---|
| `m` | m | length | 1 |  |
| `km` | km | length | 1000 |  |
| `dm` | dm | length | 0.1 |  |
| `cm` | cm | length | 0.01 |  |
| `mm` | mm | length | 0.001 |  |
| `um` | µm | length | 0.000001 | `µm` `μm` |
| `[in_i]` | in | length | 0.0254 |  |
| `[ft_i]` | ft | length | 0.3048 |  |
| `m2` | m² | area | 1 | `m²` |
| `cm2` | cm² | area | 0.0001 | `cm²` |
| `mm2` | mm² | area | 0.000001 | `mm²` |
| `m3` | m³ | volume | 1 | `m³` |
| `L` | L | volume | 0.001 | `l` |
| `mL` | mL | volume | 0.000001 | `ml` |
| `kg` | kg | mass | 1 |  |
| `g` | g | mass | 0.001 |  |
| `mg` | mg | mass | 0.000001 |  |
| `t` | t | mass | 1000 |  |
| `s` | s | time | 1 |  |
| `ms` | ms | time | 0.001 |  |
| `us` | µs | time | 0.000001 | `µs` `μs` |
| `ns` | ns | time | 0.000000001 |  |
| `min` | min | time | 60 |  |
| `h` | h | time | 3600 |  |
| `d` | d | time | 86400 |  |
| `wk` | wk | time | 604800 |  |
| `A` | A | current | 1 |  |
| `mA` | mA | current | 0.001 |  |
| `uA` | µA | current | 0.000001 | `µA` `μA` |
| `kA` | kA | current | 1000 |  |
| `V` | V | voltage | 1 |  |
| `mV` | mV | voltage | 0.001 |  |
| `kV` | kV | voltage | 1000 |  |
| `Ohm` | Ω | resistance | 1 | `Ω` |
| `mOhm` | mΩ | resistance | 0.001 | `mΩ` |
| `kOhm` | kΩ | resistance | 1000 | `kΩ` |
| `MOhm` | MΩ | resistance | 1000000 | `MΩ` |
| `GOhm` | GΩ | resistance | 1000000000 | `GΩ` |
| `Ohm/m` | Ω/m | resistance per length | 1 | `Ω/m` |
| `Ohm/km` | Ω/km | resistance per length | 0.001 | `Ω/km` |
| `mOhm/m` | mΩ/m | resistance per length | 0.001 | `mΩ/m` |
| `S` | S | conductance | 1 |  |
| `mS` | mS | conductance | 0.001 |  |
| `W` | W | active power | 1 |  |
| `mW` | mW | active power | 0.001 |  |
| `kW` | kW | active power | 1000 |  |
| `MW` | MW | active power | 1000000 |  |
| `V.A` | VA | apparent power | 1 | `VA` `V·A` |
| `kV.A` | kVA | apparent power | 1000 | `kVA` `kV·A` |
| `MV.A` | MVA | apparent power | 1000000 | `MVA` `MV·A` |
| `var` | var | reactive power | 1 |  |
| `kvar` | kvar | reactive power | 1000 |  |
| `Mvar` | Mvar | reactive power | 1000000 |  |
| `J` | J | energy | 1 |  |
| `kJ` | kJ | energy | 1000 |  |
| `MJ` | MJ | energy | 1000000 |  |
| `W.h` | Wh | energy | 3600 | `Wh` `W·h` |
| `kW.h` | kWh | energy | 3600000 | `kWh` `kW·h` |
| `MW.h` | MWh | energy | 3600000000 | `MWh` `MW·h` |
| `var.h` | varh | reactive energy | 1 | `varh` `var·h` |
| `kvar.h` | kvarh | reactive energy | 1000 | `kvarh` `kvar·h` |
| `C` | C | charge | 1 |  |
| `A.h` | Ah | charge | 3600 | `Ah` `A·h` |
| `mA.h` | mAh | charge | 3.6 | `mAh` `mA·h` |
| `F` | F | capacitance | 1 |  |
| `mF` | mF | capacitance | 0.001 |  |
| `uF` | µF | capacitance | 0.000001 | `µF` `μF` |
| `nF` | nF | capacitance | 0.000000001 |  |
| `pF` | pF | capacitance | 0.000000000001 |  |
| `H` | H | inductance | 1 |  |
| `mH` | mH | inductance | 0.001 |  |
| `uH` | µH | inductance | 0.000001 | `µH` `μH` |
| `Hz` | Hz | frequency | 1 |  |
| `kHz` | kHz | frequency | 1000 |  |
| `MHz` | MHz | frequency | 1000000 |  |
| `GHz` | GHz | frequency | 1000000000 |  |
| `K` | K | temperature | 1 |  |
| `Cel` | °C | temperature | 1, after adding 273.15 | `°C` `℃` |
| `[degF]` | °F | temperature | 5 / 9, after adding 459.67 | `°F` `℉` |
| `lm` | lm | luminous flux | 1 |  |
| `klm` | klm | luminous flux | 1000 |  |
| `lx` | lx | illuminance | 1 |  |
| `cd` | cd | luminous intensity | 1 |  |
| `cd/m2` | cd/m² | luminance | 1 | `cd/m²` |
| `lm/W` | lm/W | luminous efficacy | 1 |  |
| `W/m2` | W/m² | power per area | 1 | `W/m²` |
| `W/m` | W/m | power per length | 1 |  |
| `kg/m` | kg/m | mass per length | 1 |  |
| `kg/km` | kg/km | mass per length | 0.001 |  |
| `N` | N | force | 1 |  |
| `kN` | kN | force | 1000 |  |
| `N.m` | Nm | torque | 1 | `Nm` `N·m` |
| `Pa` | Pa | pressure | 1 |  |
| `kPa` | kPa | pressure | 1000 |  |
| `mbar` | mbar | pressure | 100 |  |
| `bar` | bar | pressure | 100000 |  |
| `m/s` | m/s | speed | 1 |  |
| `km/h` | km/h | speed | 5 / 18 |  |
| `m3/s` | m³/s | flow | 1 | `m³/s` |
| `m3/h` | m³/h | flow | 1 / 3600 | `m³/h` |
| `L/s` | L/s | flow | 0.001 | `l/s` |
| `L/min` | L/min | flow | 1 / 60000 | `l/min` |
| `deg` | ° | angle | 1 | `°` |
| `'` | ′ | angle | 1 / 60 | `′` |
| `''` | ″ | angle | 1 / 3600 | `″` |
| `1` | 1 | ratio | 1 |  |
| `%` | % | ratio | 0.01 |  |
| `dB` | dB | level | 1 |  |
| `{pcs}` | pcs | count | 1 | `pcs` |
| `bit` | bit | data | 1 |  |
| `By` | B | data | 8 |  |
| `kBy` | kB | data | 8000 | `kB` |
| `MBy` | MB | data | 8000000 | `MB` |
| `GBy` | GB | data | 8000000000 | `GB` |
| `KiBy` | KiB | data | 8192 | `KiB` |
| `MiBy` | MiB | data | 8388608 | `MiB` |
| `GiBy` | GiB | data | 8589934592 | `GiB` |
| `bit/s` | bit/s | data rate | 1 |  |
| `kbit/s` | kbit/s | data rate | 1000 |  |
| `Mbit/s` | Mbit/s | data rate | 1000000 |  |
| `Gbit/s` | Gbit/s | data rate | 1000000000 |  |
| `HUF` | Ft | money HUF | 1 | `Ft` |
| `EUR` | € | money EUR | 1 | `€` |
| `USD` | $ | money USD | 1 | `$` |
<!-- units:end -->

## 6. Time

Six different things, never mixed. All are texts in one canonical form. Years 0000 to 9999 (a result outside them is
`time.range`), Gregorian calendar throughout. A wrong text has the code of its kind: `time.date`, `time.instant`, `time.local`, `time.zoned`, `time.when`; a
zone name that breaks RFC 9557's pattern is `time.zone`.

| Kind | Canonical form | Meaning |
|---|---|---|
| `date` | `2026-12-22` | a calendar day, nowhere in particular: a birthday |
| `instant` | `2026-12-22T10:46:00Z` | one moment for the whole world: when something was saved |
| `local` | `2026-12-22T10:46:00` | what a clock on the wall shows |
| `zoned` | `2026-12-22T11:46:00+01:00[Europe/Budapest]` | an appointment: wall time, place, and the offset believed at the time |
| `when` | `197X`, `1978-05~`, `1978/1981` | an uncertain date |
| a length of time | `90 min` | a quantity (§5) |

Seconds may have 1 to 9 decimals; the canonical form has no trailing zeros. Time of day runs from 00:00:00 to 23:59:59.999999999; 24:00 is refused.

- **Scale.** Instants count seconds since 1970-01-01T00:00:00Z as if every day had 86,400. Second 60 is `time.leap-second`. *Why:*
  no ordinary clock can show it, and the CGPM decided in October 2026 that there will be none from 20 May 2027.
- `time.instant(text)`: reads `Z` or `±hh:mm`, writes `Z`. The offset is dropped on purpose; whoever needs it wants `zoned`.
- `time.date(text)`, `time.addDays(date, n)`, `time.daysBetween(a, b)` (b − a), `time.weekday` (1 Monday … 7 Sunday).
- `time.secondsBetween(a, b)` (b − a), `time.addSeconds(instant, number)`, `time.compareInstants`: exact, to the nanosecond; adding something finer
  is `time.instant`.
- `time.local(text)`: seconds may be missing (`T10:46`); here only. `time.zoned(text)` checks the form only (so a wrong offset or `[europe/budapest]` is a valid, different value); `time.instantOf(zoned)` uses the recorded offset.
- `time.resolve(host, local, zone, choice)` → `zoned`. When the clocks go forward an hour is missing (`time.gap`), when they go back one happens twice
  (`time.overlap`). With the choice `only` (the default) both are errors. `earlier` / `later` pick the earlier or later of the two; in a gap, the time is
  moved back or on by the gap's length. *Method:* take the zone's offsets one day before and one day after the wall time; keep those that
  the zone really has at (wall time − offset). One: done. Two: overlap. None: a gap, with the candidates wall − after and wall − before.
- `time.zonedAt(host, instant, zone)`. `time.stillRight(host, zoned)`: does the zone still have the recorded offset? If a law changed
  it, the wall time is what the person meant; ask, do not shift silently.
- A zone that was not whole minutes from UTC (Budapest before 1890) is `time.offset`, since the text form has no seconds there.
- `time.bounds(when)` → earliest day, latest day, approximate, uncertain. Forms: `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, `YYYX`, `YYXX`, `YYYY-XX`, `YYYY-MM-XX`,
  `YYYY-XX-XX`, but no seasons; at the end `~` about, `?` doubtful, `%` both; `A/B` a range, `..` an open end (its day is nothing); `../..` is `time.when`. The days are those the text covers as written;
  "about 1978" does not say how far off it may be, so the flag is returned and nothing is invented. A range that ends before it starts is `time.when`.
- **A wrong clock.** `time.now(host)` returns what the clock says. `time.doubts(instant, { notBefore, last, maxAhead })` says why not to believe it:
  `before-build` (earlier than `notBefore`, the program's own date), `before-last` (earlier than something already saved), `far-ahead` (more than
  `maxAhead` seconds, by default 400 days, after `last`). **No layer may rely on the clock for identity or for deciding which version is newer.**

## 7. The byte form

`value.encode(value)` → bytes: RFC 8949 with its core deterministic encoding (§4.2.1), and only these items:

| Value | CBOR |
|---|---|
| nothing, false, true | f6, f4, f5 |
| whole number from −2^64 to 2^64 − 1 | major type 0 or 1 |
| other whole number not ending in 0 | tag 2 or 3 (bignum, no leading zero bytes) |
| any other number | tag 4: [e, c] in lowest form (§4), c as in the two rows above |
| bytes, text | major type 2, 3 |
| list, map | major type 4, 5. Keys are text, in the byte order of their encoded form (so shorter first), none twice |
| `instant`, `date` | tag 0, tag 1004, around the canonical text |
| `id` | tag 27: ["hex/id", 12 bytes] |
| `fingerprint` | tag 27: ["hex/fingerprint", 32 bytes] for `sha-256`; every other method: ["hex/fingerprint", its name, the bytes] |
| every other kind | tag 27: ["hex/" and the kind, the canonical text] |

Every length and number in its shortest form; no indefinite lengths. Lists and maps at most 64 deep (`value.depth`).

**IDs and fingerprints are bytes here**, and text only where people and the text form (§8) see them. The 12 bytes of an ID are its first 19 characters as 95 bits, highest first (§9), and a last bit 0;
the check character is worked out again on reading. The bytes of a fingerprint are its hex digits. Both lead back to exactly the same text.

```
000G-40R4-0M30-E209-1853                                 23 bytes
d8 1b                                      tag 27
   82                                      a list of 2
      66 68 65 78 2f 69 64                 text, 6 bytes: hex/id
      4c 00 01 02 03 04 05 06 07 08 09 0a 0a   12 bytes

sha-256:ba7816bf 8f01cfea 414140de 5dae2223 b00361a3 96177a9c b410ff61 f20015ad   (of "abc")   53 bytes
d8 1b                                      tag 27
   82                                      a list of 2
      6f 68 65 78 2f 66 69 6e 67 65 72 70 72 69 6e 74   text, 15 bytes: hex/fingerprint
      58 20 ba 78 16 bf 8f 01 cf ea 41 41 40 de 5d ae 22 23 b0 03 61 a3 96 17 7a 9c b4 10 ff 61 f2 00 15 ad   32 bytes

sha-256-128:0123456789abcdef0123456789abcdef             48 bytes, with the method's name
d8 1b 83 6f (hex/fingerprint) 6b 73 68 61 2d 32 35 36 2d 31 32 38   50 01 23 45 67 89 ab cd ef 01 23 45 67 89 ab cd ef
```

*Refused:* the text in place of the bytes, the form until 2026-12-23 (`d8 1b 82 66 … 78 18 30 30 …`, 36 and 93 bytes), whatever the text says, an ID whose last bit is 1, and
`sha-256` with its name: `value.not-canonical`. An ID that is not 12 bytes: `id.length`; 95 zero bits: `id.nil`. A wrong number of bytes for the method, or a name §10 refuses:
`fingerprint.text`. Anything else in these places, or three parts in another kind: `value.unsupported`.

*Why:* values will hold many references. The cost: two kinds have a second written form, a hex dump no longer shows the ID as people know it, and the check character does not guard the stored
bytes. It is there against typing errors; damage in storage is what fingerprints are for. *Alternative:* a CBOR tag of our own would save 7 bytes more in an ID, but needs a registration.

`value.decode(bytes)` accepts exactly what `encode` writes. Readable but written differently, including a typed text that is not in canonical form: `value.not-canonical`.
A typed text that is wrong: its own code. A number beyond §4's limits: `number.range` or `number.too-long`. Floats, other tags and simple values, a key that is not text, a tag 27 without `hex/`, a reserved
length (28–30) and a break without a start: `value.unsupported`. Keys out of order or twice, and indefinite lengths, are `value.not-canonical`. Bytes missing: `value.cut-short`;
left over: `value.trailing`. Additional information 31 is an indefinite length only in major types 2 to 5; on a whole number or a tag (`1f`, `3f`, `df`) it is `value.unsupported`. A length that promises more than there is must be refused before memory is set aside for it.
If an input has several faults, any one of their codes is right, but `value.depth` goes before anything that follows it.

### 7.1 What stays the same for ever

1. **What version 1 writes for a value never changes.** Later versions add; they never write differently anything version 1 could write.
2. **What version 1 accepts keeps its answer:** the same bytes, the same text form, the same fingerprint. Only what it refuses may be accepted later.

Version 1 carries names it does not know. So a later version that learns such a name must leave the texts already stored under it alone:

- *A new kind* is known by name and has functions of its own, which its programs call before they store. `typed`, `value.decode` and `plain.read` go on
  passing any text of that kind unchanged, right or wrong. The eight kinds of version 1 are the only ones whose text is ever checked or rewritten there.
- *A new unit* has a code of visible ASCII that is no code or other name yet. Its "also read" names must hold a character outside ASCII (`kWh/m²`): a plain one (`kWh/m2`) may have been
  stored as a unit of its own.
- *A new hash method* may be computed, but `fingerprint.read` goes on accepting any length for it from 32 digits up, and its name is always written. Only `sha-256` goes without. The list in §10 is closed.

*Why so,* and not the other two ways: refusing unknown names today would make an older HEX unable to open a newer document; rewriting them on reading
would change fingerprints that nobody touched. The price is small: a kind added later is not checked on reading, only where it is made. `test/later.test.mjs` builds a version
2 by these rules and one against each of them.

If a mistake in the byte form itself ever forces another set of rules, its bytes begin with CBOR's tag 55799 (`d9 d9 f7`). Version 1 never writes that and refuses it
(`value.unsupported`), so the two can never be confused, nor can their fingerprints be equal. A fingerprint names only the hash; a value's bytes say which rules they follow.

### 7.2 Kinds

A **kind** is `[a-z][a-z0-9-]*` (`typed.kind`). Known: `date instant local zoned when quantity id fingerprint`. **An unknown kind is carried unchanged**: a
newer HEX may have written it, and an older one must not lose it. `bytes` may not be a kind name (§8).

*Alternatives:* **Canonical JSON (RFC 8785)** is readable, but its numbers are binary floats, which §4 rules out, and it has no bytes or
dates. **A format of our own** would need a new decoder in every language. **Protocol Buffers** and the like promise no single byte form.
CBOR has decoders everywhere, and a machine-code layer 0 can read it with little code. The cost is that people cannot read it; hence §8.

## 8. The text form

For people, for editing, and for taking over existing JSON files. `plain.write(value)` gives JSON; `plain.read(text)` gives the same value back.

- A number is the longest run of `0-9 + - . e E` that starts with a digit or `-`. It is read by `number.read`, with its errors (`01` is `number.text`),
  exactly, never through a float. A key that occurs twice is `plain.duplicate`. A byte order mark at the start is ignored.
- Typed texts are maps with one key: `{"$date":"2026-12-22"}`, `{"$quantity":"2.5 mm2"}`. Bytes: `{"$bytes":"00ff"}`. Here reading is lenient
  (`"2.50 mm²"` works) and gives the canonical text.
- An ordinary key that begins with `$` is written with one more `$`. A single `$` anywhere else (more than one key, or something other than a text
  inside) is `plain.dollar`; a name that cannot be a kind (`$`, `$Date`) is `typed.kind`. A typed text does not count as a level of nesting.
- `plain.read` and `plain.write` nest at most 64 deep, like §7; the 65th opening bracket is `value.depth`, whatever follows it. Other invalid JSON is `plain.text`. Written keys are in the order of §7. One line without spaces, or with an indent of 1 to 8 spaces.
- Written texts escape only what they must, as RFC 8785 §3.2.2.2 does: `\b \t \n \f \r \" \\`, other characters below U+0020 as `\u00xx` in small letters.
  Everything else stands as it is.

**Files HEX did not write:** `plain.readForeign(text)`. There every key is an ordinary key, so `{"$schema": …}` and `{"$ref": …}` are maps, written back as `$$schema` and `$$ref`, and count as a level
of nesting. `plain.read` would refuse the first and silently take the second for a typed text. Everything else is as in `plain.read`.

So a JSON file has a fingerprint that does not depend on spaces, key order or `1.0` against `1`, **except** one with a number beyond §4, more than 64 levels, half a surrogate pair or
a key twice; that is refused.

## 9. ID: which thing it is

`K7QM-4TZ9-P2RX-8HVN-3WBF` in form: 20 characters of `0123456789ABCDEFGHJKMNPQRSTVWXYZ` in five groups; a character is worth its place in that row.

- `id.make(host)`: 12 random bytes; the first 95 bits, highest first, give 19 characters of 5 bits; the 20th is the check. If the bytes are
  not exactly 12, all the same, or give 19 zeros: `host.random`, and no ID.
- **Check character.** c = 0; for each of the 19 values d: c = twice(c) xor d; at the end, check = twice(c). twice(c) = c shifted left by one, xor 37 if
  c was 16 or more. It catches **every** single wrong character and **every** swap of two characters, and 31 of 32 other mistakes.
- `id.read(text)`: a–z count as capitals (no other letter does); space, tab, line end (CR, LF), U+00A0, U+202F and hyphens (U+002D, U+2010, U+2011, but no dash) are skipped anywhere; `I` and `L` read as 1, `O` as 0. Errors in this order: `id.character`, `id.length`, `id.nil`
  (all zeros), `id.check`.
- `id.derive(source, name)`: the same 95-bit rule on the SHA-256 of the byte form of `["hex/derived-id", source, name]`, both texts in NFC (§3.2). For moving old records over: each device
  gets the same new ID for the same old one. Neither text may be empty (`argument`). *Why NFC:* a file name with `é` comes as
  one character from Windows and often as two from a Mac, and nobody can see the difference. Capitals and spaces do count. 95 zero bits would be `id.nil`; no such name can be found by trying.

*Clashes:* with a thousand million IDs, the chance that any two are equal is about 1 in 80 thousand million. It rests entirely on good random bytes;
a machine without them must not make IDs (note for layer 0).
*Alternatives:* **UUID version 7** (RFC 9562) is the usual choice, but it has 36 characters, no protection against typing errors, reveals when a thing was made,
and leans on the clock. **A counter per device** is shorter, but needs device numbers that are handed out and never repeated, which fails when a disk
is copied. **A date in the ID** is content and may turn out wrong. **Two check characters** would catch more, but a wrong ID that slips through is
almost certainly one that does not exist.

## 10. Fingerprint: what is in it

`sha-256:` and 64 hex digits. The ID stays when the content changes; the fingerprint changes with it. Neither replaces the other.

- `fingerprint.ofBytes(bytes)`: of a file, exactly as it is; the hex is what `sha256sum` prints. `fingerprint.ofValue(value)`: of the byte form (§7).
- `fingerprint.read(text)`: a method `[a-z][a-z0-9-]*`, a colon and hex digits, an even number. Capital digits are read and small ones written; in the byte form only small ones are
  right. At least 32 digits: under 128 bits two contents can be made to agree. Anything else is `fingerprint.text`.
- **Known names have one length** (in digits) **and one spelling**, also those that cannot be computed yet: `sha-256` 64, `sha-256-128` 32, `sha-224` 56, `sha-384` 96, `sha-512` 128, `sha3-224` 56, `sha3-256` 64,
  `sha3-384` 96, `sha3-512` 128, `blake2s-256` 64, `blake2b-256` 64, `blake2b-512` 128, `k12-256` 64, `k12-512` 128, `sha-1` 40, `md5` 32, `md2` 32; `sha-256-120`, `-96`, `-64` and `-32` are too short. A name that
  becomes one of these when all hyphens are taken out of both, or that says `sha2` for `sha` (`sha256`, `sha1`, `sha2-256`), is refused: it would be a second fingerprint for one content. Any other name
  (`blake3`) is carried.
- `fingerprint.matches(bytes, text)`: true or false. An unknown method is `fingerprint.unknown-algorithm`, never "false": not being able to check is
  not the same as damaged.

The known names are those of IANA's registries "Named Information Hash Algorithm" and "Hash Function Textual Names" (as of 2026-08). Replacing the method one day means a new name beside the old ones. *Why SHA-256:* unbroken, in every
system and in hardware. BLAKE3 is faster but has no such standing. A fingerprint shows damage and difference; it does not prove who made something (layer 5).

## 11. What layer 1 needs from below

| Function | Gives | Must |
|---|---|---|
| `randomBytes(n)` | n unpredictable bytes from a secure source | yes |
| `now()` | whole milliseconds since 1970-01-01T00:00:00Z, no leap seconds; may be wrong | yes |
| `zoneOffset(zone, seconds)` | seconds ahead of UTC at that moment; `time.zone` for an unknown name, also for wrong capitals | yes |
| `sha256(bytes)` | 32 bytes; only for speed | no |

And from the language: whole numbers. 113 bits hold any c, but computing needs more: a product has up to 68 digits (226 bits), and adding, comparing or dividing numbers far apart, done
plainly, lines up as many as 800 places; a layer without whole numbers of any size has to compare exponents first. NFC and NFD come from the layer's own table (§3.2), not from the
host. Only `text.same`, `text.normalise`, the orders, unit names and `id.derive` use them; the byte form and fingerprints do not. No files, network, screen or threads.

## 12. The vectors

`vectors.json`: `{ "format": "hex-matter-vectors", "version": 1, "zones": …, "groups": [{ "call", "cases" }] }`. Each case has `in` (a list) and
either `out` or `error` (a code). Numbers, quantities and times are texts; bytes are hex. In calls named `value.…`, `plain.…` and `fingerprint.ofValue`, a value is given in its text form (§8).
`"repeat": [text, n]` in place of an input means that text n times. `zones` holds small made-up rule tables in place of the host's: the offset before the first change, then
[seconds since 1970, new offset] pairs. `id.make` gets its random bytes as hex, `number.fromDouble` the 8 bytes of a binary64 (highest first) as hex. `time.doubts` and `time.bounds` give a list: the reasons;
or [earliest, latest, approximate, uncertain].

What goes into each call, in this order (`?` = may be left out), and what comes out. A *value* is one text holding its text form.

| Call | In | Out |
|---|---|---|
| `bytes.fromHex` | hex | hex |
| `bytes.compare` | hex hex | −1, 0, 1 |
| `text.encode` | text | hex |
| `text.decode` | hex | text |
| `text.normalise` | text | text |
| `text.same` | text text | true or false |
| `text.orders` | nothing | the names, one per line |
| `text.sortKey` | text order? | hex |
| `text.compare` | text text order? | −1, 0, 1 |
| `text.sort` | lines order? | the list, sorted |
| `number.read` | number | number |
| `number.add` | number number | number |
| `number.subtract` | number number | number |
| `number.multiply` | number number | number |
| `number.divide` | number number step? mode? | number |
| `number.round` | number step mode | number |
| `number.compare` | number number | −1, 0, 1 |
| `number.fromDouble` | hex | number |
| `unit.read` | quantity | quantity |
| `unit.convert` | quantity unit step? mode? | quantity |
| `unit.compare` | quantity quantity | −1, 0, 1 |
| `unit.add` | quantity quantity | quantity |
| `unit.multiply` | quantity number | quantity |
| `unit.list` | nothing | lines (not in the vectors) |
| `time.now` | nothing | instant (not in the vectors) |
| `time.date` | date | date |
| `time.addDays` | date days | date |
| `time.daysBetween` | date date | whole number |
| `time.weekday` | date | whole number |
| `time.instant` | instant | instant |
| `time.secondsBetween` | instant instant | number |
| `time.addSeconds` | instant number | instant |
| `time.compareInstants` | instant instant | −1, 0, 1 |
| `time.local` | local | local |
| `time.zoned` | zoned | zoned |
| `time.instantOf` | zoned | instant |
| `time.resolve` | local zone choice? | zoned |
| `time.zonedAt` | instant zone | zoned |
| `time.stillRight` | zoned | true or false |
| `time.bounds` | when | list |
| `time.doubts` | instant facts? | list |
| `id.make` | randomhex? | ID |
| `id.read` | id | ID |
| `id.derive` | source name | ID |
| `value.encode` | value | hex |
| `value.decode` | hex | value |
| `plain.readForeign` | text | value |
| `plain.read` | value | value |
| `fingerprint.ofBytes` | hex | fingerprint |
| `fingerprint.ofValue` | value | fingerprint |
| `fingerprint.read` | fingerprint | the same text |
| `fingerprint.matches` | hex fingerprint | true or false |
