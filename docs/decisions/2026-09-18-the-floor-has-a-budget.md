---
kind: decision
title: The floor has a budget, and a body over the void falls and never lands
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes:
superseded-by:
source:
  - src/render/puppet.ts
  - src/config/render.ts
---

# The floor has a budget, and a body over the void falls and never lands

**Decision.** A faded corpse sinks into the road and is drawn no more, never
more than `corpseKeep` at once. A body over the void falls under gravity and
is shed as pixels, whole and without a stain. Lives in
[bodies](../systems/render-bodies.md).

**Why.** A tide puts a hundred bodies on a board, and ninety-six corpses in the
depth pass is a hard board's cost spent on a floor nobody reads; a shrinking
body reads as a thing happening, a sinking one does not. The terrace's rule put
a Lodge body six units down in half a second, lying on a floor that is not drawn.

**Not taken.**
- A smaller corpse ring in the sim (it is replay state); fading alone (still two draws a frame).
- A landing on the grid far below; white pixels (the stars are white).
