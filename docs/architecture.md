# Architecture

Two halves with one seam: a headless arcade simulation, and a presentation
that reads it. The seam is `Sim`'s public fields plus its per-tick event
list; nothing crosses it in the other direction.

```
src/config.ts            CONFIG — the single tuning surface (sim + render),
                         including `pools`: the fixed array sizes BOTH halves
                         allocate from, because a body's instance block is its
                         sim slot
src/math.ts              clamp / smoothstep / approach — imports no three, so
                         the sim may use it and stay headless
src/sim/
  sim.ts                 Sim: fixed-step world; run/encounter lifecycle; the horde
  collision.ts           swept circle vs circle / one-sided segment / rounded box / walls
  grid.ts                uniform spatial grid (candidate bodies for a sweep)
  prng.ts                mulberry32
  types.ts               Ball, Zombie, Drop, Corpse, SimEvent, SimInput, Phase
  autopilot.ts           a paddle that plays itself (tests, harness)
  replay.ts              Recorder / Player / replay() / hashSim()
src/render/
  stage.ts               renderer, ortho camera + fit, lights, floor/walls/band/breach line, shake
  view.ts                instanced paddle/balls/trails/drops, the hit ring + shadow under each body
  body.ts                the 27-box prim table (ported from the dead kit) + compileSkeleton(height, girth)
  gait.ts                pose generators: gait cycle, idle + break, undead posture per body,
                         arm drift/lag, look, coil, lunge, flinch, corpse sprawl
  puppet.ts              Puppets: per-body eased angles/phase/facing/flinch, FK, two InstancedMeshes (boxes, eyes)
  cel.ts                 the toon ramp (MeshToonMaterial)
  glow.ts                the soft radial sprite every glowing thing is made of
  instanced.ts           the one way an InstancedMesh is set up here
  fx.ts                  pooled debris cubes + additive floor rings, from events
src/input/input.ts       pointer + keyboard → SimInput
src/app/
  hud.ts                 DOM HUD, toasts, screens
  display.ts             fullscreen/landscape attempts (never depended on), hidden → pause
  errors.ts              fatal overlay + window.__DEAD_ERR
  dom.ts                 $()
src/main.ts              boot, accumulator loop, screens policy, window.__dead
```

## The tick

`Sim.step(input)`:

1. `begin` — copy every position to its `px/py` (the renderer interpolates
   between them with `alpha = accumulator / dt`).
2. paddle: move toward the pointer target or by the key direction, bounded
   by `paddle.maxSpeed`; clamp to the walls.
3. launch, serve after a respawn delay.
4. spawn anything whose entry tick has come (it walks on above the ceiling).
5. move the horde: per body — re-decide if its clock is up; start or end a
   HOLD; commit if within `breach.commitAt` of the line; ease forward speed
   toward what it wants (0 while holding or paused, boosted while pressing,
   `commitSpeed` past the telegraph); steer laterally at its drift target plus
   its own arc, the pair clamped together by its type's drift cap; apply and
   decay any shove; clamp to the walls.
6. rebuild the grid; SEPARATE (each overlapping pair resolved along the line
   between them, a fraction per tick, the correction split by the inverse of
   their masses, pairs visited in id order); BLOCK AT THE PADDLE (one-way: a
   body is pushed out of the paddle box, loses its forward speed, and slides
   along toward whichever end HAS ROOM, so it can never balance there for
   ever); clamp; breach check. Blocking runs after separation because
   separation will happily shove one body through the paddle while resolving it
   against another, and before the breach check so a body held this tick cannot
   also cross the line.

   "Whichever end has room" and not "the nearer end": with the paddle jammed
   into a corner its edge meets the wall, and a body at that wall slid into the
   corner and stayed pinned — alive and stuck after a minute, which is the
   deadlock the slide exists to prevent. A body needs its own width of floor to
   get by, so a paddle wide enough to seal the lane would bring the deadlock
   back whichever way it sent them; `test/horde.test.ts` pins that as a
   constraint on future paddle upgrades.
