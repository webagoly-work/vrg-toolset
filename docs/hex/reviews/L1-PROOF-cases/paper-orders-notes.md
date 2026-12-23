# Paper test of the six orders: notes

2026-12-22. An independent reader wrote `paper-orders.mjs` from `Hex/ground/matter/SPEC.md` lines 1 to 176 only
(§1, §2, §3 up to the end of §3.4). Nothing else under `Hex/ground/` was opened, no test or CLI was run, no report,
git history or web page was read.

**What was looked at besides reading the text.** One helper script in the session's scratchpad read the same 176 lines
of `SPEC.md` and printed the code points of the sign lists on lines 75, 137, 151 and 167, because a rendered page does
not show whether a quote is U+2019 or U+0027. That is the spec itself, not a hint from the code.

**Seen by accident.** After the three files were finished, a `git status` listed the *names* of four other files in
this folder (`30-orders-real.mjs`, `30-windows.ps1`, `31-windows-letters.mjs`, `lib-windows.mjs`). None was opened,
and nothing in the code or in these notes was changed afterwards because of them.

**How to read this file.**

- "ran" = the value comes from running `paper-orders-selfcheck.mjs` (output at the end).
- "by hand" = the value of the *other* reading, worked out on paper, since only one reading is implemented.
- Levels are written `level 1 | level 2 | level 3 (| level 4)`, bytes in hex.

There are **23 GUESS entries** (each is marked `// GUESS n` in the code) and **11 other entries** (P1 to P11).

## A. The guesses

### GUESS 1: a combining mark with nothing before it

- §3.3: "A *sign* is a character with the combining marks (U+0300–U+036F) after it."
- Missing: what a mark is when the text starts with one. It has no character to belong to.
- Readings: (a) the mark is itself the character of a sign, and further marks belong to it; (b) the mark is dropped;
  (c) the mark belongs to an empty character that gives nothing at level 1.
- Taken: (a).
- Example `U+0301 a`: (a) `cc 81 40 | 02 02 | 02 02` (ran); (b) `40 | 02 | 02` (by hand).

### GUESS 2: what "capital", "ignoring case" and "digit" cover

- §3.3: "longest first, ignoring case"; "a capital A–Z (with or without marks) 03"; "a digit: its ASCII code".
  §3.4: "a capital 04" (macOS), "small and capital, written s and c" (Linux), "a run of digits" (Number).
- Unclear: A–Z is written once, for level 3 of `hu-1`. Whether "ignoring case" and the capitals of the other orders
  use the same 26 letters or Unicode's case rules is not said. "Digit" is tied to ASCII only by "its ASCII code".
- Readings: (a) A–Z and 0–9 everywhere; (b) Unicode case folding and the Unicode digit class.
- Taken: (a).
- Examples: `ſz` (U+017F, z) in `hu-1`: (a) `c5 bf 63 | 02 02 | 02 02` (ran), (b) the letter sz `5a | 02 | 02` (by hand).
  `Д` (U+0414) in `hu-macos-1`: (a) level 3 `02` (ran), (b) `04` (by hand).

### GUESS 3: which code point each mark name means

- §3.3: "acute 10, grave 11, breve 12, circumflex 13, caron 14, ring 15, diaeresis 16, double acute 17, tilde 18";
  "`o` or `u` with ¨ or ˝"; §3.4 adds "dot", "macron", "cedilla", "ogonek", "stroke", "slash".
- Missing: the code points. Only U+0335 and U+0338 are given as numbers. The text prints ¨ and ˝ as the spacing
  characters U+00A8 and U+02DD, which never occur after NFD.
- Taken: grave 0300, acute 0301, circumflex 0302, tilde 0303, macron 0304, breve 0306, dot 0307 (above),
  diaeresis 0308, ring 030A (above), double acute 030B, caron 030C, cedilla 0327, ogonek 0328, stroke 0335, slash 0338.
