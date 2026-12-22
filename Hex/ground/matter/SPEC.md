# Matter: layer 1 of the HEX foundation

Version 1, 2026-12-22. This text is enough to write the layer again in another language. The proof is `vectors.json`: an
implementation is correct when it gives every answer in that file. If this text and the vectors disagree, that is a fault to be fixed,
not a choice.

**The one idea.** Everything the layers above handle is a *value*: nothing, yes/no, a number, a text, bytes, a list, a map, or a
*typed text* (a date, a quantity, an ID …). Every value has exactly one byte form, so it has exactly one fingerprint.

## 1. Standards relied on

Read on 2026-12-22 in their current text, except those marked *, which are sold and were checked only for edition and status.

| Standard | Used for |
|---|---|
| RFC 3629 (STD 63) | UTF-8 |
| Unicode 18.0, UAX #15 revision 58 | NFC and NFD, for comparing only |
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
given back bit for bit, and layer 0 would need Unicode tables just to compute a fingerprint. NFC is safe for comparing, because Unicode
guarantees the result will never change for characters that already exist.

### 3.3 Hungarian order, `hu-1`

`text.sortKey(text)` → bytes; comparing keys byte by byte gives the order. `text.compare` and `text.sort` do that. Keys may be
stored; if the rule ever changes, it gets a new name.

Take the NFD form. A *sign* is a character with the combining marks (U+0300–U+036F) after it. Then form *letters*, longest first, ignoring
case, using only signs without marks for letters of more than one sign:
`a b c cs d dz dzs e f g gy h i j k l ly m n ny o ö p q r s sz t ty u ü v w x y z zs`. A doubled long letter counts as two (`ssz` = sz sz,
`ddzs` = dzs dzs). `o` or `u` with ¨ or ˝ is the letter ö or ü.

Key = level 1, 00, level 2, 00, level 3, 00, the original text in UTF-8. Bytes of each level, in hex:

| Level | Each letter or sign gives |
|---|---|
| 1, letters | its place in the list above, a = 40 … zs = 64 |
| 1, other | a digit: its ASCII code. One of ``␠_-,;:!?.'"()[]{}@*/\&#%`^+<=>\|~$`` (␠ is the space): 02 … 22 in that order. Another character below U+0080: 01. Anything else: its UTF-8 bytes |
| 2, accents | every letter or sign: 02 (03 for ő and ű), then one byte per remaining mark: acute 10, grave 11, breve 12, circumflex 13, caron 14, ring 15, diaeresis 16, double acute 17, tilde 18, others 20 + (code − 0300) |
| 3, capitals | a capital A–Z (with or without marks) 03; every other sign 02, also `Ł`, digits and punctuation. For a letter of several signs: all small 02, mixed 03, all capital 04. In a doubled letter the first half gives 05, or 06 if the word's sign there is a capital |

*Why:* AkH 12 rule 14, whose own examples are in the vectors: `a` and `á` count as equal unless nothing else differs, small before
capital, `cs` after every `c`. *One difference:* a space or hyphen counts and comes first ("kis virág" before "kisebb"). Rule 14 d)
ignores word boundaries, rule 14 e) allows other customs for lists; Windows, Android and the existing programs all do it this way.
*Limits:* in compounds such as "házszám" (ház + szám) the `zs` is really z + sz, which cannot be told without a dictionary; no program does. Letters
that Unicode does not take apart (ł, đ, ß) come after `zs`.

*Alternative:* the system's own sorting (`Intl.Collator`). Rejected as the base: its rules change with the version, so a stored
index would silently become wrong, and layer 0 has none.

## 4. Numbers

One kind of number: **an exact decimal**, c × 10^e with whole c and e. It is always kept in lowest form: c does not end in 0, and zero is 0 × 10^0. So
`1.50`, `1.5` and `15e-1` are the same number, and `2.0` is the whole number 2. A trailing zero does not say how precise a
measurement was; that must be written down separately.

**Limits:** c has at most 34 digits (`number.too-long`); e ≥ −400, and e + digits ≤ 400 (`number.range`). *Why 34:* it is what decimal128
holds, so databases and C libraries can take every number over. It is also enough: the world's yearly output in fillér has about 19 digits.

- `number.read(text)`; pattern `-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?`, at most 1000 characters (`number.too-long`). `1,5`, `+1`, `.5`,
  `1.`, `007` and `1 000` are `number.text`: a comma means a thousand to some and a tenth to others, so the screen has to settle that.
- **Written form.** With digits D (n of them) and exponent e: if e ≥ 0 and n + e ≤ 34, D and e zeros. If e < 0 and −e < n, a point
  inside D. If e < 0 and −e ≤ 34, `0.`, zeros, D. Otherwise `d.ddde±x`, without `+`, and without a point if n = 1. Minus in front.
- `add`, `subtract`, `multiply`: exact, or an error. `compare`: −1, 0, 1.
- `number.divide(a, b)`: exact, or `number.inexact` if the result never ends (1/3). `number.divide(a, b, step, mode)`: the multiple of `step`
  nearest to the true quotient, rounded once. By zero: `number.zero-division`.
- `number.round(x, step, mode)`: to a multiple of `step`: `0.01` for cents, `5` for Hungarian cash, `0.25` for quarter hours. A step of zero
  or less is `number.step`. **There is no default mode**, because the choice is worth money: `half-away` (2.5→3, −2.5→−3, usual in trade), `half-even` (2.5→2),
  `down` (towards zero), `up` (away from it), `floor`, `ceiling`. Another name is `number.mode`.
