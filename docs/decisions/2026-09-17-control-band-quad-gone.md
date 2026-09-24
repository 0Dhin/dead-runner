---
kind: decision
title: The control band's quad is gone
status: rejected
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
---

# The control band's quad is gone

**Decision.** No quad lights the thumb's territory above the breach line.
`CONFIG.band.top` stays, because the sim spawns a carried drop off it.

**Why.** The band was the thumb's territory faintly lit: at 0.22 it read as
a sheet of blue film, at 0.12 as a hard edge slicing the lamp pools where
it ended. The drag is relative from anywhere, so nothing on screen needs
to say where a thumb may rest.

**Not taken.** A fainter band (the edge is the fault, not the level). A
band drawn in the road's own light (there is nothing to say).

**Consequences.** The apron under the breach line is the one band never
played in, which is where the tray went
([hud](../screens/hud.md)). Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
