---
kind: system
title: The ball rig, the drops and the vfx
status: current
updated: 2026-10-27
verified: b27c8bf01d
source:
  - src/render/ball.ts
  - src/render/aim.ts
  - src/render/lift.ts
  - src/render/vfx.ts
  - src/render/fx.ts
  - src/render/view.ts
---

# The ball rig, the drops and the vfx

The ball is a RIG the way the bearer is: one module draws every ball's
sphere, halo and trail, casts its one shadow, lays its pool in the road,
hands its light to the bodies and the set, blends it from the bearer's hand
on a serve, and spawns its weather — reading the sim and writing nothing
back. While bare hands hold a catch, a GUIDE draws where a tap throws it. A
DROP is a row that cuts its own silhouette in the ball's material.
Every soft thing that is not a box — flame, sparks, smoke, frost, dust,
ichor mist, pixels — is a camera-facing quad from one of two sprite pools
over a baked atlas, drawn in flat tones. `fx.ts` answers the sim's events
with those sprites, cubes of debris and rings. The randomness is
`Math.random`.

## The rig (`render/ball.ts`)

- **One material for the set** (`energyMaterial`, shared with the drops):
  the row's core banded against the hour's key with a shade side in the
  GLOW's hue, never black — the ball is its own light — a fresnel rim, one
  hot specular dot, a seam band so a rolling ball reads as rolling. Rows
  differ by attributes, never by shader. A STATE (pierce, blast) tints the
  glow, never the core, so an upgraded ball still reads as itself
  ([decision](../decisions/2026-09-16-the-ball-is-a-rig.md)).
- **It rolls** about the axis across its path, the orientation a quaternion
  so a rebound reverses the roll, the stretch applied in world space so the
  roll never tumbles the ellipsoid. A CUT spins it about the upright too,
  the way it was swung, at `ballFx.cut.spin` for a full swing and bleeding
  off; its next catch clears it (`consume`, per tick).
- **It throws the key's shadow and only that**, from an unlifted proxy: the
  lamps' sprite shadow would lay a dark smear inside its own pool.
- **The energy goes into the world**: the halo hugs the ball, the pool is
  light IN the road, and `SceneLight.glows` lights the bodies and the set —
  all by `SkyState.night`, so a blackout's ball is its light
  ([light](render-light.md)).
- **Held and served**: drawn at the bearer's hand while attached, blending
  onto the sim's ball after the serve; a cleared board runs it home
  ([bearer](render-bearer.md)).
- **The lift** rides every ball, trail and drop, and stops at the shield's
  face ([stage](render-stage-and-camera.md)).
- **A catch flares the halo** `ballFx.caught` times a contact's: the shield
  hides the ball for the instant it strikes, so its light spilling over the
  rim is the catch this camera sees, in the ball's own colour; the rim
  takes that light where it was struck ([bearer](render-bearer.md)). The
  sphere keeps a contact's flash (past it, it washes to a hollow ring), and
  a held catch, which takes the ball's pace, flares only as a contact does.
- **The wake** spawns by DISTANCE in flight, so the density is the same at
  any frame rate, and by TIME at rest — a waiting fireball still burns in
  the hand. A paused board spawns no weather; what is in the air finishes.

## The throw's guide (`render/aim.ts`, `ballFx.guide`)

Bare hands hold a ball up over the head, so the offset its throw is decided
by is never seen ([bearer](render-bearer.md)). While a ball they CAUGHT
waits on a row that asks (`PaddleDef.guide`: hands alone), beads of its own
light run up the lane along the path a tap throws it on — the SIM'S path,
not a drawing of one: `Sim.throws` is `launch`'s rule without the launch,
and `tracePath` sweeps the sim's own walls, gap, solids and the Rift's door
([sim](sim.md)). Up to `turns` rebounds inside `reach`, `tail` past the
last; it ends on the first body standing in it, whose ring the view lights
once the line reaches it — the horde moves, so that end is the body as it
stands, never a guess. A FRESH SERVE draws nothing: its angle is the
stream's, a surprise on every row
([decision](../decisions/2026-10-27-the-guide-trails-off-and-a-serve-is-a-surprise.md)).

