---
kind: log
title: The sprites, and the dumpster set upright
status: current
updated: 2026-09-24
date: 2026-09-20
source:
  - src/render/vfx.ts
  - src/render/fx.ts
  - src/config/vfx.ts
  - src/render/set/props.ts
---

# The sprites, and the dumpster set upright (2026-09-20 and 21)

- **Two sprite passes in one day** (`9c3c01d`). The Wildfire took open
  flame and the game had no soft things. Pass one built two pools (energy,
  matter), two pools of marks, an atlas of eight cells baked at boot, and
  soft radial gradients — and on a phone still a lick was a dot behind the
  ball and smoke was fog. Pass two drew them the way Breath of the Wild
  does: coverage, core and erosion cells, flat tones, erosion eating from
  the thin edges in (0.55 kept a smoke puff a round bubble; 0.72 shipped),
  stretch along the motion, a staged blast, smoke born warm (a dark blob
  was nothing; a fifth to white was bubbles)
  ([decision](../decisions/2026-09-20-sprites-from-two-pools.md)). The
  Ember's glow went to gold so a hot coal and a fire read apart in the fog.
- **The four new rows' weather** (`a71b703`): the Void's inward motes, the
  Arc's bolt and a sigil pool. A probe found the bolt alive a tenth of a
  second and gone before the 240 ms shutter, so it lives a fifth
  ([decision](../decisions/2026-09-20-sprites-from-two-pools.md)).
- **The dumpster stands upright.** On its side with its wheels in the air,
  from straight above it read as upside down; it stands at 0.69, lids
  thrown back, under the sight test's 0.75. The roundabout went for the
  same lesson — it read as a Ferris wheel lying in the garden
  ([decision](../decisions/2026-09-18-the-park-is-dressed-for-this-camera.md)) — and the
  park's round things were counted rather than recited: 24.

Systems: [the ball and the vfx](../systems/render-ball-and-vfx.md),
[the set](../systems/render-set.md).