- Other readings that are honest: dot = U+0323 (below) as well, ring = U+0325 as well, stroke = U+0336, slash = U+0337.
- Example `ạ` (a, U+0323) in `hu-windows-1`, level 2: taken `53` (02 + 2E + 23), with dot below as "dot" `10`
  (both by hand).

### GUESS 4: "longest first"

- §3.3: "Then form *letters*, longest first, ignoring case".
- Unclear: longest at each place going from left to right, or the longest letters of the whole text first.
- Taken: left to right, the longest letter that fits at the place; a doubled long letter fits with its whole length.
- Examples: `dzzs`: taken dz + zs `45 64` (ran); whole-text reading d + zs zs `44 64 64` (by hand).
  `cssz`: taken cs + sz `43 5a`; whole-text reading c + sz sz `42 5a 5a` (both by hand).

### GUESS 5: when `o` or `u` becomes ö or ü

- §3.3: "`o` or `u` with ¨ or ˝ is the letter ö or ü." and level 2 "then one byte per remaining mark".
- Unclear: must the ¨ or ˝ be the first mark, the only mark, or any of the marks; and which wins when both are there.
  NFD reorders marks (a dot below moves in front of a diaeresis), so "first" is not what the person typed.
- Readings: (a) any of the marks; the first ¨ or ˝ found decides and is used up, the rest remain;
  (b) only when it is the first mark; (c) with both, the double acute always wins.
- Taken: (a).
- Examples in `hu-1`: `o U+0301 U+0308`: (a) `55 | 02 10 | 02` (ran), (b) `54 | 02 10 16 | 02` (by hand).
  `o U+0323 U+0308` (ọ̈): (a) `55 | 02 43 | 02` (ran), (b) `54 | 02 43 16 | 02` (by hand).
  `o U+0308 U+030B`: (a) `55 | 02 17 | 02` (ran), (c) `55 | 03 16 | 02` (by hand).

### GUESS 6: level 3 of the second half of a doubled letter (`hu-1`, `hu-akh-1`)

- §3.3: "For a letter of several signs: all small 02, mixed 03, all capital 04. In a doubled letter the first half
  gives 05, or 06 if the word's sign there is a capital".
- Missing: what the second half gives, and from which signs.
- Readings: (a) from its own signs (the last two of `ssz`); (b) from all the signs of the run; (c) always 02.
- Taken: (a).
- Example `Ssz`: (a) `5a 5a | 02 02 | 06 02` (ran); (b) `… | 06 03` (by hand).
  `sSZ`: (a) `… | 05 04` (ran); (c) `… | 05 02` (by hand).

### GUESS 7: a text that has no UTF-8 form, and a missing name

- §3.1: "Half of a surrogate pair is `text.surrogate`" (said of `text.encode`). §3.3 says nothing for `text.sortKey`.
- Taken: `sortKey` and `levels` refuse with `text.surrogate` before doing anything; a non-text is `argument`;
  no order name is `hu-1`, an unknown one is `text.order`.
- Other reading: work on the halves as characters and fail (or not) only at "the original text in UTF-8".
- Example `"\uD800"`. Not run.

### GUESS 8: where the stroke goes among the marks

- §3.4: "*Strokes:* `ł`, `đ`, `ø` and their capitals are l, d and o with a mark (stroke U+0335, for ø U+0338)."
- Missing: the place of that mark when the sign has others, and whether this is done before or after NFD.
- Taken: after NFD, the stroke is the first mark of the sign. A typed `l` + U+0335 then gives the same levels as `ł`.
- Example `ǿ` (U+01FF) in `hu-macos-1`: taken `54 | 02 1b 10 | 02` (ran); stroke last `54 | 02 10 1b | 02` (by hand).
  `hu-windows-1` adds the marks up, so it is not touched.

### GUESS 9: "Titled" and doubled letters in `hu-windows-1`, and what happens when the test fails

