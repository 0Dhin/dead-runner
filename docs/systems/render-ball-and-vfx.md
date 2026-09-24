---
kind: system
title: The ball rig, the drops and the vfx
status: current
updated: 2026-09-24
source:
  - src/render/ball.ts
  - src/render/lift.ts
  - src/render/vfx.ts
  - src/render/fx.ts
  - src/render/glow.ts
  - src/render/paint.ts
  - src/render/view.ts
  - src/config/balls.ts
  - src/config/drops.ts
  - src/config/vfx.ts
  - src/config/render.ts
---

# The ball rig, the drops and the vfx

The ball is a RIG the way the bearer is: one module draws every ball's
sphere, halo and trail, casts its one shadow, lays its pool in the road,
hands its light to the bodies and the set, blends it from the bearer's
hand on a serve, and spawns its weather — reading the sim and writing
nothing back. A DROP is a row that cuts its own silhouette in the ball's
own material. Every soft thing that is not a box — flame, sparks, smoke,
frost, dust, ichor mist, pixels — is a camera-facing quad from one of
two sprite pools over a baked atlas, stepped on the CPU, drawn in flat
tones. `fx.ts` answers the sim's events with those sprites, with cubes of
debris and with rings. None of it reads the sim except to draw it; the
randomness is `Math.random`.

## The shape

**The rig** (`render/ball.ts`, `CONFIG.balls[k]`, `BALL_FX`). Per row an
InstancedMesh of icosahedra (`ball-<kind>`) at `CONFIG.ball.r`, the hit
shape for every row; the rig's flat meshes are the halo, the trail and
an invisible shadow caster. ONE MATERIAL for the set (`energyMaterial`,
shared with the drops): the row's core banded against the hour's key
with a shade side that is the GLOW's hue, never black — the ball is its
own light — a fresnel rim in the glow colour, one hot specular dot, and a
seam band so a rolling ball reads as rolling; rows differ by attributes
only (`core`, `glow`, `halo`, `glowOpacity`, `facets`, `cut`, `seam`,
`trail`, `spin`, `light`, `wake`, `flicker`) — the Frost and the Rift are
`cut`, flat-shaded from screen derivatives. A STATE (pierce, blast)
tints the glow, never the core, so an upgraded ball still reads as
itself ([decision](../decisions/2026-09-16-the-ball-is-a-rig.md)).

It ROLLS about the axis across its path, the orientation a quaternion so
a rebound reverses the roll rather than snapping it, the stretch applied
in world space (T·A·S·A⁻¹·R) so the roll never tumbles the ellipsoid; a
direction change squashes and flashes it. It throws THE KEY'S SHADOW AND
ONLY THAT, from the caster at the UNLIFTED position (or the hand). THE
ENERGY GOES INTO THE WORLD: the halo hugs the ball; the pool is light IN
the road (`groundPool`, written first so it is never the one dropped);
`SceneLight.glows` carries a colour and a reach per ball that every cel
material adds beside the lamps' float (`glowLight`, `glowDir`) and the
set takes at `set.glow` — all fading with `SkyState.night`, so a
blackout's ball is still its light ([light](render-light.md)). The Void
adds two turning sigils under it.

**Held and served.** While a ball is attached the rig draws it at the
bearer's hand (`PaddleRig.held`), blending onto the sim's ball over
`ballFx.serveBlend` after the serve and running the lift in over
`liftIn`; a cleared board runs the blend the other way over
`ceremony.recall` ([bearer](render-bearer.md)).

**The lift** (`render/lift.ts`, `render.chromeLift`). Every ball and its
trail, and every drop, is drawn a step along the ray to the eye — `far`
with nothing living within `reach` of its edge, sliding to `near` at
contact — so it wins the depth test over a settled corpse without moving
on screen; the caster and the pools do not ride it
([stage](render-stage-and-camera.md), [lift](../measurements/lift.md)).

**The wake.** A row's `wake` rows are spawned by DISTANCE in flight
(`perUnit`, spread back along the frame's segment, so the density is the
same at any frame rate) and by TIME at rest (`rest` a second — a waiting
fireball still burns in the hand, and its portrait has flames): the
Wildfire's licks with sparks and smoke among them, the Frost's glints,
the Arc's snaps, the Void's inward ring, the Comet's trail by charge,
the Rift's. Gated by the chrome and by `emit` (a paused board spawns no
weather; what is in the air finishes).

