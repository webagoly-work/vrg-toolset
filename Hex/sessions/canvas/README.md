# Hex session canvas

A copy of `SessionCanvas/` (VRG Munkavászon, copied 2026-12-22 at `4725d039`) that will grow into Hex's own timeline panel.
The page and its model are unchanged; the original's README explains every lane. The only difference: `serve.js` listens on
**8830**, so it runs beside the original (8810).

```
node Hex/sessions/canvas/serve.js
```

It stores nothing of its own. What it draws, live or later as a replay, comes from the logs Claude Code keeps.