- §3.4: "*Titled:* a letter of several signs is one only as `cs`, `Cs` or `CS` (`dzs`, `Dzs`, `DZS`); `cS` is c and s.
  In `hu-windows-1` and `hu-macos-1`." The macOS paragraph adds "a doubled one is one only as `ccs`, `Ccs` or `CCS`",
  and calls that one of "two additions" of macOS.
- Unclear: (1) because the doubled rule is given as a macOS addition, Windows has no rule for the capitals of a
  doubled letter. (2) When `DZs` is not dzs, is `DZ` still tried at the same place?
- Readings for (1): (a) Windows as macOS: `ccs`, `Ccs`, `CCS`; (b) any first sign plus a titled long letter
  (`cCs`, `CCs` too); (c) Windows knows no doubled letter with capitals at all.
- Taken: (a), and for (2) the shorter letters are still tried.
- Examples in `hu-windows-1`, level 1: `CCs`: (a) c + cs `42 43` (ran), (b) cs cs `43 43` (by hand).
  `DZs`: taken dz + s `45 59` (ran); without the second try d + zs `44 64` (by hand).
  Note the odd result of the literal reading: `dZs` is d + zs `44 64` (ran).

### GUESS 10: a digit that carries a mark, in `hu-windows-1` and `hu-macos-1`

- §3.4: "*Number:* a run of digits without marks" and "A sign named nowhere below gives, at level 1, 01 if it is
  below U+0080".
- Missing: a digit with a mark is not a number and is named in neither table.
- Readings: (a) "named nowhere": 01; (b) its ASCII code, as in `hu-1`; (c) a number of one digit whose mark is added
  at level 2.
- Taken: (a).
- Example `1 U+0301`: Windows (a) `01 | 0e |` (ran), (b) `31 | 0e |`, (c) `3e 02 31 ff | 02 02 |` plus the mark
  somewhere (by hand). macOS (a) `01 | 02 10 | 02` (ran).

### GUESS 11: what a "place" is in `hu-windows-1`

- §3.4, Windows level 2: "for each place of level 1 one byte: 02 (1B for ő and ű) plus the marks, at most FF";
  level 3: "p is the number of places before it (a number is two)".
- Contradiction in terms: "*Place* is the letter's byte of §3.3" (shared rules), so a place is a letter. But a number
  "is two" places and "gives 02 02", so the word is also used for things that are not letters.
- Readings: (a) every element of level 1 is a place: a letter, a listed sign, an unlisted sign (one place even when
  its level 1 is several UTF-8 bytes); (b) one place per byte of level 1; (c) letters and numbers only.
- Taken: (a).
- Example `я!`: (a) `d1 8f 04 | 02 02 |` (ran); (b) `… | 02 02 02 |`; (c) `… |  |` (by hand). The p of a following
  hyphen differs the same way (2, 3 or 0).

### GUESS 12: is the mark that made ö or ü counted again? (`hu-windows-1`, `hu-macos-1`, `hu-linux-1`)

- §3.3 says "one byte per **remaining** mark". §3.4 does not repeat the word: Windows "02 (1B for ő and ű) plus the
  marks", macOS "then a byte per mark", Linux level 2 "Then a byte per mark" and level 3 "Then 02 per mark".
- Readings: (a) as in §3.3, the ¨ or ˝ is used up; (b) every mark of the sign counts.
- Taken: (a). (A hint for (a): Linux gives ö 04 and ő 05, the very bytes of diaeresis and double acute.)
- Example `ö`: Windows level 2 (a) `02` (ran), (b) `13`; macOS (a) `02` (ran), (b) `02 16`; Linux levels 2 and 3
  (a) `04 | 02` (ran), (b) `04 04 | 02 02` (by hand). This touches every Hungarian text.

### GUESS 13: marks on a sign that "gives nothing"

