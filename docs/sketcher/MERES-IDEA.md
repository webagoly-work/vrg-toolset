# VRG Sketcher — Mérés front (idea, 2026-12-15)

*Status: idea, not a work package yet. Recorded from the Founder's message of 2026-12-15 (the Metrel MI 3102 BT
research, artifact in `Archive/`).*

## The Founder's idea

Metrel's touchscreen tester (the "XD" line, MI 3155 EurotestXD) ties measurements to a floor plan on the instrument's
own screen. That is roughly what the VRG Sketcher + Planner already are, without being sharpened for it. So:

> Note and keep the **measurement points**, saveable. Two people go: one measures with the instrument, the other follows
> with the phone, marking the measurement points and the results — our own app filling in the XD's extra functions.

## How it would sit in the Sketcher

- **A new front, Mérés** (own symbol and colour in `Sketcher/catalog/fieldkit.json` `fronts`), switchable by D-90 like
  every Sketcher feature.
- **One record per measurement**, self-standing like every capture (README §1, rule 1):
  `measurements: [{id M…, at, kind, point?, room?, circuit?, board?, values{}, limit?, verdict, instrument?, note}]`
  — `kind` from a catalog list (folytonosság R_PE, szigetelési ellenállás R_iso, hurokimpedancia Z_s / Z_i, ÁVK
  t_Δ / I_Δ / U_c, földelési ellenállás R_E, fázissorrend, feszültség); `limit` computed from the circuit (protective
  device, cross-section, length) where the sketch knows it; `verdict` derived (megfelel / nem felel meg / nincs határ).
- **Links are optional and may come late**: a result entered before its point exists is valid; the point (socket,
  luminaire, board, earth electrode) is tapped later.
- **Nyitott szálak** gains "points with no measurement" and "measurements outside the limit".
- **Two people, two phones** (the TEST-2PHONES pattern): A carries the instrument and calls out the values, B marks
  the point on the sketch and types or dictates them; or the instrument's Bluetooth export is imported afterwards and
  matched to the points by order and time.
- **Output**: the measurements table into the Felmérési / mérési jegyzőkönyv (M50/M54 report), and a floor-plan view
  with each point coloured by verdict.

## Open questions (to ask before a WP)

1. Typed / dictated values only, or also import from the instrument (Metrel ES Manager export, CSV/XML)?
2. Which report format is the target (MSZ HD 60364-6 mérési jegyzőkönyv layout)?
3. Do both phones edit the same survey live (relay), or does B's phone merge into A's afterwards?
