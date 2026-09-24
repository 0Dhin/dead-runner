---
kind: system
title: The set — scenes and the dressing
status: current
updated: 2026-09-24
source:
  - src/config/scenes.ts
  - src/render/set/dress.ts
  - src/render/set/props.ts
  - src/render/set/scenery.ts
  - src/render/set/ground.ts
  - src/render/set/grow.ts
  - src/render/set/life.ts
  - src/render/set/react.ts
  - src/render/stars.ts
  - src/render/beyond.ts
  - test/dress.test.ts
  - test/park.test.ts
  - test/illuminati.test.ts
  - test/beyond.test.ts
---

# The set — scenes and the dressing

A scene changes the SET, never the game: `CONFIG.scenes` is a row per
place, an encounter names one, and `render/set/` dresses it from the
board's own `Prng` into instanced meshes built once at `pools` sizes.
The arena, the camera, the paddle, the ball, the sill and the breach
line are the same in every scene. Nothing dressed may stand where the
ball flies or the horde walks, with one exception — the BOARD's own
hazards, which the dresser stands from the same rows the sim collides
with. Every box has a quaternion. A face toward the lane is near edge-on
from a camera looking straight up it, so the walls are a BARRICADE LINE
of pieces with visible tops laid flush to the lane, and the street ends
at a JUNCTION so the road is never seen running out. The street tells a
story — an evacuation corridor cordoned down the lane — and every prop
serves it ([decision](../decisions/2026-09-13-a-scene-changes-the-set-never-the-game.md)).

## The shape

**A scene row** (`SceneDef`): `name`, `rule` and `story` (the player's
words); `lane` (the place's ONE rule of play: a gap, a trip and the
line's kinds — merged onto every board by the generator, [night and
board](night-and-board.md)); `horde` (budget, cap, pace); `ground` (the
road and pavement colours, the gutter and pavement widths and height,
`drop` — a flank's depth, its sides, and `void` — `polish`, the two
`GrainDef`s, the road's `macro`); `lamp` (colour, gain, `fire`);
`stains`; `life` (rats, bats, steam vents, crows); `litter`; `mist`; a
`backlight`; an optional `sky` of its own; `stars`; `beyond`; and
`dress`, the rules. Three rows: Halloway Street, the Park (a sunken
garden on the left, a lawn on the right, the terrace as its rule), and
the Last Lodge (a platform in space, marble, torchères, the void on both
sides).

**The dresser** (`dress.ts`, `props.ts`). `dress(scene, seed, out,
hazard)` walks the rules in order into a `Dressing` — typed arrays of
every box's position, size, quaternion (`qx..qw`), colour, flap, round
flag, lamp light and direction, and which piece each belongs to. Seven
rule kinds (`DressRule`): `place` one prop at a point, optionally
FACING a sim point (`face`, the yaw solved from it); `repeat` along a
range every so far, mirrored, with lights and flicker; `line` — the
barricade line, `kinds` drawn per side with a gap band, what lies in the
gap (`fallen`) and what runs along the trip (`trip`); `treeline`;
`scatter` on a band, optionally one `side`; `cluster` — things found
together, an anchor and what stands round it; `crossing` — the row of
fronts across the lane at the corridor's end. A `PropDef` is boxes (or
`variants`), a `crown`, a `glow`, `paints`, `flat` (may lie in the lane),
`noFoot`, `along`, `span`, `flee` (nosed toward the player), `topple`,
`wear` (the worn centre dashes), `react`. A `PropBox` may `roll`, `flap`
on the wind, or be `round`. A prop can lean (`Tilt`) or lie on its side
and is dropped until it touches the ground; `boxBounds` is how a test
reads a footprint. A `PropGlow` is a real lamp (`mode` steady, blink or
fire) whose pool sits under its head honestly
([decision](../decisions/2026-09-16-pool-hangs-under-drawn-head.md)).
`Dressing.hazardFrom` marks where the board's hazards begin;
`Dressing.pieces` records every piece that ANSWERS the ball — the props
with a `react`, the lane's line by side and span, the hazards by index.

**Hazards stood from the sim's rows** (`BoardHazard`). The board's
blocks, bars and gap are the encounter's, and the dresser stands the
same rows the sim collides with: a wreck's circles proud of its nose,
plywood planks across the gap that `view.ts` knocks down off `Sim.gapHp`
(the one piece of the set that changes mid-board), the barricade broken
across the gap with a toppled piece in the gutter, and knocked-over
amber warning lamps blinking at the lips and at a bar's open end. The
mid-lane props are purpose-built LOW, because the sight test parks the
ball on every side of every hazard and reads its brightest pixel
([decision](../decisions/2026-09-16-hazards-stood-from-the-sims-rows.md)).

