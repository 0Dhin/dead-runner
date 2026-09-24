---
kind: log
title: The sprites, and the road's shadow
status: current
updated: 2026-09-24
date: 2026-09-20
source:
  - src/render/vfx.ts
  - src/render/fx.ts
  - src/config/vfx.ts
  - src/render/set/props.ts
---

# The sprites, and the road's shadow

**Two passes in one day.** The Wildfire took open flame, and the game had
no soft things. Pass one built two sprite pools (energy, matter), two
pools of marks on the road, an atlas of eight cells drawn at boot, and
soft radial gradients — and on a phone still a lick was a dot behind the
ball and smoke was fog (a lick at 0.26–0.48 s and 0.24–0.42 units read
as a dot at 860 px across; at 0.4–0.7 s and 0.3–0.55 units it read as a
tail of flame; about seventy alive at cap pace of a 640 pool). Pass two,
the same day, drew them the way Breath of the Wild does: coverage, core
and erosion cells, flat tones (three for light, two for stuff), erosion
eating from the thin edges in (0.55 kept a smoke puff a round bubble;
0.72 shipped), stretch along the motion, a pop, an aspect, a star and a
ray cell, the blast staged in three fast beats and two slow ones, smoke
born warm (a dark blob was nothing; a fifth to white was bubbles)
([decision](../decisions/2026-09-20-sprites-from-two-pools.md)). The
wake spawns by distance in flight and time at rest; the view dresses a
body that is alight or chilled; a burning body lights itself and lays a
pool. The Ember's glow went from orange-red to GOLD so a hot coal and a
fire read apart in the fog.

**The four new rows' weather** (the 20th into the 21st): `ring` for the
Void's inward motes, `streak` for the Arc's bolt, and a sigil pool of its
own. A probe found the bolt alive a tenth and gone before the 240 ms
shutter — 52 spawned, 1.0 at the target — so it lives a fifth now and
its sparks nearly half ([decision](../decisions/2026-09-21-a-still-cannot-see-a-tenth.md)).

**The road's shadow, and the dumpster.** The same day the tipped
dumpster went upright and low: it had lain on its side with its wheels
in the air, and from a camera looking straight down a box with its
wheels up read as UPSIDE DOWN, not shoved over — so it stands on its
wheels at 0.69 with its lids thrown back flat, under the sight test's
0.75. The roundabout went the same day for the same lesson: kept because
it was flat and round, which this camera reads best, it read from
straight above as a Ferris wheel lying in the garden
([decision](../decisions/2026-09-18-the-playground-is-gone.md)). And
the park's round things were counted rather than recited — 24, the
bandstand's 15 and the fountain's 9.

The systems: [the ball](../systems/render-ball-and-vfx.md),
[the set](../systems/render-set.md).