7. rebuild the grid with the survivors.
8. balls: overlap fix for "the paddle slid into me", then up to
   `maxContactsPerStep` swept contacts in time order against walls, the
   paddle (only descending, only from above) and grid candidates. A body
   hit this step is excluded from the rest of the step; a piercing ball
   also skips a body it hurt within 0.15 s. Ball loss below `loseY`.
9. STARTLE: one grid query per live ball for bodies it passed close to, each
   given a recoil direction and a small cower on a per-body cooldown.
10. drops fall, are caught by the paddle box, or leave.
11. pierce expiry, `threat` (how close the nearest body is to the line),
    outcome — cleared when nothing is alive AND nothing is still to walk in.

Events are a pooled ring (`sim.events[0..eventCount)`) valid until the next
step; `view.consume`, `fx.consume`, `hud.consume` read them once per step.

## Determinism

Every body carries its OWN `Prng`, seeded from (run seed, encounter seed,
slot). That is deliberate: a shared stream would make a drop roll depend on
how many zombies happened to be alive when a body last changed its mind, so
the same input log would diverge the moment anything about the horde was
retuned. The sim consumes only `Prng` for chance and never reads a clock. Trig
(`Math.sin/cos` for launch/paddle angles) is engine-defined, so replays are
bit-exact on one engine, not across engines; the fdlibm route `../dead`
takes is the upgrade if cross-device replays are ever needed. `hashSim`
folds float *bits*.

## The entry corridor

The arena is 9 × 20, and that is the BALL's box: walls at x = 0 and x = W, a
ceiling at y = H. The set keeps going past the ceiling for another 9.5 units,
and that stretch is where bodies appear and walk in from. There is no back
wall, because the horde has to come through where one would be; what marks
the ceiling is a flat SILL on the ground — the ball bounces off it, bodies
step over it, which is the arcade's own answer to that asymmetry.

Fog hides the join. It is derived in `stage.ts` from the live camera rather
than authored, because fog is stated in view depth and how deep a given row
of the arena is depends on the pitch. The two anchors: the floor at the sill
is where the darkness starts, a standing body at the top of the visible
corridor is where it finishes.

## The puppets

