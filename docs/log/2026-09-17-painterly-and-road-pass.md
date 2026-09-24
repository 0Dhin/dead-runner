---
kind: log
title: The painterly pass, the road pass, and the street breathes
status: current
updated: 2026-09-24
date: 2026-09-17
source:
  - src/render/cel.ts
  - src/render/set/ground.ts
  - src/render/set/life.ts
  - src/render/set/props.ts
---

# The painterly pass, the road pass, and the street breathes

**The painterly pass.** The toon ramp's dark end took the hour's shadow
hue, blending to white at full light, and everything cel-lit began to
GROUND over its last half-unit — both off the sky table that already
existed, both free ([decision](../decisions/2026-09-17-the-shade-has-a-hue.md)).

**The road pass.** The road had read as factory-fresh paint on a ruined
street. A `streak` grain term stretched along the lane, the grit and
flecks crisped at 512-texel tiles (256 magnified to mush in the near
field), the wheel-track and gutter decals darkened until they could be
seen, and the centre dashes WORN per board (`PropDef.wear`: some short,
some dim, some gone). Then the road became TWO MAPS: a composed,
non-repeating MACRO layer baked once over the whole street
(`roadMacroTexture` — warm and cool washes, pour zones, the wheels' worn
bands, kerb grime, a handful of cracks walked down the lane by a Prng,
near-parallel because diagonal cracks read as skids) times the grain
tile, which carries grit only since. The tile alone was judged twice and
lost twice: a tile can carry texture but never composition. Tar hairline
props and repaving-patch props were tried on the road and cut — a
cel-lit box on the Lambert road cannot hold a near-road value across
every hour, and anything on the road that reads as a THING fails
([decision](../decisions/2026-09-17-the-road-stays-plain.md)).

**The street breathes.** `render/set/life.ts`: rats of three boxes that
sit up and dash with a dart-stop-dart hitch along the inner pavement
edge of the far half (measured: the gutter is where the barricade stands,
so a gutter rat played to sandbags, and the phone's converging frame
keeps no near pavement); a loose flight of bats in the dark hours only,
banking into their own turns, wings beating asymmetric; steam leaning
down-wind off the grates; two windows still lit on the fronts, one
television-blue on the flicker and one kitchen-warm and steady. Nothing
collides or writes back, nothing borrows a drop's motion signature, and
the one thing life reads from play is the balls' own light — a glow
within `rats.fear` bolts a rat. Two draws.

The systems: [light](../systems/render-light.md), [the set](../systems/render-set.md).