**The scenery** (`scenery.ts`). One InstancedMesh of unit boxes for
everything the dresser stands (cel, casting and catching the key's
shadow, the far ones cut from the depth pass — [light](render-light.md))
and one of unit CYLINDERS (`set.roundSides`) for anything `round`, drawn
only where a board has one ([decision](../decisions/2026-09-18-a-round-thing-is-a-cylinder.md));
the ground planes with the lightmap and the grain; the mist and the
litter; the halos. `show(enc)` dresses, bakes the lamp map and the sprite
shadows, and returns the frame's `SceneLight`; `update(dt)` runs the
clock, the flicker, the wind and the litter; `glow()` lights the boxes
near a ball; `air()` is the wind's gust for the sound; `clock`, `sweep`
(the dawn winding the hour) and `cast` (`?sky=`) are the dev's and the
endings'. The wind GUSTS on two incommensurate sines, deterministic.

**The ground** (`ground.ts`, `GrainDef`). A place's road and pavement
are each a grain tile — a period, coarse and fine noise, a hue `tint`,
specks, a `streak` along the lane, `lines`, MOWN `stripes` for a lawn, a
`checker` for the temple and its `marble` (cut stones with veins through
a slow warp, faded by a mask, grout round each) — and the road is TWO
MAPS: the tile, which carries grit only, times a composed, non-repeating
MACRO layer baked once over the whole street (`roadMacroTexture`:
washes, pour zones, the wheels' worn bands, kerb grime, cracks walked
down the lane by a Prng). The ground has a HEIGHT PER SIDE
(`groundHeightAt`): everything that stands, scurries, blows or lands on
a flank asks that one function, never the pavement's height alone. The
temple's floor is polished (`ground.polish`, a highlight term on the
Lambert light) and carries no inlay
([decision](../decisions/2026-09-17-the-road-stays-plain.md)).

**Trees are grown** (`grow.ts`): a `TreeRecipe` per kind and `growTree`
off a seed, a crown counting as a FOOTPRINT however high it sits
([decision](../decisions/2026-09-18-a-crown-is-a-footprint.md)).

**Life** (`life.ts`, `set.life`). Rats of three boxes that sit up and
dash along the inner pavement edge of the far half; bats in the dark
hours only, banking into their turns; crows on the barricade's top;
steam leaning down-wind off the grates; two lit windows on the fronts.
Nothing collides or writes back, nothing borrows a drop's motion
signature, and the one thing life reads from play is the balls' own
light — a glow within `rats.fear` bolts a rat, a blow or a ball's light
flushes the crows. Decisions roll a Prng off the board's seed. Two
draws.

**The set answers the ball** (`react.ts`, `PropReact`, `Surfaces`). A
hazard struck is its own event (`hazard`) and a wall is what stands
there: `react.ts` reads the step's events and the balls' light and
answers per piece with a SPRING (the boxes turned about the piece's foot,
away from the blow), a THROW (`vfx.debris` rows — chips, sparks, paper,
cloth), a LIGHT (a lamp stutters, a torchère flares, a barrier's lamps
race), a BLINK (the indicator lenses every car carries, amber under the
corners, the headlights' white while the wreck's alarm wails), a RUSTLE,
a PULSE on the marble, a FLUSH of rats or crows and a VOICE, each with a
`rest`. The planner asks the set what a wall or hazard contact struck and
plays its material (`PROP_VOICES`; concrete for the rest). The wreck's
alarm itself is the sim's ([horde](horde.md)). Everything here is
presentation and never writes back
([decision](../decisions/2026-09-22-the-set-answers-the-ball.md)).

