# Kedvencek (Favorites) — design (WP-70)

*Dev Night 2026-12-15, devline Willow, batch W3. The Founder's ask (through Sage): star or unstar any program, pane, catalog
item, link or powerword; a Kedvencek list with quick open, reorder, rename, remove, an empty state with a hint; keyboard
friendly; one small JSON (`vrg-favorites` v1) beside the Asztal's other user data, with import and export. The Rövidkódok box
(WP-69) is the first favourite.*

## What a favourite is

One row: `{ ref, label, at }`.

| ref | what it names | opening it does |
|---|---|---|
| `cat:<catalog id>` | anything in `launcher/vrg-catalog.json` (app, view, server page, widget, pane item) | `VRGDesk.open(id)`, the same as a tile click |
| `pane:<kind>` | a pane kind (`files`, `term`, `web`, `git`, …, `layout.KINDS`) | the frame opens that pane |
| `prog:<program id>` | a program from the Programok list (`launcher/programs.json` + ServiceKit) | `programs.launch` |
| `url:<http(s) URL>` | a web link | the browser pane opens it |
| `word:<powerword>` | a brevity code from `powerwords.json` | copies the word to the clipboard (the same as in the card) |

`label` is what the list shows; it starts as the thing's own name and can be renamed. `at` = when it was added (ms).

## The file

`<userDir>/favorites.json` (beside `web.json`, `settings.json`; `lib/paths.js` decides where):

```json
{ "format": "vrg-favorites", "version": 1, "items": [ { "ref": "cat:powerwords", "label": "Rövidkódok", "at": 0 } ] }
```

Export writes the same document; import reads it and refuses any other `format` / `version` (CLAUDE.md: file formats carry
`{ format, version }`). Written atomically (`.tmp` + rename), like `web.json`.

## Where it shows

- **Irányítópult:** a *Kedvencek* section, first in the list, at every level. Rows in order; each row: open (click / Enter),
  ↑ ↓ (or Alt+↑ / Alt+↓), rename (F2 or ✎), remove (Del or ✕). A header with ＋ Hozzáadás (a search over the catalog,
  the pane kinds, the programs, the powerwords, and a pasted URL), Exportálás…, Behívás….
- **Asztal nézet:** a ★ button in the top strip opens the same list as a popover (Ctrl+Alt+F from anywhere in the frame).
- **Stars where things already are:** a ☆/★ on every Irányítópult tile, every Katalógus row, every installed program card,
  and every word in the Rövidkódok card (through the app's own door, `vrg-app://powerwords/__vrg/fav`).
- **Empty state:** "Még nincs kedvenc. Csillagozz meg (☆) egy csempét, programot vagy rövidkódot, vagy használd a ＋ gombot."

## Decisions

- DECIDED: one flat ordered list, no folders - the ask is a quick list; folders can come with v2 - alternative: groups per kind.
- DECIDED: five ref kinds (cat, pane, prog, url, word); a ref is the identity, so the same thing cannot be starred twice - alternative: free entries with an action.
- DECIDED: a first run (no file yet) seeds `cat:powerwords` "Rövidkódok"; once the file exists, an emptied list stays empty - alternative: always re-add it.
- DECIDED: at most 200 favourites, labels up to 60 characters; an empty rename goes back to the thing's own name - alternative: no limit.
- DECIDED: import merges: new refs are appended in the file's order, existing ones keep their place and label - alternative: replace the list (an export is the backup for that).
- DECIDED: the page never names a path: export / import go through main's native dialogs (in the selftest a fixed file in the temp folder) - CONTRACT §3.
- DECIDED: only the Rövidkódok app may use the `/__vrg/fav` door, and only for `word:` refs (GET = the starred words, POST { word, on } as JSON) - the applinks.js pattern; other apps have no door. A same-origin fetch on vrg-app:// sends no Origin header (measured), a cross-origin one always does: so own-or-absent origin is accepted, any other refused - alternative: a per-view token.
- DECIDED: opening a `word:` favourite copies it (the card's own click), it does not open the card - alternative: open the card filtered to it.
- DECIDED: the Fényjel look's home (fenyjel-home.js) gets no Kedvencek section in this round; the ★ popover in the top strip works in every look - alternative: a Fényjel rail entry.
- DECIDED: changes reach every open surface by an event (`fav.changed`), so a star on a tile, the list and the card stay in step.

## Code

- `Dashboard/shell/lib/favorites.js` — the store (pure; fs injectable): list, has, toggle, add, remove, rename, move, words,
  exportDoc, importDoc.
- `Dashboard/shell/lib/favdoor.js` — the Rövidkódok door (pure, like `applinks.js`).
- `Dashboard/shell/main.js` — IPC `fav.*`, the door in the vrg-app handler, the dialogs.
- `Dashboard/page/favorites.js` — the section, the popover, the stars (`window.VRGFav`).
- Tests: `Dashboard/test/wp-70.test.js`, probe `Dashboard/shell/selftest/wp-70.js`.
