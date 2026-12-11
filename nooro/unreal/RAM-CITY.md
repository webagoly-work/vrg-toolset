# Unreal task: the city in RAM (qntm), laid over the City Sample

**Status: task, not started. Asked for by the Founder on 2026-12-09.** No rush: as much development as it needs.

## The idea

In a qntm story (most likely "Valuable Humans in Transit", the title story of *Valuable Humans in Transit and Other
Stories*, to be confirmed), an asteroid strikes a planet; an artificial being saves a copy of everything and everyone,
and holds it for a while in a temporary city in memory before sending it out. Build that city in Nooro's Unreal
project, using the city of the "Superman UE5" demo as the base.

## The base: Epic's City Sample, not the Superman demo itself

The 2022 Superman demo (Tyson Butler-Boschma) reused the city from Epic's *The Matrix Awakens*, released as the free
**City Sample** project. The demo is a packaged build and its ownership was disputed, so we take nothing from it.
The City Sample is free from Epic (Fab / the launcher), licensed for use in Unreal Engine projects, and its city is
built from modular building kits, so it can be reshaped.

## Steps

1. **Read the source.** Read the story (and the collection, if the city is elsewhere) and write down every stated or
   implied fact about the city: overall shape, size, layout, height, materials, how it is lit, how it changes, how
   long it stands. Keep notes and short quotes only, in `RAM-CITY-NOTES.md`; the text itself is not copied into the
   repo. Where the story gives no number, mark the value as ours.
2. **Turn it into a footprint.** A top-down plan plus height profile (an image or a JSON of polygons and heights) at
   real scale: the target shape.
3. **Superimpose.** Open the City Sample, and with editor Python through the MCP connection: keep, move, scale,
   stack or remove building actors and kit pieces so the city fills the target footprint and silhouette. Where the
   City Sample has no fitting piece, generate it (PCG, or simple modular meshes in the RAM-city style).
4. **Make it RAM.** A look pass for "a city held in memory": addressable grid, regular blocks, data flowing along
   streets, buildings that are being written and read; tie it to Nooro through chroma sand (the city assembling
   from grains, and in the end sent away as a signal).
5. **Bring it into Nooro:** as its own level reached from the dunes (an Access Point that opens onto it), or as a
   distant mirage. Decide when we get there.

## Feasibility and limits

- **Possible:** yes. Reshaping the City Sample by script is standard editor work; nothing here needs engine source.
- **Hardware is the limit.** Epic lists the City Sample as very demanding: Windows 10 with DirectX 12, a 12-core
  CPU and 64 GB of system RAM as minimums, an SSD, and roughly 100 GB of disk across downloads and the project. The
  home PC (GTX 1050 Ti, 16 GB RAM) cannot run it. The travel laptop may or may not: check its RAM, GPU and free disk
  first. If it falls short, a cut-down route: export only the building kits the city needs into the Nooro project,
  not the whole city.
- **Order:** after SETUP.md parts A–D (the dunes) and the chroma-sand port (P3b), so the city can be built from
  grains like everything else.