**The temple's void** (`stars.ts`, `beyond.ts`, `sacred.ts`,
`penrose.ts`; `render.stars`, `render.beyond`). STARS are points on a
shell — the stars and their band, a nebula of soft points, a wireframe
ringed planet, meteors — laid out FROM THE CAMERA (`Stars.place`: points
of the frame unprojected, never directions), wheeling at `drift`; the
backdrop hides while they show. BEYOND the platform is one idea, told as
a gradient from the lane outward and mirrored about it, in the lodge's
marble for what is rendered and one cyan `code` for what is not: a SHELF
of Penrose rhombs (exactly mirror-symmetric about the lane) solid near
the lip, then sunk and flickering, then edges only, then void, its
frontier pushed by SCANS along the straight rungs and drawn in by the
siege (`Stage.pressure`); a COLONNADE of columns solid to where each
one's render stops, wire flutes above, a Platonic solid as the capital,
Penrose's triangle on the last pair by the porch; Metatron's Cube faint
under it; the grid far below, rippled where a body goes into the void
([decision](../decisions/2026-09-22-beyond-the-platform-one-idea.md),
[the fall](../decisions/2026-09-22-a-body-over-the-edge-never-lands.md)).
The torchères are real fires in the lightmap's flickering group, their
flames from a sprite pool of the set's own, so a torch burns on under a
screen. A phone sees none of the void.

## The rules it keeps

- `test/dress.test.ts`: nothing stands in the lane, over the ball or in
  the horde's way (flat things only inside the lane, nothing below head
  height in the corridor); the barricade is flush and continuous on both
  sides; the sprite shadow reads exactly the lamps granted a light,
  throws away from the lamp, goes out with the lamps and is re-thrown
  when they dim; the same street for the same seed; every board fits its
  pools; the lane's line and the board's hazards are recorded piece by
  piece; every row that answers can.
- `test/hazard.test.ts`: no slice of the lane is ever sealed; a mid-lane
  prop stays low (tops ≤ 0.75); the calibration boards are clean;
  hazard props stand in the lane and only hazard props; the barricade
  breaks exactly where the gap is.
- `test/park.test.ts`: the steps go DOWN from the path to the garden; the
  garden lies below the path and the lawn above it; the right is railing
  the whole way and the left balustrade except at the steps; the foliage
  is lit by the crown; the same park for the same seed.
- `test/illuminati.test.ts`: both edges are the void; the balustrade is
  unbroken; the floor is CLEAN but for the flat margin; the pillars stand
  at the porch on the platform; the torchères are fires with a light
  behind them; a checkerboard with an even count, never white.
- `test/beyond.test.ts`: the solids' edges are one length on the sphere;
  Metatron's Cube joins every pair; the tiling is thick and thin rhombs
  in the golden ratio, its own reflection across the lane, with straight
  rungs for the scans; drawn only where a place asks.
- The sight test (`npm run shots`, `hazard-sight`) parks the ball at the
  closest reachable point on every side of every hazard.
- A reaction is a tenth of a second: prove it with a cropped frame
  sequence, never a still.
- Not built, on purpose: a gas canister, sprinklers, a tipping brazier,
  breakable luggage, the world answering the rally, water on the park's
  open side.

## See also

- Decisions: [a scene changes the set](../decisions/2026-09-13-a-scene-changes-the-set-never-the-game.md) ·
  [the junction](../decisions/2026-09-16-the-street-ends-at-a-junction.md) ·
  [hazards from the sim's rows](../decisions/2026-09-16-hazards-stood-from-the-sims-rows.md) ·
  [the road stays plain](../decisions/2026-09-17-the-road-stays-plain.md) ·
  [a round thing is a cylinder](../decisions/2026-09-18-a-round-thing-is-a-cylinder.md) ·
  [the playground is gone](../decisions/2026-09-18-the-playground-is-gone.md) ·
  [a crowd is bodies on the board](../decisions/2026-09-18-a-crowd-is-bodies-on-the-board.md) ·
  [a crown is a footprint](../decisions/2026-09-18-a-crown-is-a-footprint.md) ·
  [the set answers the ball](../decisions/2026-09-22-the-set-answers-the-ball.md) ·
  [beyond the platform](../decisions/2026-09-22-beyond-the-platform-one-idea.md) ·
  [the junction casts nothing](../decisions/2026-09-22-the-junction-casts-nothing.md)
- Measurements: [performance](../measurements/performance.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the painterly and road pass](../log/2026-09-17-painterly-and-road-pass.md) ·
  [the park and the placement pass](../log/2026-09-18-park-and-placement-pass.md) ·
  [the sprites and the road's shadow](../log/2026-09-20-sprites-and-the-roads-shadow.md) ·
  [the set answers](../log/2026-09-22-set-answers-the-ball.md) ·
  [the Lodge's void](../log/2026-09-22-lodge-void.md)