**Drops** (`CONFIG.drops.kinds`, `dropFx`, `view.ts`). The family says
"pickup" with what every kind shares — the ground ring, the bob, the halo,
one fall speed — and WHICH pickup is the row's FORM and MOTION: multi a
CLUSTER of three cut orbs orbiting fast, pierce a LANCE held
needle-still, blast a CANISTER beating like a heart (the same canister
the bearer carries). Cut gems and a smooth tin in the ball's
`energyMaterial`, the shade side the glow's hue, the halo and pool held
UNDER the ball's on purpose, the pool light in the road at the unlifted
spot ([decision](../decisions/2026-09-16-a-drop-cuts-its-own-silhouette.md)).
Every screen draws the same shape (`dropArt`, the studio's portrait).

**The sprite pools** (`render/vfx.ts`, `CONFIG.vfx`). Five meshes from
`createSprites`: ENERGY (additive, for anything that is light), MATTER
(normal-blended, for anything that is stuff), two flat pools of MARKS on
the road — rime (additive) and scorch (the sprite shadow's multiply) —
and the SIGILS (a mark that turns is not a mark the marks pool knows).
None in the depth pass; a pool packs live to the front and draws nothing
when empty. Each particle is typed arrays — position, velocity, life,
size and growth, aspect, spin, gravity, drag, stretch, pop, erosion, a
three-stop ramp, alpha, a cell. THE ATLAS is eleven 64 px cells drawn at
boot by `paint.ts` — four flame licks, a soot puff, a spark, a six-point
flake, a shard, a star, a ray, a pixel — nothing binary ships and a cell
is a function; the lick is the one cell with colour in it. A PUFF IS A
ROW (`PuffDef`), and MOTION IS THE READ, NOT COLOUR: fire rises and
flickers, frost falls and lingers, so the two never read as each other
in the fog ([decision](../decisions/2026-09-20-sprites-from-two-pools.md)).

**Drawn the way Breath of the Wild draws them.** A cell is COVERAGE, a
CORE mask and an EROSION noise; the fragment posterises the core into
FLAT TONES with a hard edge (`vfx.tones`: three for light, two for
stuff), disappears by EROSION eating from the thin edges inward so the
silhouette stays crisp until it is gone, STRETCHES along its own motion
as the camera sees it (a spark is a streak from the ray cell, a lick
leans into its rise), POPS in over its first part, and draws an ASPECT of
its own so nothing is a uniform circle. A STREAK (`Sprites.streak`) puts
its length on the quad's x, the ray cell's own axis. Smoke is soot with a
warm underside; the pixel cell (`grid`) takes no aspect and no spin.

**Who fires what.** The ball rig: the wake, the sigil, the pool. The
view: a body that is alight (licks over its height with sparks and
smoke, dying over its last half second, and a warm pool in the road —
most of what makes fire read as light), a chilled one (a cold breath;
its tint to ice in `paint`), a burned corpse burning down over a scorch,
the fallen's pool, the derez. `fx.ts`: the events — a kill's type chips
and ichor fan (the Frost's SHATTERS instead; the Void's collapses into a
well), a blast STAGED like that game's bomb (a spiky star core with
rays, rings, licks thrown outward, half the cubes as shrapnel — three
fast beats — then embers that fall and lit smoke that lingers, over a
scorch), an ignite, a burn tick, a burn out, the Arc's bolt as a chain of
streaks with a flash and shock sparks, a surge, a rift, a breach, a lost
life, a catch by the row's `fx`, a pulse, a wall or hazard hit (the
chips are the set's now), a caught drop, a gap cracking and breaking, a
fall, and a ball lost — a ring WHERE it left, amber for the steps and
breach red for a life. The Frost's rebounds and catches leave RIME; a
brute's landing throws dust; the barricade breathes concrete dust.

**Rings** (`render.rings`). A hit ring per body with an alpha of its own
per instance (three's instance colour has none): full within `near` of a
ball — the waiting one included — gone by `far`, and full anywhere while
it SAYS something (fallen, committed, alight, chilled, shocked, staggered,
drawn), its colour the verb's
([decision](../decisions/2026-09-22-hit-rings-where-they-are-read.md)).
The EVENT rings in `fx.ts` are another pool, single-sided.

**The derez** (`vfx.derez`). A body going into the void sheds pixels
from a square cell at a rate that climbs with its fall, white to cyan to
violet — never white alone, which the stars are — and bursts where it
goes ([bodies](render-bodies.md)).

## The rules it keeps

- The ball collides only with live, arcade-owned hitboxes: corpses,
  parts and sprites never change a rebound; the stretch, squash and
  roll are presentation.
- A still cannot see a tenth of a second: the Arc's bolt lives a fifth
  and its sparks nearly half; anything shorter is the probe's to prove
  ([decision](../decisions/2026-09-21-a-still-cannot-see-a-tenth.md)).
- The ball test fails any rig that out-shouts its ball at 22:00 or noon
  ([ball test](../measurements/ball-test.md)); the `drops` case keeps a
  still of all three falling abreast; the hazard sight test parks the
  ball on every side of every hazard and reads its brightest pixel.
- The balls' pools are never dropped from the ground list; a fire leaves
  `spare` slots for the pickups.
- No transparent DoubleSide, no `Math.hypot` in a per-frame path
  ([performance](performance.md)); the sprites' levers are size and the
  pools, because what a phone feels is fill.
- Not taken, and held: a GPU-integrated particle (cannot react
  mid-life), a flipbook PNG, heat haze and bloom, fire spreading to the
  set, burning bodies lighting their neighbours (the glow budget is
  six), ambient ash, [the Scatter](../decisions/2026-09-16-scatter-ball-not-taken.md),
  [the Ember's shorter glow](../decisions/2026-09-16-embers-shorter-glow-not-taken.md).

## See also

- Decisions: [the ball is a rig](../decisions/2026-09-16-the-ball-is-a-rig.md) ·
  [a drop cuts its own silhouette](../decisions/2026-09-16-a-drop-cuts-its-own-silhouette.md) ·
  [the ball in the hand](../decisions/2026-09-16-a-waiting-ball-is-held-in-the-hand.md) ·
  [the chrome rides the ray](../decisions/2026-09-15-chrome-rides-the-ray.md) ·
  [sprites from two pools](../decisions/2026-09-20-sprites-from-two-pools.md) ·
  [a still cannot see a tenth](../decisions/2026-09-21-a-still-cannot-see-a-tenth.md) ·
  [ground light by one rule](../decisions/2026-09-22-ground-light-stepped-by-one-rule.md) ·
  [rings where they are read](../decisions/2026-09-22-hit-rings-where-they-are-read.md)
- Measurements: [ball test](../measurements/ball-test.md) · [lift](../measurements/lift.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the sprites](../log/2026-09-20-sprites-and-the-roads-shadow.md) ·
  [the night pass](../log/2026-09-22-night-pass.md)
