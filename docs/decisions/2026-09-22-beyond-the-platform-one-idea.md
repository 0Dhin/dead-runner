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
  - src/render/stars.ts
---

# Beyond the platform is one idea — the last place the simulation still renders

**Decision.** Past the Lodge's rail the world comes apart as a gradient from
the lane outward, mirrored, in one palette — marble rendered, cyan not: a
Penrose shelf dissolving to void, a colonnade rendered to a line, the grid
beneath. Lives in [the set](../systems/render-set.md).

**Why.** The first pass put six unrelated pieces in the void, each its own
colour, motion and scale; the user loved each and called the whole "a bunch of
random things floating around", then chose this idea from four. The lane keeps
the strongest contrast. A planet placed as a direction landed three frames off
the edge of a 13° frame.

**Not taken.**
- The six pieces; a second colour for what is not rendered; a textured sky quad (a grey smear).
- A faster wheel (in a frame 13° across, anything faster is a pan).

**Consequences.** No material may name a uniform `uHaze`; a phone sees none of
it.
