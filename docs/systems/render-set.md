---
kind: system
title: The set — scenes and the dressing
status: current
updated: 2026-10-06
verified: 15404132da
source:
  - src/render/set/dress.ts
  - src/render/set/props.ts
  - src/render/set/scenery.ts
  - src/render/set/ground.ts
  - src/render/set/grow.ts
  - src/render/set/life.ts
  - src/render/set/react.ts
  - src/render/stars.ts
  - src/render/beyond.ts
---

# The set — scenes and the dressing

A scene changes the SET, never the game: `CONFIG.scenes` is a row per
place, an encounter names one, and `render/set/` dresses it from the
board's own `Prng` into instanced meshes built once at `pools` sizes. The
arena, the camera, the paddle, the ball, the sill and the breach line are
the same in every scene. Nothing dressed may stand where the ball flies or
the horde walks, with one exception — the BOARD's own hazards, stood from
the same rows the sim collides with. A face toward the lane is near
edge-on from a camera looking straight up it, so the walls are a
BARRICADE LINE of pieces with visible tops, and the street ends at a
JUNCTION so the road is never seen running out. Halloway Street is an
evacuation corridor cordoned down the lane, and every prop serves that
story ([decision](../decisions/2026-09-13-a-scene-changes-the-set-never-the-game.md)).

## The shape