- **Binary fractions** (what most programs call a number) are refused (`number.float`), since 0.1 + 0.2 is not 0.3 there.
  `number.fromDouble` takes one over on purpose, as the shortest decimal that gives the same double back (infinity and "not a number" are `number.range`); `toDouble` goes the other way and may lose digits.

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
rows may be added; `unit.list` gives the table. A quantity whose unit this table does not know is still carried in a value (§7, §8), stored and fingerprinted, just not calculated with, provided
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
- `time.local(text)`: seconds may be missing (`T10:46`); here only. `time.zoned(text)` checks the form only; `time.instantOf(zoned)` uses the recorded offset.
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
| every other kind | tag 27: ["hex/" and the kind, the canonical text] |

Every length and number in its shortest form; no indefinite lengths. Lists and maps at most 64 deep (`value.depth`).

`value.decode(bytes)` accepts exactly what `encode` writes. Readable but written differently, including a typed text that is not in canonical form: `value.not-canonical`.
A typed text that is wrong: its own code. A number beyond §4's limits: `number.range` or `number.too-long`. Floats, other tags and simple values, a key that is not text, a tag 27 without `hex/`, a reserved
length (28–30) and a break without a start: `value.unsupported`. Keys out of order or twice, and indefinite lengths, are `value.not-canonical`. Bytes missing: `value.cut-short`;
left over: `value.trailing`. A length that promises more than there is must be refused before memory is set aside for it.
If an input has several faults, any one of their codes is right, but `value.depth` goes before anything that follows it.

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

So any ordinary JSON file has a fingerprint that does not depend on spaces, key order or `1.0` against `1`.

## 9. ID: which thing it is

`K7QM-4TZ9-P2RX-8HVN-3WBD` in form: 20 characters of `0123456789ABCDEFGHJKMNPQRSTVWXYZ` in five groups; a character is worth its place in that row.

- `id.make(host)`: 12 random bytes; the first 95 bits, highest first, give 19 characters of 5 bits; the 20th is the check. If the bytes are
  missing, all the same, or give 19 zeros: `host.random`, and no ID.
- **Check character.** c = 0; for each of the 19 values d: c = twice(c) xor d; at the end, check = twice(c). twice(c) = c shifted left by one, xor 37 if
  c was 16 or more. It catches **every** single wrong character and **every** swap of two characters, and 31 of 32 other mistakes.
- `id.read(text)`: a–z count as capitals (no other letter does); space, tab, line end (CR, LF), U+00A0, U+202F and hyphens are skipped anywhere; `I` and `L` read as 1, `O` as 0. Errors in this order: `id.character`, `id.length`, `id.nil`
  (all zeros), `id.check`.
- `id.derive(source, name)`: the same 95-bit rule on the SHA-256 of the byte form of `["hex/derived-id", source, name]`. For moving old records over: each device
  gets the same new ID for the same old one. Neither text may be empty (`argument`).

*Clashes:* with a thousand million IDs, the chance that any two are equal is about 1 in 80 thousand million. It rests entirely on good random bytes;
a machine without them must not make IDs (note for layer 0).
*Alternatives:* **UUID version 7** (RFC 9562) is the usual choice, but it has 36 characters, no protection against typing errors, reveals when a thing was made,
and leans on the clock. **A counter per device** is shorter, but needs device numbers that are handed out and never repeated, which fails when a disk
is copied. **A date in the ID** is content and may turn out wrong. **Two check characters** would catch more, but a wrong ID that slips through is
almost certainly one that does not exist.

## 10. Fingerprint: what is in it

`sha-256:` and 64 hex digits. The ID stays when the content changes; the fingerprint changes with it. Neither replaces the other.

- `fingerprint.ofBytes(bytes)`: of a file, exactly as it is; the hex is what `sha256sum` prints. `fingerprint.ofValue(value)`: of the byte form (§7).
- `fingerprint.read(text)`: `[a-z][a-z0-9-]*:` and at least 32 hex digits, an even number, small letters; 64 for `sha-256`. Otherwise `fingerprint.text`.
- `fingerprint.matches(bytes, text)`: true or false. An unknown method is `fingerprint.unknown-algorithm`, never "false": not being able to check is
  not the same as damaged.

The method's name comes from IANA's registry, so replacing it one day means a new name beside the old ones. *Why SHA-256:* unbroken, in every
system and in hardware. BLAKE3 is faster but has no such standing. A fingerprint shows damage and difference; it does not prove who made something (layer 5).

## 11. What layer 1 needs from below

| Function | Gives | Must |
|---|---|---|
| `randomBytes(n)` | n unpredictable bytes from a secure source | yes |
| `now()` | whole milliseconds since 1970-01-01T00:00:00Z, no leap seconds; may be wrong | yes |
| `zoneOffset(zone, seconds)` | seconds ahead of UTC at that moment; `time.zone` for an unknown name, also for wrong capitals | yes |
| `sha256(bytes)` | 32 bytes; only for speed | no |

And from the language: whole numbers of 120 bits or more, and NFC/NFD. Only §3.2, §3.3 and the reading of unit names use NFC/NFD; the byte
form, IDs and fingerprints do not. No files, network, screen or threads.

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
| `text.sortKey` | text | hex |
| `text.compare` | text text | −1, 0, 1 |
| `text.sort` | lines | the list, sorted |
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
| `plain.read` | value | value |
| `fingerprint.ofBytes` | hex | fingerprint |
| `fingerprint.ofValue` | value | fingerprint |
| `fingerprint.read` | fingerprint | the same text |
| `fingerprint.matches` | hex fingerprint | true or false |