- §3.4, Windows level 3: "only for `'` 02, `-` 03, `–` 04, `—` 05, which give nothing at levels 1 and 2";
  Linux level 1: "The *late signs* (level 4) give nothing at levels 1 to 3". `hu-akh-1` says "without a mark" for its
  own list; these two do not.
- Readings: (a) with a mark it is still that sign and the mark gives nothing; (b) with a mark it is an ordinary sign;
  (c) the mark still gives its level 2 byte.
- Taken: (a).
- Example `- U+0301` in Windows: (a) ` |  | ff ff 03` (ran); (b) `01 | 0e |` (by hand).

### GUESS 14: does a sign that gives nothing still stand between its neighbours?

- `hu-akh-1` says it: "signs on both sides of one never join into a long letter". Windows (`'`, `-`, dashes) and
  Linux (late signs) say nothing.
- Readings: (a) it stays in the row of signs, so `s-z` is s and z, and `1-2` is two numbers; (b) it is taken out
  first, so the neighbours join.
- Taken: (a).
- Examples: `s-z` Windows (a) `59 63 | 02 02 | ff fe 03` (ran), (b) `5a | 02 | …` (by hand; its p is then
  unclear as well);
  `1-2` Windows (a) `3e 02 31 ff 3e 02 32 ff | 02 02 02 02 | ff fd 03` (ran), (b) `3e 03 31 32 ff | 02 02 | …`.

### GUESS 15: marks on `…` and on the curly quotes in `hu-macos-1`

- §3.4: "`…` as three full stops", "`‘ ’` as `'`".
- Missing: where a mark on the ellipsis goes. Taken: on the last full stop; a mark on a curly quote follows its 04/05/06.
- Example `… U+0301`: `0c 0c 0c | 02 02 02 10 | 02 02 02` (ran); on the first stop it would be `02 10 02 02`.

### GUESS 16: the signs `hu-akh-1` leaves out

- §3.4: "a space, no-break space, hyphen or U+2010, U+2011 without a mark gives nothing at any level".
- Unclear: "hyphen" (taken: U+002D); whether "without a mark" belongs to all five (taken: yes); what one of them
  *with* a mark gives (taken: what `hu-1` gives, marks included).
- Example `a, space, U+0301, b`: taken `40 02 41 | 02 02 10 02 | 02 02 02` (ran); "dropped anyway" `40 41 | 02 02 | 02 02`.
- Not in the list, so they count and sort after `zs`: en dash, em dash, U+2009, U+202F, soft hyphen U+00AD.

### GUESS 17: level 2 of a number in `hu-macos-1`

- §3.4, macOS level 2: "02 (03 for ő and ű, …), then a byte per mark". Windows says "A number gives 02 02"; macOS
  says nothing for a number at level 2, though it does at levels 1 and 3.
- Readings: (a) one 02 per number; (b) nothing; (c) one 02 per digit; (d) 02 02 as in Windows.
- Taken: (a). The order of texts is the same under all four, only the stored key differs.
- Example `12`: (a) `3e 03 31 32 | 02 | 01` (ran); (b) level 2 empty; (c) `02 02` (by hand).

### GUESS 18: "the digits" in `hu-macos-1`

- §3.4, macOS level 1: "A number: 3E, count(how many digits + 1), the digits." Windows says "the digits in ASCII".
- Taken: ASCII codes here too. Example `12`: `3e 03 31 32` (ran).

### GUESS 19: level 3 of things that are not letters in `hu-linux-1`

- §3.4, Linux level 3: "small and capital, written s and c, by the letter's signs: … Then 02 per mark".
- Missing: a digit, `$ £ €`, a sign of another script. They are not letters.
- Readings: (a) they count as small: 02, then 02 per mark; (b) nothing.
- Taken: (a). Example `$ U+0301`: (a) `02 | 02 03 | 02 02 | 01 ff` (ran); (b) level 3 empty (by hand).

### GUESS 20: the counting at level 4 of `hu-linux-1`

