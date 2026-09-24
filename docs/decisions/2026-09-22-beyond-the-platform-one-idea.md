---
kind: decision
title: Beyond the platform is one idea — the last place the simulation still renders
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/beyond.ts
  - src/render/sacred.ts
  - src/render/penrose.ts
  - src/render/stars.ts
  - src/config/render.ts
---

# Beyond the platform is one idea — the last place the simulation still renders

**Decision.** Past the rail the world comes apart, told as a gradient
from the lane outward, MIRRORED about the lane, in ONE palette (the
lodge's marble for what is rendered, one cyan for what is not; the
violet kept to the sky, the gold to the torches): a shelf of Penrose
rhombs solid, then flickering, then edges, then void, its frontier
pushed by scans and drawn in by the siege; a colonnade solid to where
each column's render stops; Penrose's triangle on the last pair;
Metatron's Cube and the grid beneath. The stars are a shell of points
laid out from the camera; the planet a wireframe.

**Why.** The first pass put six unrelated pieces in the void — nested
solids, two Penrose islands, a lone triangle, the grid, the Cube — each
its own colour, motion and scale, placed by eye; the user loved each and
called the whole "a bunch of random things floating around". One idea,
chosen by the user from four, with the lane keeping the strongest
contrast (the squint test). A textured sky quad was a grey smear and a
floor of points read as a dozen stars; a planet placed as a direction
landed three frames off the edge.

**Not taken.** The six pieces. Any second colour for what is not
rendered. A faster wheel (in a frame 13° across, anything faster is a
pan).

**Consequences.** A fat line's side is eye × dir; no material may name
`uHaze`; outlines sink to one plane; the triangle's darkest face stays
lighter than the night; a phone sees none of it; `test/beyond.test.ts`
holds the geometry. Lives in [the set](../systems/render-set.md).
