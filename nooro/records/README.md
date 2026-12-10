# Nooro: the Akashic Records

The dev side under the realm: an overlay in `nooro/index.html` (key **K**, or the faint ⁂ button) that holds the
record of how Nooro is made, inside the page file itself. The idea comes from the Founder (2026-12-09), after the
Akashic Records as the Founder reads them in qntm's *Ra*.

What it holds:

- **Chronicle**: every commit that touched Nooro, with its message and the files it changed (lines added / removed).
- **Ideas**: the Codex laws and the ideas exactly as the running page holds them, with their live switch state.
- **Writings**: every Markdown file under `nooro/` (ideas, plans, media sources) and the related research notes.
- **Code**: the page's own code read live from the document (style, every shader, the main script, this overlay,
  the markup), and every script under `nooro/` (the Unreal build steps, the heightmap generator, this builder).
- **Data**: the JSON files and a census of everything above.
- **Search** across all of it, opening a hit at its line.

The page's own code is never copied into the block: it is read from the page. Everything else is written into the
page by the builder:

```
node nooro/records/build.js           # rebuild the records block in nooro/index.html
node nooro/records/build.js --check   # exit 1 when a file differs from what the page records
```

Run the build after any change under `nooro/`, then commit. The newest commit is always one step behind (the commit
that carries the rebuilt page cannot record itself); the next build picks it up. The block is
`{ "format": "nooro-records", "version": 1, … }`; the page refuses a format it does not know. To record another file,
put it under `nooro/` or add it to `EXTRA` in `build.js`.

To see it run in a real browser (the realm and every part of the overlay, also at 390 px wide, and the chroma water: 40 checks):

```
node nooro/records/verify.js                 # exit 1 when a check fails; screenshots in docs/night-review/nooro/shots
```

It serves `nooro/` on 127.0.0.1 and drives an installed Chrome or Edge headless over the DevTools protocol (plain
Node, no Playwright). It needs the GPU: on SwiftShader (`NOORO_GL=soft`) the realm draws about one frame in three
seconds. `require('./verify.js').open()` gives the same driver to one-off probes (see `docs/night-review/nooro/tools`).
