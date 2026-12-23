# Fly brain data and code: licence terms as read (2026-12-23)

Asked by the Founder: verify the licence texts for the fly brain data. The use is personal.

**Result:** personal, unpaid use is allowed for all three data sets and all three code repositories. Conditions apply
only when something is shared with other people: credit always, and for FlyWire data no use aimed at money.

## How each text was read

- **Data pages and Creative Commons legal code:** the pages' own text, through a fetch service's stored copies (dated
  2026-10-17 to 2026-12-22). The hosts themselves are blocked from this cloud session, so the live pages were not opened.
- **Code licences:** the `LICENSE` file of each repository, read directly from GitHub (`main` branch) on 2026-12-23.

## Data

| Data set | Its own words | Where | Personal use | When shared |
|---|---|---|---|---|
| FlyWire, female brain (FAFB v783) | "FlyWire's public release data is made available under license CC BY-NC 4.0" | `flywire.ai/guidelines` | Yes | Credit, and non-commercial only |
| Male CNS v1.0 (brain and nerve cord) | "The Male CNS dataset is licensed under CC-BY." (the link goes to CC BY 4.0) | `male-cns.janelia.org`, home and download pages | Yes | Credit |
| BANC v888 (female brain and nerve cord), publication version 3.0 | "License/Data Use Agreement: CC BY 4.0" | Harvard Dataverse, doi:10.7910/DVN/7WTH1N | Yes | Credit |

What the licence texts say (CC BY-NC 4.0 and CC BY 4.0 legal code):

- **Non-commercial** is defined as "not primarily intended for or directed towards commercial advantage or monetary
  compensation". A private pet on one's own devices is inside that.
- **The conditions are tied to sharing.** Section 3(a) starts "If You Share the Licensed Material (including in modified
  form), You must": keep the creators' names, a notice of the licence, a link to the source where practicable, and say
  if it was modified. Using the data privately triggers none of this.
- **Adapted material** (a reduced circuit taken from the data is one) may be made and shared under both licences; under
  BY-NC "for NonCommercial purposes only".

Notes:

- The FlyWire terms of service (version 1.5, effective 2021-09-16) add no further limit on using the data. They govern
  the site and accounts, and say contributors' edits are released under CC BY-NC 4.0. Their "FlyWire Principles" page
  was not read. Downloading from Codex needs a Google sign-in.
- The BANC Dataverse record lists 277 restricted files that need an access request. Which files these are was not checked.
- BANC is also served through FlyWire Codex. The licence shown there for BANC was not checked; take the Dataverse copy
  if CC BY matters.

## Code

| Repository | `LICENSE` file says | Copyright line |
|---|---|---|
| `philshiu/Drosophila_brain_model` (whole-brain model) | MIT | 2023 Philip Shiu and Nico Spiller |
| `NeLy-EPFL/flygym` (NeuroMechFly body) | Apache 2.0 | 2023-2026 The NeuroMechFly v2 Authors |
| `TuragaLab/flybody` (body model) | Apache 2.0 | the template line is unfilled |

The whole-brain model's code is MIT, but the connectivity tables it runs on come from FlyWire, so the non-commercial
term follows that data. Which files in the repository carry it was not checked.

## What this means for the pet

- **Personal use:** any of the three data sets can be used. FlyWire is no longer a reason to avoid the female brain.
- **If the built page is ever given to someone else** with a circuit from this data inside it: add a credit line (data
  set, authors, licence, link, "modified"). With FlyWire-derived data it must also stay free of charge.
- **If it could ever be sold or become part of a paid product:** build on the male CNS or BANC from the start, so the
  data never has to be swapped.
- Copied code keeps its notice (MIT, Apache 2.0), as the repository rules already say.

This is a reading of the licence texts, not legal advice.