A body is a bone table: every bone a unit cube scaled to its box, placed by
`pivot` in its parent's frame with the box centre at `offset`, rotated by a
base rotation then a local YXZ euler. `compileSkeleton` flattens that into
typed arrays per zombie type (height scales lengths, girth scales widths).
Per frame, each live zombie: velocity from the drawn motion → a facing that
leans into travel → gait phase advanced by DISTANCE (never wall time, so
feet don't slide) → gait and idle poses blended by speed → overlays: the
body's own undead posture, the arms' secondary drift and lag, the commit's
coil and lunge, a head that turns to watch the paddle, any flinch → eased
toward with a 16/s exponential → FK → 27 matrices into one InstancedMesh
(eyes into an unlit second one). Instance blocks are stable per zombie slot
and per corpse slot; a dark block is written zero-scale once. A corpse copies
the live pose on the kill event, falls about its feet over 0.5 s while easing
into `corpsePose`, and is then left alone.

**A corpse has to be told where the floor is.** Nothing in a pose generator
can know: `corpsePose` is authored in the body's standing frame, and the fall
then rotates that frame ~86°, so whichever body axis ends up vertical decides
which of its rotations point at the ground. Three things together keep a body
on top of the floor rather than through it, and all three are needed:

1. **It falls backwards, away from the blow** (`yaw` from the fall direction,
   not from the walking facing), so it always lands on its BACK. Before, a
   body kept the facing it was walking with and tipped about whatever axis the
   impact chose — a hit from the side laid it on its SHOULDER, and the
   sprawl's sideways splay then pointed an arm straight down.
2. **`flattenCorpse`** presses the sprawl's out-of-plane (X) content into the
   ground plane: what digs in survives at 0.3, what rises is capped at 0.9 rad
   so an arm cannot swing over the top and back down past the head. The
   sideways (Z) splay is untouched — once the body is flat that IS the ground
   plane, and it is what the sprawl reads as.
3. **`Puppets.groundLift`** measures the lowest corner of every box and raises
   the whole body rigidly by that much. It is the guarantee, not the fix: a
   lift on its own would hoist a body onto one buried fingertip, which is why
   (1) and (2) come first and leave it almost nothing to do.

Measured over a board before this: every settled corpse had geometry under the
floor, a walker by up to 0.59 and a brute by 0.82 — about 40 % of its height.
After: none, and a settled body stands at 31–47 % of its walking height (it is
lying down) where the sideways landing gave 32–103 %. `scripts/shots.mjs`
asserts both bounds on the corpse-heavy cases; it cannot live in `test/`,
which imports only the sim.

**The one rule in `gait.ts`, because breaking it cost a bug:** a BASE
generator (`gaitPose`, `idlePose`, `corpsePose`) clears the pose array and
writes a complete pose; an OVERLAY only adds. The base generators originally
wrote just the fifteen bones they had an opinion about, and since the puppet
reuses one scratch array for every body, the hands and fingers — written by
no base and added to by the posture overlay every frame — accumulated without
bound across bodies and frames. That was the shaking hands.

## The ball, and adding another one

A ball is three parts, and the split is what lets variants exist without new
code: a **core** (opaque, lit, faceted — its identity), a **glow** (additive,
unlit, the soft sprite from `glow.ts` — its energy), and a **trail** of that
same glow colour tapering in size and brightness behind it.

`CONFIG.balls` is a row per variant, the same shape of table as
`CONFIG.zombies` — which is already how this codebase describes a family whose
numbers differ and whose code does not. A ball carries its `kind`; the sim
reads `damage` from the row, the renderer reads everything else. A split
inherits its parent's kind, and `Sim.ballKind` is what `serve` hands the
player, which is the hook an upgrade sets. Adding a variant is adding a row.
Paddle upgrades should take the same shape: a table of rows, a field on the
thing saying which row it is, and `Sim.blockAtPaddle` already being the one
place that knows a body is touching it.

One rule holds the set together: **a variant differs by hue, facet count and
how far its glow reaches — never by a different kind of effect.** The shape of
the light is shared. A state the ball is in (pierce, blast) tints the GLOW and
leaves the core alone, so an upgraded ball still reads as itself while it is
empowered.

Motion is presentation only and never touches a rebound (`CONFIG.ball.r` is
the hit shape for every variant): the core stretches along its travel with
speed and squashes on contact, volume preserved, and spins so the facets
catch the light. A rebound is detected as a CHANGE OF DIRECTION rather than
from an event, which catches walls, the paddle and bodies alike — `hit` and
`kill` carry the zombie's id, not the ball's.

A uniformly transparent shell does not read as light; it reads as a
translucent solid, because its edge is as bright as its middle. Hence the
sprite, and hence no post-processing bloom (`glow.ts` says why).

## Rendering budget rules

One directional + one hemisphere + one point light, no shadows, no
post-processing. Everything that moves is an `InstancedMesh` with
`DynamicDrawUsage`; dead slots are zero-scale matrices. 17–22 draw calls
and 31–36k triangles with 24 bodies and 24 corpses on screen. One extra call
per ball variant in play (its core and its glow).
Pixel ratio capped at 2.

## Where the M1.5 ragdoll goes

`Sim.corpses` already records (position, fall direction, type, tick) per
kill. `view.ts` poses a capsule from it. The ragdoll spike replaces that
pose with a pooled Rapier body driven from the same record, then snapshots
the settled pose back into a static instance — the sim never learns the
difference (plan §3's three-layer split).