- §3.4: "for each late sign: count(1 + the number of elements skipped since the last one), then 02 onwards … For
  everything else count(…) and FF, except that long letters, ö, ő, ü and ű give nothing here and count as skipped".
- Unclear, four things: (1) "count(…)" is taken to be the same count(1 + skipped). (2) "the last one": the last
  element that gave anything here (taken), or the last late sign. (3) A doubled long letter: two skipped (taken, it
  "counts as two") or one. (4) A sign with its marks is one element (taken).
- Examples: `ssza`: taken `03 ff` (ran), with one skipped `02 ff` (by hand). `öa`: `02 ff` (ran).
  `öaö!`: taken `02 ff 02 24`; counting since the last late sign `02 ff 03 24` (both by hand).
- A plain word gives `01 ff` per letter at level 4, so this level is as long as twice the text.

### GUESS 21: reading the sign lists out of the Markdown

- §3.3 level 1 and the three lists of §3.4.
- Unclear to a reader of the raw file: `\|` is the table's escape for one `|`; the single `\` before `&` or `]` is a
  real backslash; `␠` (U+2420) and `⍽` (U+237D) are pictures of the space and the no-break space, not list members.
- Check: only this reading gives 33 signs for `hu-1`, which fits "02 … 22". The other three lists print no last
  value, so they cannot be checked from the text. Mine end at 2F (Windows, 46 signs), 2C (macOS, 43), 51 (Linux, 80).
- Example `~` in `hu-windows-1`: taken `1d`; with `\|` read as two signs `1e` (by hand).

### GUESS 22: level 3 of the first half of a doubled letter in `hu-linux-1`

- §3.4: "The first half of a doubled letter gives its own byte before."
- Readings: (a) the byte of its one sign (s 02, c 09); (b) the byte of the long letter, given twice; (c) the byte of
  the whole run.
- Taken: (a). Example `Ssz`: (a) `5a 5a | 06 07 | 09 03 |` (ran); (b) `03 03`; (c) `0c 03` (by hand).

### GUESS 23: "at most 60,000"

- §3.4, Windows level 3: "p is the number of places before it (a number is two), at most 60,000".
- Readings: (a) a larger p is taken as 60,000; (b) such a text is refused. Taken: (a). No small example: it needs
  60,001 places before a hyphen.

## B. Other problems

**P1. The six names.** Worked through `paper-orders.mjs` for every order (ran): all five printed rows come out exactly
as in the spec. The heading says "as each order puts them" but the table has five rows for six orders; `codepoint-1`
gives `file-2, file1, file10, file2, kis virág, kisebb`, the same as `hu-1`.

**P2. Prose sentences tried (ran), all hold under my readings:** `a`/`á` equal until nothing else differs, small
before capital, `cs` after every `c`, `ł đ ß` after `zs` (`hu-1`); `co-op` right after `coop`, `01` before `1`,
`A` then `a` (`hu-windows-1`); `2` before `02`, `dzš` is dzs with a caron (`hu-macos-1`); `file10` before `file2`, both
spellings of `é` together (`hu-linux-1`); capitals first and accented after `z` (`codepoint-1`). I found no table row
that contradicts a prose sentence in a way that changes a result.

**P3. `Ł` at level 3: table against prose.** §3.3 level 3: "every other sign 02, also `Ł`". `hu-akh-1`: "As `hu-1`,
but … Strokes count as marks". Then `Ł` is L with a mark, "a capital A–Z (with or without marks)", so 03. I gave 03
(`hu-akh-1`: `4f | 02 55 | 03`, ran). A reader who holds on to "also `Ł`" gives 02.

**P4. "Place" has two meanings** (see GUESS 11): the letter's byte in the shared rules, any element in the Windows table.

