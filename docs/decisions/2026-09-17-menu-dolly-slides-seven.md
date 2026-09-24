---
kind: decision
title: The menu dolly slides seven units down-lane under Tonight
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/config/render.ts
  - src/render/stage.ts
  - src/main.ts
---

# The menu dolly slides seven units down-lane under Tonight

**Decision.** While Tonight is the current screen the camera slides
`render.camera.menu.slide` (7) units down the lane — a translation, never
a turn — easing in at 1.2/s and home at 5/s the moment play is next.

**Why.** What shows through Tonight's scrim should be the mid-lane's lamps
and wrecks rather than the fogged corridor. Re-measured on 2026-09-20 when
the hero card grew to most of the screen: swept at 0 · 3 · 5 · 7 · 10 · 14
· 20, 0 put the murk's own edge across the top third as a flat band, 5 to
10 filled the card with lane, lamps and facades, 14 brought the sandbag
line to the foot, and 20 — which shipped for an afternoon — drew the end
of the set as a hard horizontal edge mid-card with nothing under it. Seven
is the middle of the good band. The deck of 2026-09-23 made the street the
ground under the whole page and left the number where it was.

**Not taken.** A bigger slide for a bigger card (the slide pulls the eye
back over the near end; past the checkpoint the set simply stops). A dolly
in play (a menu is not a rally; the punch-in stays the one move in play).

**Consequences.** The thumb's mapping has to be settled before a serve
matters, which is what `out` 5/s buys. Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
