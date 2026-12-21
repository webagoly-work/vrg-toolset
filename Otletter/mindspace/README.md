# MindSpace

MindSpace is our workline built on the Ötlettér prototype. The original (`../legacy/otletter.html`) stays frozen as the
source creation. MindSpace starts from a copy of it and grows into a multi-purpose tool whose default look, **Original**,
is the source page itself.

The rule behind every change is in [DESIGN.md §1](DESIGN.md#1-the-original-rule-frontend-and-backend):
- **Frontend** (what a person sees, hears or feels) looks like the source page. Every change to it starts off, and only a
  person turns it on.
- **Backend** is open ground. Each backend function has a frontend expression that switches on and off independently.

| Path | What it is |
|---|---|
| `mindspace.html` | The Original page: the source, renamed, with its own storage keys (`mindspace`, `mindspace-hang`). START: 4 → S. |
| `DESIGN.md` | The Original theme's design system: observed values, grey areas, derived decisions, the node language, the file atlas. |
| `themes/original/theme.json` | Its tokens (`mindspace-theme` v1), each tagged observed (`o`) or derived (`d`). `theme.css` is generated from it. |
| `themes/original/specimen.html` | The specimen: tokens, components, the file and idea bodies, a file-name try-out, and *Kivitel*: the whole atlas as a ZIP of pictures with its description (`?theme=aurora` shows another theme). |
| `themes/aurora/` | The second theme, *Sarki fény*: the Original turned 48° on the colour wheel, with northern-light curtains. It extends the Original and is chosen only on the switchboard. |
| `gizmos/temak.js` | Puts a chosen theme on the page: its scoped CSS, the canvas turn and the curtains; nothing at all for the Original. **Shift+T** cycles the themes. |
| `features/switches.js` | The frontend / backend switches and `audit()` (`mindspace-switches` v1 in localStorage). The switchboard: Alt+Shift+M. |
| `features/files-core.js` | The file panel's backend: `importFiles()`, `exportAs()` in seven formats (`mindspace-export` v1 is its own), `sceneSVG()` (a vector picture of the space). |
| `features/handles.js` | File handles for re-reading: kept in IndexedDB under the idea, `reread()` with the browser's read permission. |
| `gizmos/` | Add-ons the page loads: `hooks.js` (the hook bus, the shared switches), `app-shim.js` (the Tér's draw kit in this page), `fajlok.js` (file bodies, extension tag, dropzone, pick-files button, export menu, switchboard), `raj.js` (the swarm), `temak.js` (puts a chosen theme on the page). |
| `nodes/filetypes.js` | 821 extensions → 32 categories → body and palette; `classify(name)`, `bodyOf(name)`. |
| `nodes/atlas.js` | The atlas as assets: `manifest()` (`mindspace-atlas` v1), `lookup(manifest, name)` without the classifier, `zip()`. The specimen's *Kivitel* section uses it. |
| `nodes/bodies-filetype.js` | 31 file-type bodies, family `filetype` (`ft-*`), on the Tér's draw kit. |
| `themes/oltony-hex/` | **Öltöny Hex**, our own theme, built on the VRG 2.0 Öltöny Hex board ([its README](themes/oltony-hex/README.md)): tokens, chrome, the hex kit, 32 Hex file bodies of its own, a specimen. In the page: **H**. |
| `gizmos/hooks.js` | The hook bus: gizmos register `back` / `frame` / `event` / `hides` / `tint` / `place`; the page calls one `MindSpaceHook`. |
| `gizmos/hexfx.js` | Öltöny Hex in the space: field, traces, cells, lock, callouts, chrome. Off until **H**; **Shift+H** = suit / graphite / crt. |
| `gizmos/sik.js` | **Sík**, the 2D view. Off until **D**. Time left → right, lineage (upstream → downstream) top → bottom; click an idea and it moves to the middle with its ancestors above, descendants below, related ideas beside it, the rest on a time rail. |
| `gizmos/raj.js` | Raj, the swarm. Off until **R**. Wears the suit (data dashes) while Öltöny Hex is on. |
| `tools/build-theme.js` | `theme.json` → `theme.css` (follows `extends`, scopes a non-default theme, writes its `rules` and canvas turn). |
| `test/` | Theme against the source, switches, classifier, every body on the real draw kit, import and export, the page against the source, the swarm. |

```
node Otletter/app/serve.js                       # http://127.0.0.1:8127/mindspace/mindspace.html
                                                 # http://127.0.0.1:8127/mindspace/themes/original/specimen.html
node --test "Otletter/mindspace/test/*.test.js"  # 64 tests
node Otletter/mindspace/tools/build-theme.js     # after editing a theme.json
```

Like the rest of `Otletter/`, nothing here loads anything from outside `Otletter/` (HARNESS §6). The folder moves with
Ötlettér to its own home.

## The 2D view (Sík)

**D** switches between the free-floating 3D space and a plane (remembered in `mindspace-sik`; `?2d` or `#2d` in the
address starts in 2D). Ideas fly between the two layouts. The two axes:

- **left → right: time**, by when each idea was dropped in;
- **top → bottom: lineage**, upstream (the ideas it came from: fusion parents, the seed it sprouted from) to downstream.

With nothing selected, every idea is laid out by time across and by generation down (seeds on top). Click an idea and the
plane reorganises around it: it sits in the middle of the free area (left of its card), its ancestors on the rows above,
its descendants on the rows below, its siblings and the ideas that share words with it on its own row, earlier ones to
the left and later ones to the right. Everything unrelated settles small and faint on a time rail along the bottom.
Escape (closing the card) returns to the overview. The page asks the bus `MindSpaceHook.place(o, p, view)` for each
idea; while Sík is off nothing answers and the 3D projection stands.