**P5. `hu-1`: "a space or hyphen counts and comes first" holds only for U+0020 and U+002D.** A no-break space gives
its UTF-8 bytes and sorts after `zs` (`a U+00A0 b`: `40 c2 a0 41`, ran), like U+2010, U+2011 and the dashes. A tab
gives 01 and sorts before the space. If that is meant, a sentence should say so.

**P6. `hu-akh-1` and dashes.** "the rules say nothing about digits and other signs, so those are as in `hu-1`", so an
en dash between two words (usual in Hungarian) counts, and puts the name after every letter. A hyphen there is ignored.

**P7. Windows level 2 adds marks up, and sums meet.** 02 + ogonek 19 = 1B, the byte of ő; acute 0C + grave 0D = 19,
the ogonek. So `ö`+ogonek and `ő` have the same levels (by hand) and only the text at the end tells them apart. Not an error,
but a porter should not "fix" it.

**P8. Unicode version.** The spec names Unicode 18.0; Node 24.18.0 carries 17.0 (ran). NFD is stable only for
characters that already exist, so a key stored for a text with a then-unassigned code point can differ later.
"Keys may be stored" needs that limit said.

**P9. No end value is printed for the lists of §3.4** (GUESS 21), and no code point for any list member or mark
(GUESS 3). One wrong count shifts every later sign without any sentence of the text failing.

**P10. The order of `text.orders` after `hu-1`** is not given ("lists the names, `hu-1` first"). I used the table's.

**P11. What an implementer in C#, Rust or C would trip over.**

- *Characters are code points.* A C# `char` or a C `wchar_t` on Windows is half of one. Signs must be built from
  code points; the UTF-8 bytes at level 1 are of the whole code point.
- *NFD comes from somewhere.* C# takes it from the system (NLS or ICU, whatever version the PC has), Rust needs a
  crate with its own Unicode version, C has none. NFD also reorders marks, see GUESS 5.
- *Marks are only U+0300–U+036F.* A combining mark from another block (U+1AB0, U+1DC0, U+20D0, U+FE20) is a sign of
  its own and breaks a long letter. A library call such as "is this a combining mark" gives a different answer.
- *Capital, small, digit.* `char.IsUpper`, `char::is_uppercase`, `iswupper` say yes to `Д` and `Ω`; `char.IsDigit`
  says yes to every decimal digit of Unicode; `ToLower` under a Turkish culture turns `I` into `ı`. See GUESS 2.
- *Look-alikes that NFD does not take apart:* the ready-made digraphs U+01F1–U+01F3 (`Ǳ ǲ ǳ`, one character each
  for DZ, Dz, dz) are not the letter dz; fullwidth letters and digits, superscript digits, `Ð` (U+00D0) and `Ɖ` (U+0189) beside `Đ`
  (U+0110), U+2212 beside the hyphen.
- *"Hyphen" and "space".* I took U+002D and U+0020 wherever the word stands alone. U+2010 is named HYPHEN by Unicode.
- *Arithmetic that must not wrap:* "FF − zeros (at least 01)" with more than 255 zeros; "plus the marks, at most FF";
  count(n) takes away 254, not 255; level 3 of Windows divides by 255, not 256.
- *Comparing keys.* The text at the end may hold U+0000, so `strcmp` is wrong and the key needs its length;
  bytes must compare unsigned (`memcmp`, not `char`). The number of levels (3, 4 or 0) is known from the name only:
  a key cannot be cut at its 00 bytes without it.
- *The Markdown.* See GUESS 21.

## C. What I think is most likely to make two honest implementations disagree

1. GUESS 12: the ¨ of ö counted again or not at level 2 (every Hungarian text, three orders).
2. GUESS 11: whether a space or other sign is a "place" in `hu-windows-1` (every name with a space).
3. GUESS 20: the counting at level 4 of `hu-linux-1` (every text).
4. GUESS 17: level 2 of a number in `hu-macos-1` (every name with a number).
5. GUESS 19: level 3 of digits and other non-letters in `hu-linux-1` (every name with a digit).

