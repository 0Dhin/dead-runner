---
kind: log
title: The Last Lodge — the temple, the fall and the void
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/config/scenes.ts
  - src/render/stars.ts
  - src/render/beyond.ts
  - src/render/puppet.ts
  - src/config/render.ts
---

# The Last Lodge — the temple, the fall and the void

The third place is a platform in space, and it cost the scene row three
fields: a sky of its own that never moves (one frame, rate 0), a
`ground.drop` on both sides with `void`, and `stars`. The stars are
points on a shell laid out FROM THE CAMERA — the frame is 13° across on a
phone, so the planet, the band and a meteor's birth are points of the
frame unprojected, never directions (a planet at a direction landed
three frames off the edge); a textured quad was a grey smear and a floor
of points a dozen stars. The backdrop hides while they show. The
torchères are real fires in the lightmap's flickering group, which makes
a fire-lamped place breathe instead of stutter, with flames from a
sprite pool of the set's own so a torch burns under a screen. The floor
is marble, polished (0.07 at a power of 220; 0.5 at 40 blew it white),
with no inlay — an eye on the apron and a hexagram mid-lane were laid
and taken up the same evening on the user's call. The pillars stand ON
the platform and are Doric, because height on this camera is screen
height and six-unit globes sat under the score.

A BODY OVER THE EDGE: the terrace's rule dropped a body six units in
half a second onto a floor that is not drawn — "they fall for a little
bit and then land in the air" — so with `drop.void` it goes over the
rail at its feet, falls under gravity drifting out and tumbling, and is
shed as pixels ([decision](../decisions/2026-09-22-a-body-over-the-edge-never-lands.md)).

BEYOND THE PLATFORM: the first pass put six unrelated pieces in the void
and the user called the whole "a bunch of random things floating
around", loving each; rebuilt as ONE IDEA chosen from four — the last
place the simulation still renders, a gradient from the lane outward in
one palette, mirrored — the shelf, the colonnade, the triangle, the
Cube, the grid ([decision](../decisions/2026-09-22-beyond-the-platform-one-idea.md)).
What it taught: a fat line's side is eye × dir (dir × eye culls every
quad); no material may name a uniform `uHaze` (it poisoned the game's
haze); custom shaders take the deep haze by `hazeLaw`; the triangle's
beams overlap a hair and its darkest face stays lighter than the night
or it reads as a chevron. The user loved it. A phone sees none of it.

The system is [the set](../systems/render-set.md); the siege it is for
is [the Lodge and the siege](../systems/lodge-and-siege.md).
