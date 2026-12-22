# Ötlettér (frozen here)

**This copy is frozen.** Ötlettér has moved out of the Planner repo (the Founder's decisions of 2026-12-22,
[`docs/otlettar/HARNESS.md`](../docs/otlettar/HARNESS.md) §9–§10):

- **Home: the `hex-tech` repo**, folder `Otletter/`: the main address of the project and the only source of truth.
  As of 2026-12-22 hex-tech is still to be created by the Founder, so it does not hold the code yet.
- **Until then, and afterwards as the admin backup: [`webagoly-work/tech-service`](https://github.com/webagoly-work/tech-service),
  folder `Otletter/`**, at `main` **6319e24** ("Merge dn/orca: Ötlettér wave 2026-12-19"), with the whole Ötlettér wave
  (the Tér shell, engine, words, face, bodies, forks). The sync will run one way only: hex-tech → tech-service.

Ötlettér changes land there, not here. Nothing in this folder is developed further.

## What stays here, and why

| Path | Why it stays |
|---|---|
| `timeline/` | The VRG idea timeline: VRG content, so it stays in the Planner repo (HARNESS §6, §9). |
| `mindspace/` | **MindSpace**, our workline copy of the prototype, stays until it has a confirmed home where its 64 tests pass (the Founder, 2026-12-22). See [`mindspace/README.md`](mindspace/README.md). |
| `legacy/otletter.html` | The original prototype. MindSpace's `Original` theme reads it as its source. |
| `core/` | The store (`otlettar-core.js`, format `vrg-otlettar` v1) and its tests. MindSpace and `serve.js` load it. |
| `app/serve.js`, `app/js/registry.js`, `app/js/draw-kit.js`, `app/bodies/prototype.js`, `app/fonts/` | Only what MindSpace loads and the local server that serves it. The rest of the Tér (`app/`) is in tech-service. |

```
node Otletter/app/serve.js                            # http://127.0.0.1:8127/mindspace/mindspace.html
node --test "Otletter/mindspace/test/*.test.js"       # MindSpace: 64 tests
node --test "Otletter/core/test/*.test.js"            # the store: 20 tests
```

When MindSpace has moved, a later Tower step can delete everything here except `timeline/` and this README.