Close behind: GUESS 9 (doubled letters with capitals in Windows), GUESS 14 (`s-z` across a hyphen), GUESS 22, GUESS 5.

## D. Output of `node paper-orders-selfcheck.mjs`

```
Node v24.18.0, its Unicode tables: 17.0 (the spec names Unicode 18.0)
ORDERS: hu-1, hu-akh-1, hu-windows-1, hu-macos-1, hu-linux-1, codepoint-1

== 1. The six names, as each order puts them (input given in reverse) ==
hu-1          file-2, file1, file10, file2, kis virág, kisebb   [EQUALS the spec row]
hu-akh-1      file1, file10, file-2, file2, kisebb, kis virág   [EQUALS the spec row]
hu-windows-1  file1, file2, file-2, file10, kis virág, kisebb   [EQUALS the spec row]
hu-macos-1    file-2, file1, file2, file10, kis virág, kisebb   [EQUALS the spec row]
hu-linux-1    file1, file10, file-2, file2, kisebb, kis virág   [EQUALS the spec row]
codepoint-1   file-2, file1, file10, file2, kis virág, kisebb   [no row in the spec]

== 2. Sort key of "Öccse 02-ő" (hex) ==
hu-1
  level 1: 55 43 43 47 02 30 32 04 55
  level 2: 02 02 02 02 02 02 02 02 03
  level 3: 03 05 02 02 02 02 02 02 02
  key:     55 43 43 47 02 30 32 04 55 00 02 02 02 02 02 02 02 02 03 00 03 05 02 02 02 02 02 02 02 00 c3 96 63 63 73 65 20 30 32 2d c5 91
hu-akh-1
  level 1: 55 43 43 47 30 32 55
  level 2: 02 02 02 02 02 02 03
  level 3: 03 05 02 02 02 02 02
  key:     55 43 43 47 30 32 55 00 02 02 02 02 02 02 03 00 03 05 02 02 02 02 02 00 c3 96 63 63 73 65 20 30 32 2d c5 91
hu-windows-1
  level 1: 55 43 43 47 02 3e 02 32 fe 55
  level 2: 02 02 02 02 02 02 02 1b
  level 3: ff f8 03
  key:     55 43 43 47 02 3e 02 32 fe 55 00 02 02 02 02 02 02 02 1b 00 ff f8 03 00 c3 96 63 63 73 65 20 30 32 2d c5 91
hu-macos-1
  level 1: 55 43 43 47 02 3e 02 32 04 55
  level 2: 02 02 02 02 02 02 02 03
  level 3: 04 03 02 02 02 02 02 02
  key:     55 43 43 47 02 3e 02 32 04 55 00 02 02 02 02 02 02 02 03 00 04 03 02 02 02 02 02 02 00 c3 96 63 63 73 65 20 30 32 2d c5 91
hu-linux-1
  level 1: 55 43 43 47 30 32 55
  level 2: 04 06 07 02 02 02 05
  level 3: 09 02 03 02 02 02 02
  level 4: 04 ff 01 23 01 ff 01 ff 01 2f
  key:     55 43 43 47 30 32 55 00 04 06 07 02 02 02 05 00 09 02 03 02 02 02 02 00 04 ff 01 23 01 ff 01 ff 01 2f 00 c3 96 63 63 73 65 20 30 32 2d c5 91
codepoint-1
  key:     c3 96 63 63 73 65 20 30 32 2d c5 91

== 3. Sentences of the spec, tried ==
ok   hu-1          a and a-acute equal unless nothing else differs: <00E1>, ab, <00E1>b, ac
ok   hu-1          small before capital: a, A
ok   hu-1          cs after every c: c, cz, cs
ok   hu-1          l-stroke, d-stroke, sharp s after zs: zs, <00DF>, <0111>, <0142>
ok   hu-windows-1  co-op right after coop: coo, coop, co-op, coopa
ok   hu-windows-1  01 before 1: 01, 1
ok   hu-windows-1  A, then a: A, a
ok   hu-macos-1    2 before 02: 2, 02
ok   hu-linux-1    file10 before file2: file10, file2
ok   codepoint-1   capitals first, accented after z: Z, a, z, <00E1>
ok   hu-linux-1    both spellings of e-acute give the same levels
ok   hu-macos-1    dz + s-caron is one letter dzs: 46 | 02 14 | 02

== 4. Ends of the sign lists ==
hu-1 level 1 of "$" (spec: 22): 22, of zs (spec: 64): 64
hu-windows-1 level 1 of the ellipsis, last of 46 signs: 2f
hu-macos-1 level 1 of the euro sign, last of 43 signs: 2c
hu-linux-1 level 4 of the ellipsis, last of 80 late signs: 01 51

== 5. Probe texts of the notes (levels, "|" between levels) ==
G1  <0301>a               hu-1         cc 81 40 | 02 02 | 02 02
G2  <017F>z               hu-1         c5 bf 63 | 02 02 | 02 02
G2  <0414>                hu-macos-1   d0 94 | 02 | 02
G4  dzzs                  hu-1         45 64 | 02 02 | 02 02
G5  o<0301><0308>         hu-1         55 | 02 10 | 02
G5  o<0308><030B>         hu-1         55 | 02 17 | 02
G5  o<0323><0308>         hu-1         55 | 02 43 | 02
G6  Ssz                   hu-1         5a 5a | 02 02 | 06 02
G6  sSZ                   hu-1         5a 5a | 02 02 | 05 04
G8  <01FF>                hu-macos-1   54 | 02 1b 10 | 02
G9  cCs                   hu-windows-1 42 43 | 02 02 | 
G9  CCs                   hu-windows-1 42 43 | 02 02 | 
G9  DZs                   hu-windows-1 45 59 | 02 02 | 
G9  dZs                   hu-windows-1 44 64 | 02 02 | 
G10 1<0301>               hu-windows-1 01 | 0e | 
G10 1<0301>               hu-macos-1   01 | 02 10 | 02
G11 <044F>!               hu-windows-1 d1 8f 04 | 02 02 | 
G12 <00F6>                hu-windows-1 55 | 02 | 
G12 <00F6>                hu-macos-1   55 | 02 | 02
G12 <00F6>                hu-linux-1   55 | 04 | 02 | 
G13 -<0301>               hu-windows-1  |  | ff ff 03
G13 -<0301>               hu-linux-1    |  |  | 01 2f
G14 s-z                   hu-windows-1 59 63 | 02 02 | ff fe 03
G14 s-z                   hu-linux-1   59 63 | 02 02 | 02 02 | 01 ff 01 2f 01 ff
G14 1-2                   hu-windows-1 3e 02 31 ff 3e 02 32 ff | 02 02 02 02 | ff fd 03
G15 <2026><0301>          hu-macos-1   0c 0c 0c | 02 02 02 10 | 02 02 02
G16 a<0020><0301>b        hu-akh-1     40 02 41 | 02 02 10 02 | 02 02 02
G16 s-z                   hu-akh-1     59 63 | 02 02 | 02 02
G17 12                    hu-macos-1   3e 03 31 32 | 02 | 01
G19 $<0301>               hu-linux-1   02 | 02 03 | 02 02 | 01 ff
G20 ssza                  hu-linux-1   5a 5a 40 | 06 07 02 | 02 03 02 | 03 ff
G20 <00F6>a               hu-linux-1   55 40 | 04 02 | 02 02 | 02 ff
G22 Ssz                   hu-linux-1   5a 5a | 06 07 | 09 03 | 
P3  <0141>                hu-1         c5 81 | 02 | 02
P3  <0141>                hu-akh-1     4f | 02 55 | 03
P5  a<00A0>b              hu-1         40 c2 a0 41 | 02 02 02 | 02 02 02
```