- **A scene row** (`SceneDef`): the player's words; `lane`, the place's ONE
  rule of play ([night and board](night-and-board.md)); `horde`; `ground`
  (colours, widths, `drop` — a flank's depth and whether it is a `void` —
  `polish`, the grains, the road's `macro`); `lamp`; `stains`; `life`;
  `litter`; `mist`; a `backlight`; an optional `sky`; `stars`; `beyond`;
  and `dress`, the rules. Four rows: Halloway Street, the Park, the Last
  Lodge, the Car Park.
- **The dresser** (`dress.ts`, `props.ts`) walks the rules into a
  `Dressing` of typed arrays — every box's position, size, quaternion,
  colour, flap, which mesh it is drawn in, its shape (taper, bevel,
  surface), a limb's two weld turns, its lamp light and direction. Eight rule kinds:
  `place` (optionally FACING a sim point — a bench faces something),
  `repeat`, `line` (the barricade, with what lies in its gap and runs along
  its trip), `treeline`, `scatter`, `cluster`, `facade` (the fronts behind
  the pavement, mostly roof from this camera, windows only on the face
  toward the paddle; each ROOF sunk inside a coping frame, so from above it
  is a lit frame round a dark field and two roofs never run together;
  `base` stands them below the road — the city under the Car Park's
  parapet) and
  `crossing` (the junction's fronts across the lane). A `PropDef` may
  `flee` (nosed toward the player), `topple`, lean, `wear` (worn dashes),
  `react` or name its `finish`; a `PropBox` may `roll`, `spin`, `flap`,
  `taper`, be `round`, be a limb (`bark`) or name its own `finish`.
  `boxBounds` is how a test reads a footprint. `Dressing.pieces` records
  every piece that ANSWERS the ball.
- **Hazards stood from the sim's rows**: the wreck's circles proud of its
  nose, planks across a gap that `view.ts` knocks down off `Sim.gapHp` —
  the one piece of the set that changes mid-board — the barricade broken
  across it and amber lamps blinking at the lips. Mid-lane props are LOW,
  because the sight test reads the ball's brightest pixel on every side of
  every hazard ([decision](../decisions/2026-09-16-hazards-stood-from-the-sims-rows.md)).
  The one tall thing in a lane is a lamp MAST (`PropDef.light`: a real
  light wherever a hazard row stands it, and no stain under it), a pole a
  hair wide on a low collar that the sight test measured clean
  ([decision](../decisions/2026-09-26-the-car-park-is-the-top-deck.md)).
- **The set is shaped as the bodies are** ([decision](../decisions/2026-09-26-the-set-is-shaped-as-the-bodies-are.md)):
  every box is the shaped box ([bodies](render-bodies.md)), bevelled by its
  FINISH (`set.finish`, a prop's or a box's own, else a leaf's clump or
  `hard`): `rel` of its thinnest side at most `max`, so a board keeps a
  crisp edge and a roof's reads from this camera, and shaded flat, round as
  cloth or round as a clump (`set.round`). A box or a cylinder may TAPER: a
  bandstand's roof is a cone, a fountain's bowls and a brazier's flare, a
  column narrows as it rises, a post runs thin. A clump is drawn
  `finish.leaf.grow` times its box, and the box is still its footprint, so
  the dresser lays out the same set.
- **The scenery** (`scenery.ts`): one InstancedMesh of shaped boxes, one
  of unit CYLINDERS for anything `round` (tapered, never bevelled) and one
  of a tree's LIMBS, welded, since the shape, the welds and the foliage are
  one vertex attribute more than WebGL2 has ([light](render-light.md)); a
  mesh is drawn only where a board has one — a round thing built of squares
  was a star, a cog from above
  ([decision](../decisions/2026-09-18-the-park-is-dressed-for-this-camera.md)).
  `show(enc)` dresses and bakes the lamp map; `glow()` lights the boxes near
  a ball; `air()` is the wind's gust for the sound; `sweep` winds the dawn.
  The wind GUSTS on two incommensurate sines, deterministic.
- **The ground** (`ground.ts`, `GrainDef`): a grain tile per surface (noise,
  a hue, a streak along the lane, mown stripes, a checker and its marble),
  and the road is TWO MAPS — the tile, grit only, times a composed macro
  layer over the whole street, because a tile can carry texture but never
  composition. Nothing on the road may read as a THING
  ([decision](../decisions/2026-09-13-a-scene-changes-the-set-never-the-game.md)). The ground
  has a HEIGHT PER SIDE (`groundHeightAt`): everything on a flank asks that
  one function.
- **Trees are grown** (`grow.ts`), and a crown counts as a FOOTPRINT
  however high it sits ([decision](../decisions/2026-09-18-the-park-is-dressed-for-this-camera.md)).
  A limb tapers from its base's radius to its tip's and is WELDED to the
  limb it carries on into, as a knee is; a side branch sinks into its parent
  as a collar. Each limb's frame is its parent's, swung the shortest way
  onto its own line (`PropBox.spin`), so a chain never twists and a weld
  closes the bend alone. A struck tree rustles its crown; its limbs never
  move.
- **Life** (`life.ts`): rats on the inner pavement edge of the far half,
  bats in the dark hours, crows on the barricade, steam, two lit windows.
  Nothing collides or writes back, nothing borrows a drop's motion
  signature, and what life reads is the balls' light — a glow bolts a
  rat, a blow flushes the crows — and the horde's first `enter`: the
  place's `life.rush` rats boil out of the far end and stream down the
  kerbs, most down the one that body came in on, in bursts between
  freezes with the head up, a few cutting across the lane, each diving
  under something before the shield or running on past it. A rat is seven
  boxes — rump, chest, a wedge head with a snout and ears, a tail in two
  that whips — scurrying with a bob and a zigzag the head leans against;
  the rush's are a little bigger and warmer than the pavement's, so the
  phone sees them on the asphalt and sees rats.
- **The set answers the ball** (`react.ts`): a hazard struck is its own
  event and a wall is what stands there. Per piece, a SPRING about its foot
  away from the blow, a THROW of debris, a LIGHT, a BLINK (a car's
  indicators, the headlights while the alarm wails), a RUSTLE, a PULSE, a
  FLUSH and a VOICE; the planner plays each surface's material
  (`PROP_VOICES`). The wreck's alarm itself is the sim's ([horde](horde.md));
  everything here is presentation
  ([decision](../decisions/2026-09-22-the-set-answers-the-ball.md)).
- **The temple's void** (`stars.ts`, `beyond.ts`, `sacred.ts`,
  `penrose.ts`): STARS on a shell laid out FROM THE CAMERA (points of the
  frame unprojected, never directions — the frame is 13° across on a
  phone); BEYOND the platform, one idea told as a gradient from the lane
  outward, mirrored about it — the last place the simulation still
  renders: a shelf of Penrose rhombs coming apart, a colonnade, Penrose's
  triangle by the porch, Metatron's Cube, the grid below
  ([decision](../decisions/2026-09-22-beyond-the-platform-one-idea.md),
  [the fall](../decisions/2026-09-18-the-floor-has-a-budget.md)).
  The torchères are real fires from a sprite pool of the set's own, so a
  torch burns on under a screen. A phone sees none of the void.
- **The Car Park is the top deck** (`carpark`): this camera sits above a
  slab, so there is no ceiling. The aisle is the lane and cars nosed in to
  it are the line (`parked`: the car's boxes turned ACROSS the lane with
  the bay's paint and wheel stop, one piece, so the line rule's inner face
  is a nose); the walkway's masts are real lights and two more stand in the
  lane as the place's rule; the deck ends at a parapet with the city
  standing twelve below it (`facade.base`) and across the far end; the
  horde comes up between the ramp's walls past the stair drum
  ([decision](../decisions/2026-09-26-the-car-park-is-the-top-deck.md)).
  A parked car is four lenses, which is what `pools.lit` is sized for.

## The rules it keeps

- `test/dress.test.ts`: nothing stands in the lane, over the ball or in the
  horde's way; the barricade is flush and continuous; the sprite shadow
  follows the lamps; the same street for the same seed; every board fits
  its pools, the limbs theirs.
- `test/grow.test.ts`: a tree's budget, foot, spread and crown; every limb
  runs thin; every weld's two faces lie on one plane, and no limb twists
  from its parent.
- `test/hazard.test.ts`: no slice of the lane is sealed; a mid-lane prop
  stays low; the calibration boards are clean; the barricade breaks exactly
  where the gap is.
- `test/park.test.ts`: the garden below the path and the lawn above; the
  steps go down; the same park for the same seed.
- `test/illuminati.test.ts`: both edges the void; the floor clean but for
  the flat margin; the torchères are fires.
- `test/beyond.test.ts`: the solids, the Cube, the tiling its own
  reflection across the lane.
- `test/carpark.test.ts`: nothing but the board's hazards in the aisle; the
  cars flush and continuous; both masts real lights; the deck inside its
  pools.
- The sight test (`npm run shots`, `hazard-sight`, `deck-sight`). A reaction is a tenth
  of a second: prove it with a cropped frame sequence, never a still.

## See also

- Decisions: [the set is shaped as the bodies are](../decisions/2026-09-26-the-set-is-shaped-as-the-bodies-are.md) ·
  [the junction](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md) ·
  [the playground is gone](../decisions/2026-09-18-the-park-is-dressed-for-this-camera.md) ·
  [a crowd is bodies on the board](../decisions/2026-09-18-a-difficulty-is-zombies.md) ·
  [a pool sits under its head](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)
- Log: [the painterly and road pass](../log/2026-09-17-painterly-and-road-pass.md) ·
  [the Park and the placement pass](../log/2026-09-18-park-and-placement-pass.md) ·
  [the sprites and the dumpster](../log/2026-09-20-sprites-and-the-roads-shadow.md) ·
  [the set answers](../log/2026-09-22-set-answers-the-ball.md) ·
  [the Lodge's void](../log/2026-09-22-lodge-void.md) ·
  [the shaped set](../log/2026-09-26-the-shaped-set.md)
