# Typography that carries meaning: what terminals allow, what to borrow

> Scouted 2026-12-14 for the "Living" line (`tools/living`): a typography layer, so terminal windows can be told apart at a glance.
> Nothing installed or run. Companion to `EFFECTS-RESEARCH.md` (effects); this file does not repeat it.
> Rule for every idea here: ideas and techniques only, our own code. Where a repo is GPL, AGPL or EUPL (kitty is GPL-3.0, eza is EUPL-1.2) it is read-only for us.

Read 2026-12-14. Pages were read with WebFetch, or with the GitHub REST API (`api.github.com/repos/<owner>/<repo>`, read 2026-12-14) for licence, "last push" and issue facts. Inference is marked **(my reading)**. "Not stated" means I did not find it on the page. The project index (`vrg-ctx q`) answered "No index yet", so nothing was checked against repo notes. A grep of `tools/living` and `launcher/terminals` found no use of OSC 133, OSC 8, SGR 4:x, SGR 53 or SGR 9 yet **(my reading: all of them are open ground)**.

## 0. Prompt-injection note
No page I read contained instructions aimed at an agent. The Claude Code docs pages carried a header with a search-API hint for agents; I did not use it.

---

## 1. What the terminals really support

### 1.1 Windows Terminal (WT)
- Current stable: v1.25.3131.0, marked "Latest" on https://github.com/microsoft/terminal/releases (read 2026-12-14; the page shows "11 Nov", year not shown). Repo MIT, last push 2026-12-14, 105k stars (API).
- **Attribute table.** The scenario issue https://github.com/microsoft/terminal/issues/6879 (last edited 2022-01-04, so it may be stale) lists "supported, stored and rendered": bold weight (v1.10; before that only "bright"), `2` faint (v1.3), `3` italic (v1.9), `4` underline, `5` blink (v1.4), `7` reverse, `8` conceal (v1.3), `9` strikethrough (v1.3), `21` double underline (v1.3), `53` overline (v1.2). I read only the first rows of the table; later rows were cut off.
- **Underline styles and colour (4:x, 58).** Issue https://github.com/microsoft/terminal/issues/7228 closed 2023-11-10 by PR https://github.com/microsoft/terminal/pull/16097 ("Support rendering of underline style and color"). The PR says it adds dashed and curly to the renderer; single, double and dotted existed already; it covers WT (Atlas renderer) and conhost (GDI renderer) only. Which release carried it: **not stated** (PR has no milestone). **(my reading)** It is in 1.19 or later, so the portable WT in use needs a check.
- **Double-height / double-width lines (DECDHL / DECDWL).** Issue https://github.com/microsoft/terminal/issues/11595 (closed 2022-09-09) is titled "Add support for Double-Height and Double-Width text to Windows Terminal"; its author says Windows 11's conhost already had them. Issue #8664 "Add support for double-width/double-height lines in conhost" is closed (2021-02-18). Open issue https://github.com/microsoft/terminal/issues/19682 says DECDHL box-drawing characters are missing in a vttest case, so rendering has holes. **(my reading)** DECDHL works in current WT for plain text; box-drawing at double height is wrong. Not tested here.
- **OSC 8 hyperlinks.** Supported: the PowerShell docs say WT supports the markup (https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_ansi_terminals). Recent open bugs: #20698 (copy link URL), #20900 (UI stops redrawing after Ctrl+click on a link). Ctrl+click is the gesture (Claude Code statusline doc says Ctrl+click on Windows).
- **Shell integration (OSC 133).** https://learn.microsoft.com/en-us/windows/terminal/tutorials/shell-integration (page updated 2026-12-01). Supported: `OSC 133;A` prompt start, `B` command start, `C` output start, `D;<exit>` command finished; `OSC 9;9;<cwd>` working directory. Marks are stable since 1.21. Settings: `showMarksOnScrollbar`, `autoMarkPrompts`; actions `scrollToMark`, `selectOutput`, `selectCommand`, and a recent-commands suggestions menu. The mark takes a colour from the exit code (success / error) if `D` carries one. The page gives a `pwsh` prompt function (it uses `` `e ``, which Windows PowerShell 5.1 does not understand; use `[char]27`). It says nothing about 5.1 or PSReadLine.
- **Font settings** (https://learn.microsoft.com/en-us/windows/terminal/customize-settings/profile-appearance, updated 2025-08-21): per profile `font.face`, `size`, `weight` (names or 100-900 style integers), `features` (`{"ss01":1,"liga":0}`), `axes` (`{"ital":1}`; the doc's own example sets Cascadia Code italic). Per-profile means one font per profile, **not** one per attribute. `intenseTextStyle`: `none`, `bold`, `bright`, `all`; default `bright`. So bold text can be a real bold, a brighter colour, both, or nothing. Also `adjustIndistinguishableColors`, `unfocusedAppearance` (a profile can look different when unfocused), `padding`, `tabColor`, `opacity` (opacity without acrylic works on Windows 11 only), pixel shaders (experimental).
- **A different face for italic or bold: not found for WT.** The WT font docs have no per-attribute face. Open issue https://github.com/microsoft/terminal/issues/10577 ("Relatively more bold") wonders about a custom weight for bold; it is still open. **(my reading)** WT cannot do what WezTerm `font_rules` does. With a variable font, `axes`/`weight` apply to the whole profile only.
- **Text sizing protocol (OSC 66).** https://sw.kovidgoyal.net/kitty/text-sizing-protocol/ names kitty 0.40.0 as the only supporter on that page. I found **no WT issue for OSC 66**. A different new idea, "Glyph Protocol" (app-registered glyphs over APC), was filed as https://github.com/microsoft/terminal/issues/20920 and closed 2026-11-18; I did not read the outcome.
- **Shift+Enter** works without setup in WT 1.25+ (https://code.claude.com/docs/en/terminal-config), which says the portable WT should be 1.25 or newer.

### 1.2 conhost (plain console, the fallback)
- https://learn.microsoft.com/en-us/windows/console/console-virtual-terminal-sequences (updated 2026-11-09). Its SGR table lists only: reset, bold/bright (1, 22), underline (4, 24), reverse (7, 27), the 16 colours, 88/256/RGB. Extended colours are **rounded to the 16-colour table** on conhost, per that page. It does not list italic, strikethrough, overline, faint or underline styles at all. It also lists: OSC 4 palette change, OSC 0/2 title, alt screen, scroll margins (DECSTBM), synchronized output (2026 h/l), DEC line drawing. **(my reading)** The page may be behind the code; conhost shares sources with WT (PR 16097 names GDIRenderer), so italic etc. might render. Test before relying.
- So the fallback rule: every meaning must survive in 16 colours + bold + underline + reverse.
- Windows 10 conhost build for DECDHL: **not confirmed**.

### 1.3 Other terminals for comparison
- **WezTerm** `font_rules`: https://wezterm.org/config/lua/config/font_rules.html: rules match `intensity`, `italic`, `underline`; the first match picks the font. Example: Victor Mono only for italic over a FiraCode base. Repo `wezterm/wezterm`, licence field NOASSERTION, last push 2026-12-13 (API).
- **kitty**: GPL-3.0, last push 2026-12-14 (API); text sizing (OSC 66) since 0.40.0 per its docs.
- **Claude Code's own terminal behaviour**: OSC 7501 "Program Status Protocol" (a terminal can show working / waiting / done per session; Claude Code v2.1.295+) per https://code.claude.com/docs/en/terminal-config. Which terminals implement it: not stated. **(my reading)** Not WT.

---

## 2. Fonts that make meaning by face

| Font | Licence | Last activity | The meaning idea | WT use |
|---|---|---|---|---|
| Monaspace https://github.com/githubnext/monaspace | OFL-1.1 | push 2026-03-27 | Five families, one grid | Install, set `font.face`; needs a face per profile |
| Cascadia Code https://learn.microsoft.com/en-us/windows/terminal/cascadia-code | OFL (page says SIL OFL; API field NOASSERTION) | push 2025-03-06 | Ships with WT; "Mono" no ligatures, "PL" Powerline | Built in |
| Victor Mono https://github.com/rubjo/victor-mono | OFL-1.1 | push 2026-07-18 | Cursive italics | Works as a normal font |
| Recursive https://github.com/arrowtype/recursive | OFL-1.1 | push 2025-10-02 | One axis from sans to mono | Static fonts on Windows; variable axes via WT `axes` |
| Iosevka https://github.com/be5invis/Iosevka | OFL-1.1 | push 2026-12-11 | Build your own, with chosen glyph variants and widths | Build step needs Node + ttfautohint (not read) |
| Nerd Fonts https://github.com/ryanoasis/nerd-fonts | NOASSERTION (mixed, per font) | push 2026-10-17 | Icon glyphs | Works as a normal font |

- **Monaspace** (README read 2026-12-14): five variable families named Neon, Argon, Xenon, Radon, Krypton; all metrics-compatible, "can be mixed" for "a more expressive typographical palette". Three axes with named stops: weight, italic, width (semiwide, wide). "Texture healing" is done with the `calt` feature, "not all applications support it". Features: `liga`, `ss01`-`ss10` coding ligatures, `cv01`-`cv79` character variants. Frozen builds turn all sets on. The README gives **no recipe** for mapping comments or AI text to another family and says nothing about terminals. **(my reading)** In WT the grid is shared, so mixing needs either one family per window (a profile per meaning: say Radon for a "notes" window, Neon for a "work" window) or a terminal with per-attribute fonts (WezTerm). I did not find who maps comments to another family in practice; the idea is from the README's "mix" line only.
- **Cascadia Code**: ships with WT; WT's `axes` doc example is `"ital": 1` on Cascadia Code. That suggests an italic axis; **I did not confirm** that the cursive italic is on by default or by a stylistic set.
- **Victor Mono**: "A free programming font with cursive italics and ligatures" (README). Installed styles: Regular, Italic, Bold, Bold Italic; `ss08` is a turbofish ligature. WT-specific notes: none.
- **Recursive** axes (README): `MONO` 0-1 (sans to mono), `CASL` 0-1 (linear to casual), `wght` 300-1000, `slnt` 0 to -15, `CRSV` 0 / 0.5 / 1. README says Sans reads best for text; Mono for code and "IDs, passwords, tabular data". **(my reading)** The sans to mono axis is the nearest thing to qntm's look: prose in sans, code chips in mono. A terminal grid is fixed-width, so WT will use the Mono end only; the sans end needs HTML (the living phone page, `chronicle.html`).
- **Iosevka**: OFL-1.1, very active. Customisable build; I did not read its docs for terminal width rules.
- **Nerd Fonts** glyphs are icons. They are a vocabulary of symbols (status, file kinds), which is meaning by shape. Licences vary by font; check each.
- Licences: OFL allows bundling and use, not selling the font alone; I did not read the full text.

---

## 3. Software that formats output by meaning

| Tool | Licence / last push (API 2026-12-14) | What meaning it encodes, and how |
|---|---|---|
| Rich https://github.com/Textualize/rich | MIT, 2026-12-14 | A highlighter finds numbers, strings, collections, booleans, None, paths, URLs, UUIDs and styles each by a **named style** (`RegexHighlighter`: regex group name becomes style name, set in a `Theme`) https://rich.readthedocs.io/en/stable/highlighting.html |
| Textual https://github.com/Textualize/textual | MIT, 2026-12-14 | TUI framework with CSS-like styling. Not read beyond the API record. |
| lipgloss https://github.com/charmbracelet/lipgloss | MIT, 2026-12-02 | Style objects (bold, italic, strikethrough, colours, borders, padding) in Go. Not read in detail. |
| glamour / glow https://github.com/charmbracelet/glamour | MIT, 2026-12-13 | Markdown to styled terminal text from a **JSON style sheet** per element (heading, code, block quote). README not read. |
| bat https://github.com/sharkdp/bat | Apache-2.0, 2026-12-14 | Syntax and git-change marks in the gutter. Not read. |
| delta https://github.com/dandavison/delta | MIT, 2026-12-14 | Diffs with word-level highlight. Claude Code does the same: `diffAddedWord` / `diffRemovedWord` tokens (see below). |
| lnav https://docs.lnav.org/en/latest/formats.html | BSD-2-Clause, 2026-12-13 | Finds the log format from the first lines, locks it in; maps level words (`warn`, `err`, `E` ...) to levels; a field marked `identifier` is "syntax colored" (a colour chosen automatically). Does **not** hash values to colours (page says hashing is only for operation ids). |
| hl https://github.com/pamburus/hl | MIT, 2026-12-14 | JSON/logfmt viewer; a theme gives colour **and text modes (bold, italic)** to named roles: time, level, key, value, message, error; per-level overrides. Windows via Scoop; warns the WinGet `less` breaks ANSI colours. |
| tailspin https://github.com/bensadeh/tailspin | MIT, 2026-12-14 | Zero-config log highlighter: dates, durations, severities, booleans, nulls, HTTP methods, URLs, numbers, IPv4, quotes, Unix paths, UUIDs, key-value pairs, pointers, processes. `theme.toml` in `%APPDATA%\tailspin` on Windows; custom regex highlighters. Windows via Scoop. |
| grc https://github.com/garabik/grc | NOASSERTION, last push 2024-08-18 (stale) | Regex colour rules per command. Not read. |
| eza https://github.com/eza-community/eza | EUPL-1.2, 2026-08-06 | File kind and permission colours. Not read; read-only for us. |
| PowerShell `$PSStyle` https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_ansi_terminals | docs | **PowerShell 7.2+**. Members: Bold, Dim (7.4), Italic, Underline, Strikethrough, Blink, Reverse, Hidden, Foreground/Background (16 + `FromRgb`), `Formatting` (FormatAccent, ErrorAccent, Error, Warning, Verbose, Debug, TableHeader), `FileInfo` (Directory, SymbolicLink, Executable, per-extension), `Progress`, `OutputRendering` (ANSI, PlainText, Host). `FormatHyperlink(text, uri)` makes OSC 8. Honours `NO_COLOR`; `TERM=dumb` turns VT off. Docs list 5.1 as another version of the page, but `$PSStyle` itself **is not in Windows PowerShell 5.1** per the page's "7.2 added". |
| Oh My Posh https://github.com/JanDeDobbeleer/oh-my-posh | MIT, 2026-12-14 | Prompt segments with colour per state; Microsoft's WT page has an OMP + OSC 133 recipe. |
| Starship https://github.com/starship/starship | ISC, 2026-12-14 | Prompt modules; WT page has a Fish recipe wrapping `starship prompt` with OSC 133 A/B. |
| Warp blocks https://docs.warp.dev/terminal/blocks | closed source | "A Block groups commands and outputs into one atomic unit": copy, jump, re-run, share, bookmark. Page does not say blocks show success/failure. |
| Nushell https://github.com/nushell/nushell | MIT, 2026-12-14 | Structured data; colours by **value type** (config `color_config`). Not read; from the repo name only. |

### 3.1 Claude Code's own customisation points (pages read 2026-12-14)
- **Output styles** https://code.claude.com/docs/en/output-styles: a style is **instructions to the model** ("sets Claude's role, tone, and response format"), not terminal rendering. Files in `~/.claude/output-styles` or `.claude/output-styles`; frontmatter `name`, `description`, `keep-coding-instructions`. The page says it is "an instruction Claude follows, so nothing enforces it". **(my reading)** An output style can ask the model to follow a use/mention convention in its prose (say, commands it ran in backticks, commands it only talks about in quotes), and a filter can then restyle it. The model will not always obey; a filter that works on the stream is the sure part.
- **Themes** https://code.claude.com/docs/en/terminal-config: `~/.claude/themes/<slug>.json` with `name`, `base`, `overrides`; colours as `#rrggbb`, `rgb()`, `ansi256(n)`, `ansi:<name>`; watched live. Tokens include `claude`, `text`, `inactive`, `subtle`, `suggestion`, `permission`, `remember`, `success`, `error`, `warning`, `merged`, `planMode`, `autoAccept`, `bashBorder`, `promptBorder`, diff tokens (`diffAdded`, `diffRemoved`, word variants), message backgrounds (`userMessageBackground`, `bashMessageBackgroundColor`, `memoryBackgroundColor`), and eight subagent colours `<color>_FOR_SUBAGENTS_ONLY` (red, blue, green, yellow, purple, orange, pink, cyan). **(my reading)** This is the cheapest "tell the windows apart" lever: one theme per terminal type (`C:\VRG-master` family), with the `claude` accent and `userMessageBackground` different per type.
- **Status line** https://code.claude.com/docs/en/statusline: a shell command gets JSON on stdin and prints rows; **multiple lines** (each `echo` a row); **ANSI colours**; **OSC 8 links** (Ctrl+click on Windows; `FORCE_HYPERLINK=1` overrides detection); `refreshInterval` (min 1 s) re-runs it; `padding`. On Windows it runs through Git Bash if present, else PowerShell. Troubleshooting says complex escapes "can occasionally cause garbled output" and multi-line ones more so.
- **Hooks / notifications** (`preferredNotifChannel`, Notification hook) are in the terminal-config page; not read in depth.
- Other settings seen: `maxProseWidth` (wrap prose at N columns), `/tui fullscreen`, `footerLinksRegexes` (clickable badges when an ID appears in the conversation). **(my reading)** `footerLinksRegexes` is a built-in "recognise a pattern, make it a link" door; I did not read its syntax.

---

## 4. Thinking on "highlight meaning, not syntax"

- **Tonsky, "Why is syntax highlighting..."** https://tonsky.me/blog/syntax-highlighting/ (read 2026-12-14): colour is for reading and navigating; most themes "highlight too much", and if everything is coloured nothing stands out; the palette gets too big to remember. Highlight: names of top-level definitions, constants (strings, numbers), good explanatory comments (bright, not hidden), punctuation only **dimmed**. Do not highlight: keywords, variable usage and calls, bold and italics ("just another form of highlighting"), and disabled code is **grey**. Alabaster = four colours (green strings, purple constants, yellow comments, light blue top-level definitions), everything else base colour. Uses **lightness** differences because eyes see them best. **(my reading)** Translate to a window: decide the four or five things that matter in this window type and leave the rest in plain text.
- **Butterick** https://practicaltypography.com/summary-of-key-rules.html: "Use bold or italic as little as possible, and not together." "Never underline, except perhaps for web links." "All caps are fine for less than one line of text." Add 5-12% letterspacing to caps (impossible in a terminal grid; use a space between letters sparingly). The page has no "one way to emphasise" rule; that principle is from the Founder's brief.
- **Use / mention** https://en.wikipedia.org/wiki/Use%E2%80%93mention_distinction: using a word refers to what it denotes; mentioning it refers to the word itself. Marked in writing with quotation marks or italics; "some style guides ... advise making mentioned words visually distinct, while used words receive no special marking". **(my reading)** Direct fit for a terminal: a command the agent **ran** is a chip (reverse or background block); a command only **mentioned** is in quotes or italic.
- **The Ra conventions** (chips for used words, quotes for mentioned, CAPITALS for bound identifiers): I could not find the author's note. The page I opened, https://qntm.org/ra, has none. **Not confirmed from the source**; I work from the Founder's description only.
- **Semantic highlighting** https://code.visualstudio.com/api/language-extensions/semantic-highlight-guide: a language server adds token **type** (class, function, variable, parameter, property) and **modifiers** (`readonly`, `declaration`, `static`, `deprecated`) over lexical colouring; themes can give bold, italic or underline. Page does not say `deprecated` is shown struck through. **(my reading)** Type plus modifier is a good model: one colour per type, one typographic attribute per modifier (struck = no longer true, dim = background, italic = quoted).
- **Tufte**: no source opened; nothing claimed.
- **Subtle kinetic typography**: no source opened for typography in motion. The only data point is Claude Code's shimmer pairs (`claude` / `claudeShimmer`) which animate the spinner by a lighter colour variant. **(my reading)** The living layer already has the motion; the rule "motion marks change of state, never decorates steady text" is an idea of mine, not a source's.

---

## 5. Wrappers that restyle a stream by recognising patterns

- **tailspin** and **grc** are the closest: a regex per class of token, run over a stream. tailspin's class list in section 3 is a ready vocabulary (path, number, URL, UUID, quote, key=value). MIT, installs by Scoop on Windows. **(my reading)** For us the filter must be our own: a small Node transform that keeps ANSI from the source untouched and only styles runs of **plain** text.
- **ccze**: not opened.
- **Windows hosts: ConPTY** is the layer WT uses to host programs, so a wrapper can sit in a pty. https://github.com/rsille (see EFFECTS-RESEARCH) draws between output batches "at points where no escape sequence ... is open" and keeps its own screen copy; that technique answers "restyle without breaking Claude Code's redraw". Windows support of that overlay: not confirmed there.
- **Pitfalls for stream filters on a Claude Code window** (**my reading**, from the statusline doc's warning that escapes can garble if they overlap other UI updates, and from Claude Code drawing its own full-screen TUI): a wrapper that edits the child's bytes can break Claude Code's cursor-positioned redraw. Safer places: the **statusline** script (our own output, supported, multi-line, ANSI, OSC 8), a **theme file**, **hooks** that print their own lines, and **our own** console and prompt. I found no supported way to restyle the body text of Claude's replies other than theme tokens and the model's own markdown.
- **PowerShell 5.1**: `Select-String` highlighting by ANSI is "beginning with PowerShell 7.0" per the page, so not in 5.1. A 5.1 function can still print its own ANSI by `[char]27`.
- Nothing found that restyles "commands run vs commands mentioned" in a stream. **(my reading)** Claude Code's hooks (`PreToolUse` / `PostToolUse`) know which commands ran; a hook can write a chip line to a side log or to the status band. Hooks guide not read in detail.

---

## Ranked: top 10 ideas to borrow

| # | Idea | From | What meaning it carries | Where it fits | Effort | WT / PS 5.1 obstacle |
|---|---|---|---|---|---|---|
| 1 | **Use / mention rule**: a command that ran = chip (reverse or dark-grey background block); a command only talked about = in quotes or italic. One attribute, one meaning. | https://en.wikipedia.org/wiki/Use%E2%80%93mention_distinction; Founder's Ra brief | Did it happen, or is it only talk | Living console, status bands, prompt (ran line vs ghost suggestion) | S | None in WT. conhost: reverse works, italic not listed on the MS page. |
| 2 | **One theme per terminal type**: a Claude Code theme JSON per type of the terminal family, with accent (`claude`), `userMessageBackground` and subagent colours differing | https://code.claude.com/docs/en/terminal-config | Which window this is | Claude windows, launcher (`launcher/terminals/types.json`) | S | Needs Claude Code with custom themes; watched live. Cannot restyle the body text. |
| 3 | **OSC 133 marks from the living prompt** (A, B, C, D;exit): coloured scrollbar marks, Ctrl+Up/Down between commands, select a command's output | https://learn.microsoft.com/en-us/windows/terminal/tutorials/shell-integration | Where each command starts and whether it failed | Prompt, living console | M | `showMarksOnScrollbar` + `autoMarkPrompts` in the portable WT's settings; MS recipe uses `` `e `` so write `[char]27`; PSReadLine 2.0 interplay untested; conhost ignores it. |
| 4 | **Four-colour discipline** (Alabaster): per window type, 1 accent + 3 roles, punctuation dim, the rest plain; dim = background, grey = disabled | https://tonsky.me/blog/syntax-highlighting/ | What matters here, at a glance | All | S | Use lightness steps, since conhost rounds to 16 colours. |
| 5 | **Struck-through = no longer true, kept visible** (SGR 9) for superseded lines, cancelled tasks, stale statuses; **overline** (SGR 53) as a header rule | WT table https://github.com/microsoft/terminal/issues/6879 | Superseded / section top | Living console, status bands, chronicle | S | WT yes (v1.3 / v1.2); conhost not listed; fallback: dim + `~~` marker. |
| 6 | **Underline styles and colour as a second channel**: curly = unsure or guess, dotted = a mention, double = a warning, coloured underline per role (qntm-style dotted rule under headings) | https://github.com/microsoft/terminal/pull/16097 | Certainty / kind, without spending a colour | Living console, prompt | S | Needs a WT release after Nov 2023 (release not confirmed); PS 5.1 can print `4:3` by `[char]27`. Colon sub-parameters may break older parsers; test that Claude Code's own TUI is not harmed. |
| 7 | **Type-plus-modifier vocabulary** (semantic tokens): path, number, url, id, name = type colours; deprecated, readonly, new = modifier attributes | https://code.visualstudio.com/api/language-extensions/semantic-highlight-guide; tailspin class list https://github.com/bensadeh/tailspin | Kind of thing, and its state | Our own filters for console, prompt, status bands | M | Our own regex pass over plain runs only; do not touch text that already carries ANSI. |
| 8 | **Status line as the typographic showpiece**: multi-line, ANSI chips, OSC 8 link to a file or run, `refreshInterval` for a clock | https://code.claude.com/docs/en/statusline | Session identity, state, time | Claude windows, status bands | S | Git Bash path rules (forward slashes); OSC 8 may need `FORCE_HYPERLINK=1`; complex escapes can garble. |
| 9 | **Per-role font via profiles**: one WT profile (font, weight, `intenseTextStyle`, `features`, `axes`) per window type, e.g. Monaspace family per role, bold as weight not brightness | https://learn.microsoft.com/en-us/windows/terminal/customize-settings/profile-appearance; https://github.com/githubnext/monaspace | Window role by texture of the type itself | Launcher (profile generator), living console | M | WT cannot switch face per attribute (WezTerm can). conhost has one font. Fonts must be installed; OFL licence. |
| 10 | **Named style roles with themeable sheets** (Rich theme names, hl roles, glamour sheet): code asks for `role.ran`, `role.mention`, `role.error`; a JSON sheet maps role to SGR | https://rich.readthedocs.io/en/stable/highlighting.html; https://github.com/pamburus/hl | Meaning lives in the code, looks live in a file | Living console, prompt, status bands (shared `tools/living` module) | M | None technical; discipline: every writer uses roles, never raw colours. Fallback sheet for 16-colour conhost. |

Honourable mentions: OSC 8 file links in the Chronicle and console; `unfocusedAppearance` so a window dims when not in use; hook-fed chips (ran commands) in the band; `footerLinksRegexes` as a pattern-to-link door (syntax not read); exit-code colour on prompt marks.

---

## Things I could not confirm
- Which WT release first rendered curly / coloured underlines (PR 16097 merged 2023-11-10, no milestone shown), and the version of the portable WT in `Full\tools\terminal`.
- Windows 10 conhost: whether italic, strikethrough, overline, underline styles and DECDHL render (the MS page lists only 1, 4, 7 and colours; extended colours are rounded to 16).
- Whether WT renders DECDHL cleanly with box-drawing (open issue #19682 says not in vttest).
- Any WT plan for OSC 66 text sizing (none found); OSC 7501 support in WT (not stated).
- That Cascadia Code's cursive italic is on by default or via a stylistic set.
- The Ra formatting note itself: not on https://qntm.org/ra. Conventions are from the brief.
- Who maps comments or AI text to a different Monaspace family: the README gives no recipe, I found no write-up.
- Whether PSReadLine 2.0 accepts VT strings in `-Colors`, and whether it conflicts with OSC 133 marks. Not read.
- Details of: Textual, lipgloss, glamour, bat, delta, eza, grc, ccze, nushell colour config, Oh My Posh (only licence and last push from the API, or the name). Warp blocks: closed source, page silent on success/failure marks.
- Whether a filter wrapping Claude Code's process can restyle body text safely on Windows: no supported route found; hooks guide not read.
- Tufte, kinetic typography: no source opened.
- Licence of Cascadia Code's repo by API is NOASSERTION; the Learn page says SIL OFL. Same for Nerd Fonts (mixed).

---

## 6. Two faces in one WT window (added 2026-12-15)

> Scout for one question: a "conversational" register (most natural, Hungarian accents, copyable) and a "technical" register (monospace as now) in the same Windows Terminal window, plus a secondary attribute that backs it up. Nothing installed or run from the web. Read 2026-12-15. Same conventions as above: inference is **(my reading)**, what I could not confirm is **UNVERIFIED**.
> The prompt-injection note (section 0) still holds: no page I read here carried instructions for an agent.

### 6.1 What I measured myself on this PC (the files, not a web page)
I parsed the font files' `cmap` and `GSUB` tables with a small Node script (kept in the session scratchpad, not in the repo). Files: the portable WT folder `Full\tools\terminal` (`WindowsTerminal.exe` product version **1.25.260930003**) and `C:\Windows\Fonts`.

| File | ő ű Ő Ű and the other Hungarian letters | Math Alphanumeric (U+1D400-1D7FF, 1018 code points) | Fullwidth forms | Features found in GSUB |
|---|---|---|---|---|
| `CascadiaCode.ttf`, `CascadiaMono.ttf` (upright, variable) | all present | **0** | 0 | `calt`, `ss02`, `ss19`, `ss20` |
| `CascadiaCodeItalic.ttf`, `CascadiaMonoItalic.ttf` (variable) | all present | **0** | 0 | `calt`, `salt`, **`ss01`**, `ss02`, `ss03`, `ss19`, `ss20` |
| `consola.ttf`, `consolai.ttf` (Consolas, Win 10) | all present | 0 | 0 | `calt`, `salt`, `ss01`-`ss08` (more not listed by my filter) |
| `cambria.ttc` (first font in the collection) | all present | 995 | 0 | `calt`, `liga`, `salt`, `ss01`-`ss03` |
| `seguisym.ttf` (Segoe UI Symbol) | **missing ő ű Ő Ű** | 998 | 0 | `ss01`-`ss05`, `ss07`, `ss18`, `ss20` |
| `lucon.ttf`, `l_10646.ttf` | all present | 0 | 0 | none |

Readings from the table:
- **The italic in the bundled WT is a real second face.** The Italic files exist in the portable folder, and `ss01` exists **only** in the italic files, not in the upright ones. So `"features": {"ss01": 1}` set for the whole profile changes nothing upright and turns on the cursive forms in italic. **(my reading)** That is the clean way to make "upright = technical, italic = conversational" with no install.
- All four Cascadia files carry every Hungarian accent, upper and lower case, so ő ű are safe in both faces.
- Windows 10 has Math Alphanumeric glyphs only in Cambria (Cambria Math, per the file name list; I read font 0 of the collection) and Segoe UI Symbol. Neither is a monospace font, and Segoe UI Symbol lacks ő ű. Fullwidth forms are in none of these files, so they fall to some CJK font **(my reading; not looked up)**.

### 6.2 Faces inside one profile (WT)
- **Cascadia italic history** (https://github.com/microsoft/cascadia-code/releases, read 2026-12-15): **2105.24** (25 May 2021) is "the first release of Cascadia 'Curve', the Italic variant"; **2106.17** (13 Jul 2021) "toned-down" the italic by dropping some cursive forms; the original cursive forms of f, l, s, r come back with `salt` or `ss01`. Latest release listed: **2407.24**; the page shows day and month only, so the year is from the tag. The README (https://github.com/microsoft/cascadia-code, read 2026-12-15) says: "a standard `italic` and a `cursive` variant accessible via `ss01`", turned on with `'calt', 'ss01'`. It names Windows Terminal once: Cascadia "comes bundled". Licence: README links a LICENSE file and OFL FAQ; API field NOASSERTION (as in section 2); the Learn page says SIL OFL. Repo last push 2025-03-06.
- **Which Cascadia release the portable WT bundles: UNVERIFIED.** The WT release notes page says nothing about the font files. The files have `ss01` and `salt`, which matches a post-2106 build **(my reading)**; I did not read the file's version string.
- **`features` and `axes` are per profile, so `ss01` hits the whole window** (profile-appearance page, section 1.1). Because upright Cascadia has no `ss01`, this costs nothing. `ss02` and `ss19`/`ss20` (the VS Code example in the README names ss01, ss02, ss03, ss19, ss20) would change both faces; I did not read what they do.
- **Does WT really pick the Italic file for SGR 3?** UNVERIFIED by test. The WT table (issue #6879) says italic is rendered since v1.9; the font docs show `axes: {"ital":1}` for Cascadia. **(my reading)** DirectWrite asks the family for an italic style and gets the Italic file; to be tested once in the portable WT.
- **Bold / weight**: `font.weight` and `intenseTextStyle` (`none`, `bold`, `bright`, `all`, default `bright`) are per profile. Setting `intenseTextStyle: "bold"` makes SGR 1 a true bold, "bright" a colour change. Per-attribute faces do not exist in WT (section 1.1). **(my reading)** So only **upright / italic / bold / bold-italic / faint** of one family are available as "faces".
- **Blocker for the plan, not for the font:** nothing here lets *us* make Claude Code print its replies in italic. Section 3.1 found theme tokens and the model's own markdown only. Whether Claude Code turns a markdown `*word*` into SGR 3, and whether it can colour whole prose differently, I **did not read**: UNVERIFIED. If it cannot, the italic face has to come from a filter we write (risky, section 5) or from the model being told to write whole paragraphs in italics (**my reading**: ugly and fragile).

### 6.3 Monospace fonts whose italic reads as a second font
Licences by GitHub API `spdx_id` and last push (read 2026-12-15) unless noted. "ő ű" = Hungarian double-acute coverage. I did **not** open the font files of the candidates, so every coverage cell below is UNVERIFIED unless a page said it. A one-line check: run the same Node cmap script on the downloaded `.ttf` before installing.

| Font | Licence | Last push | Italic character (what a page said) | ő ű | Prose feel (my reading) |
|---|---|---|---|---|---|
| Cascadia Mono / Code (bundled) | OFL per Learn page | 2025-03-06 | Own italic file; cursive f l s r by `ss01`; 2106.17 toned it down | **yes, measured 6.1** | Tidy, a little techy; the italic is a mild slant even with ss01 (not read, assumed) |
| Victor Mono https://github.com/rubjo/victor-mono | OFL-1.1 | 2026-07-18 | README: "cursive italics and ligatures"; styles Regular, Italic, Bold, Bold Italic; `ss01`-`ss08` (ss01 = single-storey a per the page, not tied to italic) | page silent: UNVERIFIED | Strongest "handwriting vs code" contrast of the list; narrow letters; the most natural for prose among monospace italics (my reading) |
| Monaspace https://github.com/githubnext/monaspace | OFL-1.1 | 2026-03-27 | Five families, each with an "italic" stop on the axis; page does not describe each italic; "Languages supported: >220", >6,000 glyphs; texture healing by `calt` | page names no Hungarian: UNVERIFIED | Texture healing evens out narrow letters, helps prose; the README gives no per-family italic notes |
| Recursive https://github.com/arrowtype/recursive | OFL-1.1 | 2025-10-02 | `CASL` Linear 0 to Casual 1 ("Casual suits shorter text where a warm, friendly tone helps"); `slnt` 0 to -15; `CRSV` cursive letters appear past about -14 or when forced; static names are short: "Recursive Mn Csl St" (Casual), "Recursive Mn Lnr St" (Linear) | **Hungarian is on its supported list** (page) | Casual is the warmest of the list, but one family has one casualness per profile in a static build |
| Intel One Mono https://github.com/intel/intel-one-mono | OFL-1.1 | 2026-11-04 | Light, Regular, Medium, Bold, each with an italic; italic design not described | "over 200 languages using the Latin script"; Hungarian not named: UNVERIFIED | Made with low-vision feedback; reads easily |
| Commit Mono https://github.com/eigilnikolajsen/commit-mono | OFL-1.1 (page); API says MIT (likely the site code) | 2025-09-24 | Not stated | not stated: UNVERIFIED | "neutral" by design: poor as a contrast face |
| Atkinson Hyperlegible Mono (googlefonts/atkinson-hyperlegible-next-mono) | OFL-1.1 | repo **archived 2026-08-13**; first release 2.001 (2024-11-20) | Not stated | not stated: UNVERIFIED | Legibility-first; italic not described; archived upstream |
| IBM Plex Mono https://github.com/IBM/plex | OFL-1.1 | 2026-12-03 | "true italics" in Roman and Italic; cursive or not: not stated | page only names extended Latin for Plex Sans: UNVERIFIED | Familiar, warm; italic likely distinct **(my reading, UNVERIFIED)** |
| JetBrains Mono https://github.com/JetBrains/JetBrainsMono | OFL-1.1 | 2025-01-31 | I did not open the page | UNVERIFIED | Not read |
| iA Writer Mono https://github.com/iaolo/iA-Fonts | API gave no licence; README says "read the license file", names it a modified IBM Plex, and allows only iA Writer to bundle it | 2026-10-02 | Page silent on italic | page silent | **Licence unclear: do not plan on it** until the LICENSE file is read |
| Operator-like | no real "Operator Mono" is open; I did not look for a free lookalike | | | | skipped |

Only **Victor Mono** and **Recursive** are, from their own pages, designed so that italic/casual is a clearly different hand. Monaspace is promising but its page does not tell. **(my reading)**

### 6.4 Unicode "font" styles (labels only)
Sources read 2026-12-15: a web search digest (below) and https://www.unicode.org/reports/tr11/ (East Asian Width). I found no WT issue about Mathematical Alphanumeric rendering; the search digest said so; the claim that WT falls back to Segoe UI Symbol or Cambria Math for them is **UNVERIFIED** (the Wine bug names `seguisym.ttf` as the only Windows font with them; my file read shows Cambria also has 995 of 1018).

- **Mathematical Alphanumeric Symbols (sans, sans bold, sans italic, monospace, script, double-struck, fraktur):**
  - **No Hungarian accents**: the block holds plain A-Z, a-z, Greek and digits only **(my reading from the Unicode block; I did not open the chart)**. ő, ű, á ... must stay plain letters, so any Hungarian word loses its look at the accents. This alone excludes it for conversational text.
  - Some code points of the script, fraktur, double-struck and italic sets are holes filled from other blocks (for example italic h is U+210E) **(my reading from memory, not opened)**.
  - Neither Cascadia nor Consolas contains them (measured 6.1), so each character is drawn by a fallback font (Cambria Math or Segoe UI Symbol) that is not monospace: glyph widths are not the cell width; it may clip or float. Cell width: they are class N (narrow) in East Asian Width by my reading (UAX 11 says W and F are wide, N narrow; I did not look up the block's class), so one cell, but the fallback glyph may not fit it.
  - They are outside the BMP (surrogate pairs). Windows PowerShell 5.1 `.Length` and `[char]` handling counts two units each **(my reading)**; a filter in Node must use code points.
  - Costs, from https://axbom.com/dont-fake-bold-and-italic-text-with-unicode, https://adrianroselli.com/2025/03/dont-use-fake-bold-or-italic-in-social-media.html and the digest: the characters are distinct code points (U+1D5EE = "MATHEMATICAL SANS-SERIF BOLD SMALL A"); MathML 3.0 says they "should not be used for styled prose" because of problems for searching and restyling; screen readers differ: in one 2025 test JAWS read each letter with its style name, NVDA skipped them, TalkBack read them as plain text. For a terminal **(my reading)**: copy gives the fancy code points, so a pasted command breaks and `grep` for the word fails; WT's own search likely does not fold them (UNVERIFIED).
- **Small capitals (U+1D00 block and friends):** both Cascadia and Consolas have only a part of the range (measured: 1 and 44 of 44 in U+1D00-1D2B; the single number for Cascadia is probably the same coverage of the few letters, not a full alphabet). Unicode has no small-cap Q or X, and no accented small caps **(my reading from memory)**. Labels like ᴄᴏᴍᴍᴀɴᴅ are possible in Consolas only. UNVERIFIED which letters.
- **Fullwidth forms (U+FF21...):** class F, two cells wide (UAX 11). Not in Cascadia, Consolas, Segoe files. A fullwidth letter takes 2 cells and a CJK font, so a word spreads wide and misaligns the grid with the status band **(my reading)**. No accents either.
- **Superscripts / subscripts:** Cascadia has 18 and Consolas 34 of the 2070-209F block; but only a few letters exist as superscript, so it is for digits and a few markers, not for words.
- **Where usable (my reading):** short non-Hungarian **labels** and titles that nobody copies (a tab title, a band tag such as "NOTE", a status chip); never body text, never anything that is a command, path or Hungarian word. Prefer **real attributes** (bold, italic, underline style, colour), which WT supports (section 1.1), over look-alike code points.

### 6.5 Recommended pairing
Assumes Claude Code can be made to emit SGR 3 (italic) on conversational text, or that a filter we own does it. That assumption is UNVERIFIED (6.2).

| Register | Face | Secondary feature | Why |
|---|---|---|---|
| **A. No install (Cascadia as bundled).** Conversational | `Cascadia Mono` **italic** (`CascadiaMonoItalic.ttf`), profile `font.features: {"ss01": 1}` | Warm light colour (lightness step, not hue, section 4); optional left margin bar glyph `▏` (U+258F) in a dim colour; no bold | Italic is a real second file; `ss01` exists only in the italic file, so the profile-wide setting touches nothing else; ő ű present (measured); copy is plain text |
| A. Technical | `Cascadia Mono` upright, regular weight | Normal foreground; commands as reverse/chip (section 1, idea 1); paths and tool output unchanged | Same as now; `Mono` has no ligatures, so `->` and `!=` stay literal when copied |
| **B. Install Victor Mono into the portable WT** (OFL-1.1) Conversational | Victor Mono **Italic** | Same colour step; underline style (dotted, SGR 4:4) for mentioned commands | Cursive italics are the most distinct "hand" against an upright mono; needs a check of ő ű in the file first (UNVERIFIED) |
| B. Technical | Victor Mono Regular | as A | One family, so metrics match and no alignment surprise |
| **C. Install Recursive Mono Casual or Linear** (OFL-1.1) | Casual static, upright for technical, italic for conversational | `CRSV` cursive forms appear only at strong slant (page), so the contrast in a static build is smaller than in B | Hungarian is listed as supported (page); warmest letterforms; **the static names are the short ones** ("Recursive Mn Csl St"), which WT's `font.face` must match exactly (UNVERIFIED) |

Notes on the installs: "portable" WT is the folder with the `.portable` marker; whether it can load a font file from its own folder (as it does the Cascadia TTFs) or only from the system font list is **UNVERIFIED**, and the task said not to vendor anything. Record the pin (tag or release, SHA-256, licence file) in `vendor-manifest.json` terms per `CLAUDE.md` before use. `intenseTextStyle: "bold"` is advised so bold is a true weight and does not eat the colour channel.

### 6.6 Could not confirm (this section)
- That Claude Code emits SGR 3 for markdown emphasis, and that anything can restyle whole replies (Section 3.1 stands: themes and statusline only).
- That WT selects `CascadiaMonoItalic.ttf` for SGR 3 with `ss01` taking effect; the Cascadia release built into this portable WT.
- ő ű coverage of Victor Mono, Monaspace, Intel One Mono, Commit Mono, Atkinson, IBM Plex Mono, JetBrains Mono, iA Writer Mono (Recursive: stated by its page).
- How Cascadia's italic with `ss01` looks (no render viewed); italic character of Plex Mono, Monaspace families, Intel One Mono.
- Licence text of iA Writer Mono, Cascadia (API NOASSERTION), Commit Mono (page OFL, API MIT).
- Which font WT falls back to for U+1D400 on this PC; East Asian Width class of U+1D400 (assumed narrow); search and copy behaviour of fancy code points in WT (reasoned only).
- Whether the portable WT may load a font from its own folder.
