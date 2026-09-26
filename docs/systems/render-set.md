---
kind: system
title: The set — scenes and the dressing
status: current
updated: 2026-09-25
verified: f1c6b042c6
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
  and `dress`, the rules. Three rows: Halloway Street, the Park, the Last
  Lodge.
- **The dresser** (`dress.ts`, `props.ts`) walks the rules into a
  `Dressing` of typed arrays — every box's position, size, quaternion,
  colour, flap, round flag, lamp light and direction. Eight rule kinds:
  `place` (optionally FACING a sim point — a bench faces something),
  `repeat`, `line` (the barricade, with what lies in its gap and runs along
  its trip), `treeline`, `scatter`, `cluster`, `facade` (the fronts behind
  the pavement, mostly roof from this camera, windows only on the face
  toward the paddle) and `crossing` (the junction's fronts across the
  lane). A `PropDef` may
  `flee` (nosed toward the player), `topple`, lean, `wear` (worn dashes) or
  `react`; a `PropBox` may `roll`, `flap` or be `round`. `boxBounds` is how
  a test reads a footprint. `Dressing.pieces` records every piece that
  ANSWERS the ball.
- **Hazards stood from the sim's rows**: the wreck's circles proud of its
  nose, planks across a gap that `view.ts` knocks down off `Sim.gapHp` —
  the one piece of the set that changes mid-board — the barricade broken
  across it and amber lamps blinking at the lips. Mid-lane props are LOW,
  because the sight test reads the ball's brightest pixel on every side of
  every hazard ([decision](../decisions/2026-09-16-hazards-stood-from-the-sims-rows.md)).
- **The scenery** (`scenery.ts`): one InstancedMesh of unit boxes and one
  of unit CYLINDERS for anything `round`, drawn only where a board has one
  — a round thing built of squares was a star, a cog from above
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
- **Life** (`life.ts`): rats on the inner pavement edge of the far half,
  bats in the dark hours, crows on the barricade, steam, two lit windows.
  Nothing collides or writes back, nothing borrows a drop's motion
  signature, and the one thing life reads is the balls' light — a glow
  bolts a rat, a blow flushes the crows.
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

## The rules it keeps

- `test/dress.test.ts`: nothing stands in the lane, over the ball or in the
  horde's way; the barricade is flush and continuous; the sprite shadow
  follows the lamps; the same street for the same seed; every board fits
  its pools.
- `test/hazard.test.ts`: no slice of the lane is sealed; a mid-lane prop
  stays low; the calibration boards are clean; the barricade breaks exactly
  where the gap is.
- `test/park.test.ts`: the garden below the path and the lawn above; the
  steps go down; the same park for the same seed.
- `test/illuminati.test.ts`: both edges the void; the floor clean but for
  the flat margin; the torchères are fires.
- `test/beyond.test.ts`: the solids, the Cube, the tiling its own
  reflection across the lane.
- The sight test (`npm run shots`, `hazard-sight`). A reaction is a tenth
  of a second: prove it with a cropped frame sequence, never a still.

## See also

- Decisions: [the junction](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md) ·
  [the playground is gone](../decisions/2026-09-18-the-park-is-dressed-for-this-camera.md) ·
  [a crowd is bodies on the board](../decisions/2026-09-18-a-difficulty-is-zombies.md) ·
  [a pool sits under its head](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)
- Log: [the painterly and road pass](../log/2026-09-17-painterly-and-road-pass.md) ·
  [the Park and the placement pass](../log/2026-09-18-park-and-placement-pass.md) ·
  [the sprites and the dumpster](../log/2026-09-20-sprites-and-the-roads-shadow.md) ·
  [the set answers](../log/2026-09-22-set-answers-the-ball.md) ·
  [the Lodge's void](../log/2026-09-22-lodge-void.md)
