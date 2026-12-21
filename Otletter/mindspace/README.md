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
| `themes/original/specimen.html` | The specimen: tokens, components, the file and idea bodies, a file-name try-out. |
| `features/switches.js` | The frontend / backend switches and `audit()` (`mindspace-switches` v1 in localStorage). |
| `nodes/filetypes.js` | 821 extensions → 32 categories → body and palette; `classify(name)`, `bodyOf(name)`. |
| `nodes/bodies-filetype.js` | 31 file-type bodies, family `filetype` (`ft-*`), on the Tér's draw kit. |
| `themes/oltony-hex/` | **Öltöny Hex**, our own theme, built on the VRG 2.0 Öltöny Hex board ([its README](themes/oltony-hex/README.md)): tokens, chrome, the hex kit, 32 Hex file bodies of its own, a specimen. In the page: **H**. |
| `gizmos/hooks.js` | The hook bus: gizmos register `back` / `frame` / `event` / `hides` / `tint`; the page calls one `MindSpaceHook`. |
| `gizmos/hexfx.js` | Öltöny Hex in the space: field, traces, cells, lock, callouts, chrome. Off until **H**; **Shift+H** = suit / graphite / crt. |
| `gizmos/raj.js` | Raj, the swarm. Off until **R**. Wears the suit (data dashes) while Öltöny Hex is on. |
| `tools/build-theme.js` | `theme.json` → `theme.css`. |
| `test/` | Theme against the source, switches, classifier, every body on the real draw kit. |

```
node Otletter/app/serve.js                       # http://127.0.0.1:8127/mindspace/mindspace.html
                                                 # http://127.0.0.1:8127/mindspace/themes/original/specimen.html
node --test "Otletter/mindspace/test/*.test.js"  # 21 tests
node Otletter/mindspace/tools/build-theme.js     # after editing a theme.json
```

Like the rest of `Otletter/`, nothing here loads anything from outside `Otletter/` (HARNESS §6). The folder moves with
Ötlettér to its own home.
