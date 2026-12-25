# The foundation

The Founder's direction of 2026-12-22: a foundational software, built from the basics of computing upwards, layer by layer. Kept by
HexTower. The list below was made without looking at the codebase, on purpose; what already exists is fitted to it afterwards.

**The test of every layer:** it keeps working if everything above it disappears, and it never reaches upwards.

| # | Layer | Functions | State |
|---|---|---|---|
| 0 | **Seed** | Start from one small folder; check itself; rebuild from source offline; carry its own manual | its own devline, later |
| 1 | **Matter** | Bytes, text, numbers, units, time; a permanent ID and a fingerprint for everything | HexGround, merged 2026-12-22, corrected 2026-12-23; IDs and fingerprints stored as bytes (23 and 53) since 2026-12-23; the first real stored value freezes the form, so the Founder decides when: `Hex/ground/matter/SPEC.md`, `reports/hexground.md` |
| 2 | **Keeping** | Safe save, read, versions, undo, delete with recovery | |
| 3 | **Surviving** | Copies in several places, damage check, repair, tested restore, export to plain files | |
| 4 | **Meaning** | Items, types, links, tags; format descriptions; converting old formats | |
| 5 | **Trust** | Identity, keys, encryption, permissions, a log of who did what | |
| 6 | **Doing** | Run a task, schedule, queue, stop, resume; limits on power and memory | |
| 7 | **Connecting** | Find devices, send, sync, resolve conflicts; over a network, a cable or a USB stick | |
| 8 | **Finding** | Search, filter, sort, follow links, "what changed since" | |
| 9 | **Showing** | Text first, then lists, tables, maps, canvas; keyboard, touch, accessibility, themes | |
| 10 | **Making** | Write, draw, calculate, capture, combine; build new modules inside it | |
| 11 | **Helping** | Automation and AI, always optional and replaceable | |

Across all layers: modules can be swapped, every function also works without a screen, each part reports its health, and each has a
lighter mode for weak machines. The smallest useful core: identify, save, version, copy, verify, link, find.

## Decided by the Founder

- **Layer 0 goes lower than Windows, Linux and Android** (a system that boots by itself), as a separate devline later.
- **Until then the work goes on top of those systems, from layer 1 up.** So layers 1 and above may not assume an operating system
  where they can avoid it, and what they need from below is written down as a short list that layer 0 can later provide.
- **The ID keeps its 20 characters** (`K7QM-4TZ9-P2RX-8HVN-3WBF`), 2026-12-22. There is one form, without variants.
- **Sorting is modular**, 2026-12-22: named, versioned orders that mimic other systems (SPEC §3.4). **Every list a person reads follows Windows
  Explorer** (`hu-windows-1`; in the desktop through `ui/client/names.mjs`). `hu-1` stays the default inside the foundation; it is not what
  Windows does, as was first said. The letters keep the **Hungarian order** (cs, sz, gy are letters)
  on every device, also where Windows itself is set to English, as on this PC.

## Themes

Named by the Founder: permacomputing, modularity, future-proofing, redundancy. Read by HexTower from the Founder's rules, not confirmed
one by one: independence, local first, nothing is lost, open formats, few dependencies, one truth with many views, the person decides,
honesty about guesses, reuse. Not written by us, on HexTower's advice: encryption.