- **The line.** A bead every `gap`, drifting out at `march`; none in the
  first `lead` (the ball's halo, and the thumb under the hands), faded in
  over `rampIn`; smaller (`shrink`) and dimmer (`far`) up the path, so it
  trails off. A crisp core in the ball's glow lifted toward white, over a
  soft dark rim: drawn premultiplied, the light added and the rim taken off
  the floor, so a bead holds on the car park at noon and the Lodge's checker
  as on the night street, in one draw.
- **A turn is a glint** — a rebound, a door's two mouths: a soft light and
  a pinpoint, flaring as a drifting bead passes through, the beads beside
  it dipped so the corner is a point of light and not a hard V.
- **Coming in.** Each caught ball's path fades in over `fadeIn` and unrolls
  from the hands at `unroll`, whole within (`reach` + `tail`) / `unroll`;
  a path that grows (a body steps out of it) grows at that pace,
  one cut short is cut at once. A swing of the bar (`Paddle.swing`, the
  thumb's travel over whole frames) dims and thins it, settling back once
  still (`calm`). Reduced motion holds the beads still and draws a path
  whole. All of it by the time passed, so any frame rate draws the same.
- **Exact.** Every bead of every frame stands on the traced path; what eases
  is how much of it shows and how bright. Once arrived, the path drawn is
  the throw's, whole.

One pool of camera-facing quads built at boot, its live front written
straight into the instance arrays a frame, each bead taking the chrome's
lift. Drawn only while the board is played (`View.guide`, off until the app
says so): never under a screen, the pause sheet's included, and never in
the studio. Its frame is in [performance](../measurements/performance.md).

## Drops (`CONFIG.drops.kinds`, `dropFx`)

The family says "pickup" with what every kind shares — the ring, the bob,
the halo, one fall speed — and WHICH pickup is the row's FORM and MOTION,
because colour alone fails small, fogged and colourblind: multi a CLUSTER of
three orbs orbiting fast, pierce a LANCE held needle-still, blast a CANISTER
beating like a heart (the same canister the bearer carries). The halo and
pool are held UNDER the ball's on purpose — a pickup glows, the ball shines
([decision](../decisions/2026-09-16-the-ball-is-a-rig.md)).
Every screen draws the same shape (`dropArt`).

## The sprites (`render/vfx.ts`, `CONFIG.vfx`)

- **Five meshes**: ENERGY (additive, anything that is light), MATTER
  (normal-blended, anything that is stuff), two pools of MARKS on the road
  (rime, scorch), and the SIGILS (a mark that turns). None in the depth
  pass; an empty pool draws nothing. CPU-stepped in typed arrays — what a
  phone feels is fill, so the levers are size and the pools.
- **The atlas** is cells drawn at boot by `paint.ts`: nothing binary ships
  and a cell is a function. The lick is the one cell with colour in it.
- **A puff is a row** (`PuffDef`), and MOTION IS THE READ, NOT COLOUR: fire
  rises and flickers, frost falls and lingers, so the two never read as each
  other in the fog ([decision](../decisions/2026-09-20-sprites-from-two-pools.md)).
- **Drawn the way Breath of the Wild draws them**: FLAT TONES with a hard
  edge, disappearing by EROSION from the thin edges inward so the
  silhouette stays crisp, STRETCHED along the motion as the camera sees it,
  POPPING in, each with an aspect of its own. A STREAK puts its length on
  the quad's x, the ray cell's own axis.
- **Who fires what**: the rig its wake; the view a body alight (a warm pool
  in the road is most of what makes fire read as light), chilled, burned or
  falling into the void; `fx.ts` the events — a kill's spray and ichor fan
  (the Frost's shatters), a shield rung (`guard`: the shield's chips and a
  hard white ring, no gore, more as it goes), a blast staged in three fast beats and two slow
  ones, the Arc's bolt, a ball lost as a ring WHERE it left (amber for the
  steps, red for a life), what a shield throws on a catch (`PaddleDef.fx`;
  a wooden one's `vfx.splinters` are sprites, since a lit chip facing this
  camera is black at night) and a cut's streaks the way it went
  (`vfx.cut`, more the harder), all off the RIM, since the face below it is
  hidden from this camera.
- **Rings** (`render.rings`): a hit ring per body, full near a ball and
  gone by `far`, full anywhere while it SAYS something (committed, alight,
  chilled, drawn, shocked, staggered) ([decision](../decisions/2026-09-16-the-ball-is-a-rig.md)).

## The rules it keeps

- The ball collides only with live, arcade-owned hitboxes; the stretch,
  squash and roll are presentation.
- The guide reads the throw a tap makes, bit for bit, and every bead it
  draws stands on the path the ball flies, at any frame rate; it shows only
  for a ball bare hands caught, the board played, and arrives whole within
  (`reach` + `tail`) / `unroll` — `test/aim.test.ts`, and the `guide`
  stills ([shots](../instruments/shots.md)).
- A still cannot see a tenth of a second: anything shorter is the probe's
  to prove ([decision](../decisions/2026-09-20-sprites-from-two-pools.md)).
- The ball test fails any rig that out-shouts its ball
  ([ball test](../measurements/ball-test.md)); the `drops` case keeps all
  three falling abreast.
- No transparent DoubleSide, no `Math.hypot` per frame ([performance](performance.md)).
- Not taken: a GPU-integrated particle (cannot react mid-life), a
  flipbook, heat haze and bloom, fire spreading to the set, burning bodies
  lighting their neighbours (the glow budget is six), ambient ash.

## See also

- Decisions: [the chrome rides the ray](../decisions/2026-09-15-chrome-rides-the-ray.md) ·
  [ground light by one rule](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md) ·
  [the guide trails off, a serve is a surprise](../decisions/2026-10-27-the-guide-trails-off-and-a-serve-is-a-surprise.md)
- Measurements: [lift](../measurements/lift.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the sprites](../log/2026-09-20-sprites-and-the-roads-shadow.md)
