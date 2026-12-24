# board-check: check an ESP board's wiring before power

Reads a board as a list of parts and wires, and looks for mistakes in every switch and supply state.
Parts A to E of `docs/esp-emulator/PLAN.md`. Offline, Node only; ngspice is optional.

**A pass means the drawing passes these rules. It does not mean the built board is safe.** Always read "Could not check",
the assumptions and the "part data still draft" line, and go through the meter sheet before the first power.

```bash
node cli.js list                       # boards and parts
node cli.js check sand-pet             # findings; exit 0 pass, 1 warnings, 2 stop, 3 unreadable
node cli.js states sand-pet            # one line per switch, supply and button state
node cli.js trace sand-pet 3V3 [state] # where a net gets its voltage
node cli.js meter sand-pet             # what to measure, before and after power
node cli.js draw sand-pet block --out board.svg     # or: pins (Markdown table)
npm ci --ignore-scripts                # optional: ngspice (43 MB), only for circuit_run
node --test test/*.test.js
```

## Files

- `boards/<name>.netlist.json` (`vrg-netlist` v1): parts, nets, what each pin does (`pinSetup`), and `assume` for numbers nobody has measured, each with a reason.
- `parts/<id>.json` (`vrg-part` v1): pins, limits and their source. An unknown number is `null` and is then reported as "could not check".
  `status` stays `draft` until a person has compared it with the datasheet.
- `mcp.js`: the MCP server `vrg-board`, on `shared/mcp-stdio.js`. Only `net_edit` with `write: true` writes, and only in `boards/`.

## What it finds

Shorts and joined supplies; missing power, ground or wires; too high or too low voltage; two outputs on one wire; too much pin, light or
supply current; floating inputs; reserved and boot pins; wrong wake-up pins; I2C address and pull-ups; swapped signals; missing capacitors.
The tests break the example board in 37 ways and expect the right rule to speak each time.

## What it does not find

- Differences between the drawing and the soldered board.
- Noise, inrush, supply dips (except the simple sub-circuits in `circuit_run`), radio, timing, firmware.
- Heat, also in the regulator and the transistor.
- Whether a capacitor is large enough or close enough, or the reset delay on EN is right.
- Two buttons held at once (each is tried alone), and more than 12 supplies and switches in full (it says so when it checks only a part).

## Choices made without asking (the careful option each time)

1. Own folder; the Board Console is untouched.
2. The `sand-pet` board is an **example** made from Tower's description. Grain's hardware plan was not there yet. Do not build from it.
3. All part data is `draft`. AO3400, Schottky, LED, USB and Li-ion numbers are general knowledge, not read from a datasheet.
4. GPIO current limit 20 mA: our own rule, the S3 datasheet gives no absolute one.
5. Not registered in `.mcp.json`: that file starts programs in every session, so it waits for the Founder's yes. The entry would be
   `"vrg-board": { "command": "node", "args": ["Firmware/board-check/mcp.js"] }`.
6. Not in the START menu or the catalog: it has no page yet.
7. The chip emulator (plan part F, esp32sim) is not here: it needs a trial on the Windows PC first.
