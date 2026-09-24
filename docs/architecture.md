# Architecture

Two halves with one seam: a headless arcade simulation, and a presentation
that reads it. The seam is `Sim`'s public fields plus its per-tick event
list; nothing crosses it in the other direction.

```
src/config.ts            the BARREL: `CONFIG` assembled, and every type re-exported.
                         75 modules import from here and none of them knows a
                         table moved
src/config/              one module per family — a table and the interface its
                         rows are CHECKED against, together (2026-09-20)
  units.ts               DEG / ARENA_H / CORRIDOR / Range — what the rest is stated in
  earned.ts              `Earned`: how a row of any table is come by
  rows.ts                the KEY of every table, derived once: PLACES, TIERS,
                         BALL_KINDS, … — never `Object.keys(…) as K[]` at a call site
  zombies.ts balls.ts paddles.ts survivors.ts drops.ts
  scenes.ts sky.ts board.ts night.ts perks.ts render.ts input.ts studio.ts
                         `pools` (in render.ts) is the fixed array sizes BOTH
                         halves allocate from, because a body's instance block
                         is its sim slot
src/math.ts              clamp / smoothstep / approach — imports no three, so
                         the sim may use it and stay headless
src/sim/
  sim.ts                 Sim: fixed-step world; ONE board's lifecycle; the horde
  collision.ts           swept circle vs circle / one-sided segment / rounded box / walls
  grid.ts                uniform spatial grid (candidate bodies for a sweep)
  prng.ts                mulberry32
  types.ts               Ball, Zombie, Drop, Corpse, SimEvent, SimInput, Phase, Ledger
  autopilot.ts           the REFERENCE PLAYER: predicts the landing folding wall bounces, and aims the catch at the
                         most advanced body it can reach — it defends the line (tests, harness)
  replay.ts              Recorder / Player / replay() / hashSim()
src/render/
  stage.ts               renderer at the screen's quality tier (render.perf), the perspective camera placed from
                         camera.ts + the follow, the punch-in, the menu dolly and the shake, lights (the key's shadow at the
                         hour's strength), the backdrop, the arena furniture (sill and breach line —
                         the control band's quad is gone, 2026-09-17: its edge sliced the lamp pools)
  camera.ts              THE CAMERA AS NUMBERS — headless: the eye solved from the pitch (a table by aspect), the
                         convergence (the far end's scale) and the screen's aspect
  lift.ts                the chrome lift a ball or drop may take where it is: full over corpses, none at contact
  set/scenery.ts         THE SET: pooled ground/prop/light/decal/litter meshes, built once, rewritten per scene; applies the hour every frame
  set/light.ts           THE LIGHT FIELD: casters, shadowAt, lampAt, glowAt, bakeLampMap — headless, one maths for
                         shadows, lamp light (a pool as skirt + core, with a direction) and the lightmap
  set/props.ts           the prop table — every prop a list of boxes, like body.ts
  set/grow.ts            GROWN TREES: space colonisation + the pipe model, collapsed to a box per limb
                         under a budget, leaf boxes in the crown; four archetypes a kind at load
                         (the other shape rule is `PropBox.round`: a round thing is a CYLINDER in
                         a second instanced mesh, never boxes turned — those union to a star)
  set/dress.ts           scene rules → placed boxes, from the encounter's own Prng; imports no three
  set/ground.ts          procedural asphalt/paving grain textures (512-texel tiles; blob mottle +
                         per-texel grit + flecks + the `streak` wear term along the lane, 2026-09-17)
  set/life.ts            THE STREET BREATHES: rats on the far pavement edge, bats across the far
                         lane, steam off the grates — gameplay-blind, seeded, two draws (2026-09-17);
                         crows on the barricade's top, rats put out of a dumpster, a grate a ball
                         rolls past gouting steam (2026-09-22)
  set/react.ts           THE SET ANSWERS THE BALL: every placed prop with a `PropReact` — springs,
                         throws, lights, flushes, a voice — off the sim's events and the balls'
                         light, never written back (2026-09-22)
  view.ts                the drops (one silhouette per row of `CONFIG.drops.kinds` — cluster,
                         lance, canister — in the ball's own `energyMaterial`, each with a
                         halo and a pool of light on the road), the hit ring + shadow
                         under each body; calls the two rigs
  ball.ts                THE BALL RIG: one material for the set, the roll, both shadows, the
                         pool on the road and the light on bodies (`SceneLight.glows`), the
                         waiting ball drawn in the bearer's hand
  paddle.ts              THE SHIELD-BEARER RIG: a survivor braced behind the shield that IS the
                         sim's paddle box; the HUD's in-rally half (rim pips, back canisters, caps)
  bearer.ts              its pose generators (brace, rest, down, side-step, skid, catch, bash,
                         glance, slump) and the two-bone arm solve that keeps the hands on it
  body.ts                the 31-box prim table (ported from the dead kit, stylised 2026-09-23): named
                         colour SLOTS, a taper and a bevel per bone, three cloth bones; compileSkeleton
                         (height, girth, morph, bevel) with the root's height read off the legs
  shapebox.ts            THE SHAPED BOX: the unit box with its edges stitched (24 vertices, 44
                         triangles), tapered and bevelled per instance in the vertex shader
  bodylight.ts           the hour's light on a body — one multiplier both rigs take
  gait.ts                pose generators: gait cycle, idle + break, undead posture per body,
                         arm drift/lag, look, coil, lunge, flinch, corpse sprawl; the CLOTH spring
  puppet.ts              Puppets: per-body eased angles/phase/facing/flinch, FK, two InstancedMeshes (boxes, eyes)
                         and the shadow's plain-box casters; the LOOKS (kind × outfit × colourway);
                         the dismemberment masks (a hit costs an arm, a kill throws a part)
  parts.ts               THE DETACHED PARTS: flying/landed limb chains in the same two meshes,
                         a ring pool — flight, one bounce, ease flat, fade like a corpse
  cel.ts                 the toon ramp (MeshToonMaterial) + the per-instance lamp float patched into it
  sky.ts                 the day as keyframes, blended per hour — headless
  glow.ts                the soft radial sprite every glowing thing is made of
  paint.ts               the colour and texture-baking shapes more than one module
                         needs: toByte, scaleHex, alphaTexture, groundFinish, writeTint
  stars.ts               THE VOID (2026-09-22): a shell of points laid out from the
                         camera — the stars and their band, a nebula of soft points,
                         a ringed planet, meteors — for a place in space
  instanced.ts           the one way an InstancedMesh is set up here, and `f32` —
                         the one place an attribute's array is narrowed
  fx.ts                  pooled debris cubes + additive floor rings, from events — and the
                         sprites those events fire (the blast, dust, ichor mist, a body catching)
  vfx.ts                 THE SPRITES: two pooled billboard meshes (energy, additive; matter,
                         normal), two flat pools of marks on the road (rime, scorch) and a pool
                         of lights rewritten every frame; the atlas baked at boot — coverage,
                         core, erosion noise — drawn flat, eroded and stretched
src/input/input.ts       pointer + keyboard → SimInput
src/app/
  params.ts              EVERY URL SWITCH, and whether each one SHAPES the run —
                         recorded as it is read, so `shaped()` is derived and can
                         never fall behind the list (tested)
  pace.ts                whether to draw this frame at all: the display's rate
                         capped by skipping whole frames (tested)
  hud.ts                 the MARGIN (score, the menu glyph, progress; dims in flight), the RALLY counter and the multi-kill MARK, the RAIL of cards, the TRAY of what you hold
  ui/icon.ts             the tray's glyphs, as paths in a 16-unit box
  save.ts                localStorage, and the only part of the save that touches one
                         — load/save, the night's key, the settings', and clearAll (Start over)
  unlock.ts              ?unlock: everything open, written nowhere. Dev only
  store.ts               THE STORE ADAPTER (2026-09-22): status / price / purchase / restore,
                         and `webStore`, which answers full on the web and free under `?free`
  display.ts             fullscreen/landscape attempts (never depended on), hidden → pause
  errors.ts              fatal overlay + window.__ZB_ERR
  dom.ts                 $()
src/meta/                the night, the run, the profile — headless
  daily.ts               the date as a seed and as a day count (the menu's field, the dailies)
  dailies.ts             three contracts a day: the draw, the count from the base, the streak, midnight
  night.ts               the route: a layered DAG of seven, seeded
  economy.ts (config/)   the price bands — a row costs nights, never a number of its own
  board.ts               a threat number spent into an EncounterDef
  run.ts                 the ledger, the roads walked, the perks held, the draft
  profile.ts             the save: scrap, ownership, unlocks, contracts, the day's three,
                         the ONE purchase (`full`) and the day's siege record
  siege.ts               the siege NOTE: a sitting left mid-wave, folded at the next boot
  kit.ts                 the DAY'S KIT: the survivor, ball and shield a siege is played with
src/ui/                  the shell: tokens, el, the kit, the screen stack (below)
src/main.ts              boot, accumulator loop, screens policy, and `window.__zb`
                         — the harness handle, DEV SERVER ONLY since 2026-09-20
                         (every harness drives `npx vite`, and one of its methods
                         opened an unearned campaign that then BANKED)
```

## A table is annotated, never cast (2026-09-20)

`CONFIG` is a barrel over `src/config/`, one module per family, and every
table in it is declared as `const X: Record<Kind, XDef> = { … }`.

The annotation is a CHECK, and the thing it replaced was not. Seven of the
core tables — paddles, survivors, balls, scenes, the node types, the
difficulties, the specials — ended in `} as Record<K, V>`, and a cast is
comparability, not assignability: it catches an EXTRA property and is silent
about a missing one. Measured on `CONFIG.paddles`:

| the row is broken by | `as Record<…>` | `const X: Record<…>` |
| --- | --- | --- |
| dropping a required field (`slide`) | **silent** | caught |
| a typo'd field (`gain` → `gian`) | caught | caught |
| deleting a whole row (`net`) | **silent** | caught |

`slide` is the field that keeps a board from deadlocking (`PaddleDef.slide`),
and a missing row leaves `CONFIG.paddles[kind]` `undefined` while the type
says `PaddleDef`. The file already knew the rule — the `campaigns` table
carried a comment saying "`satisfies`, NOT `as`: the cast would hide a
missing one" — and seven of its neighbours broke it.

`satisfies` is NOT the fix, which is why this is worth writing down. It
preserves each row's own literal type, so `p.active` stops existing on the
four paddle rows that have no active — and `s.relief`, `scene.lane`,
`n.favours`, `special.sky`, `b.chill`, `s.dive`, `row.unlock`, `row.find`
and `row.cost` are all the same: optional fields read off a table whose rows
do not all carry them. Measured by trying it: 227 errors across 39 files. An annotation widens and
checks at once, which is what a table wants. `satisfies` is right only for a
plain map of numbers, where there is no optional field to widen for
(`board.cost`, `night.tierWeight`, `drops.weights`).

A table NESTED inside a bigger const cannot carry an annotation, so those are
lifted to their own const and referenced: `NODE_ROWS`, `SKY_FRAMES`,
`SKY_VARIANTS`, `BOARD_SHAPES`, `BOARD_LAYOUTS`, `DROP_KINDS`, `CALIBRATION`,
`COMING`. The annotation pays for itself immediately — twelve `as [number,
number]` tuple casts inside `scenes` became redundant the moment the table
was typed, because the rows are contextually typed now.

**The key of every table is derived once** (`config/rows.ts`). `Object.keys`
answers `string[]`, so reading a table's keys back as its own union needs an
assertion, and that assertion had been written out at fifty-one call sites
across meta, ui, render, the studio, the harnesses and the tests —
`meta/night.ts` had grown a second private copy of the tier list beside
`meta/profile.ts`'s exported one. `PLACES`, `TIERS`, `BALL_KINDS`,
`PADDLE_KINDS`, `SURVIVOR_KINDS`, `ZOMBIE_TYPES`, `DROP_KINDS`,
`SPECIAL_KINDS`, `NODE_TYPES`, `PERK_IDS` and `CONTRACT_IDS` are stated
against the TABLE rather than the union, so a row present in the type and
missing from the table cannot hide there either. `DRAG_FEELS` and
`QUALITIES` are the two that stay put: `meta/settings.ts` owns their types,
and `config/` may not import from `meta/`.

## The tick

`Sim.step(input)`:

1. `begin` — copy every position to its `px/py` (the renderer interpolates
   between them with `alpha = accumulator / dt`).
2. paddle: move toward the pointer target or by the key direction, bounded
   by `paddle.maxSpeed`; clamp to the walls.
3. launch, serve after a respawn delay. A launching ball is put ON the
   paddle before it detaches — this runs before the ball update, so a ball
   that detached here without that would leave from LAST tick's paddle
   position, up to `paddle.maxSpeed / hz` behind it.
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
   back whichever way it sent them; `test/horde.test.ts` pins that over every
   paddle row times the widest perk stack. A row with `contact` spends it
   here too, a whole point at a time through `damage()`.

   **And a sideways push-out may not fit, in which case it is not a
   push-out** (2026-09-19, `fitsX` / `offPaddleAlongLane`). The paddle slides
   until its end meets a wall, so a body pinned in that corner was pushed to
   `x0 - r`, outside the arena, and `clampX` put it straight back inside the
   paddle — drawn through the bar, and it stayed there until it died. The
   resolution now asks whether the x it wants would SURVIVE `clampX` and
   falls back to the face that does: up the lane for a body in front of the
   bar, down for one already past it, which then breaches on its own terms.
   `fitsX` is written as the exact inverse of `clampX`'s two branches rather
   than as a plain `[r, W − r]` test, because where a wall is OPEN the clamp
   does not clamp — the body goes over the lip and falls — and there the
   push-out is honest and the shield shoving a body off the Park's terrace
   is that place's own rule. The two spans do not meet today (the Park's
   opens at 3.6, the block reaches 2.97); saying it this way is what stops
   them disagreeing if either moves. Latent since the paddle became solid
   and surfaced by the horde's hp going up — a body that used to die on
   contact now lives long enough to be pinned, which is the usual shape of
   these.
7. rebuild the grid with the survivors.
8. balls: overlap fix for "the paddle slid into me", then up to
   `maxContactsPerStep` swept contacts in time order against walls, the
   paddle (only descending, only from above) and grid candidates. A body
   hit this step is excluded from the rest of the step; a piercing ball
   also skips a body it hurt within 0.15 s. Ball loss below `loseY`.
9. STARTLE: one grid query per live ball for bodies it passed close to, each
   given a recoil direction and a small cower on a per-body cooldown.
    **THE BALL POOL IS SLOTS, NOT A LIST** (2026-09-20). A multi-ball
    snapshots the balls it is splitting before it spawns any — a ball it
    makes must never be one it splits — and it did that as
    `for (let i = 0; i < aliveBalls(); i++) balls[i]`, a COUNT used as an
    INDEX BOUND. Live balls are not packed at the front: `serve` and
    `freeBall` take the first FREE slot and a ball is lost from wherever it
    was, so once the low slots emptied the survivors sat above the bound and
    the split walked dead slots — half a drop, or nothing at all. It came
    back on the next fresh serve, which is why it read as intermittent, and
    it was REPORTED FROM PLAY rather than caught here: the reference player
    barely loses balls, so `npm run levels` moved by two seconds on two park
    levels with the fix in. A harness that plays well cannot find a bug that
    needs playing badly. The sources go into a preallocated `splitSrc` now.
    Pierce and blast were checked at the same time and are sound — both are
    scalars on `mods`, neither indexes the pool — and no other loop in the
    sim is bounded by a function call.

10. drops fall, are caught by the paddle box, or leave. A kill ROLLS for one
    (`rollDrop`), and the roll is gated by a floor between two drops
    (`CONFIG.drops.floor`, 2026-09-19) — checked BEFORE the roll, so a kill
    inside the window spends no number and the same seed and input log still
    replay; `Sim.dropReadyAt` is therefore replay state and `hashSim` folds
    it. It gates the roll alone: a find carried out of the last board still
    falls at the opening, through `dropAt`.
11. pierce expiry, `threat` (how close the nearest body is to the line),
    outcome — cleared when nothing is alive AND nothing is still to walk in.

Events are a pooled ring (`sim.events[0..eventCount)`) valid until the next
step; `view.consume`, `fx.consume`, `hud.consume` read them once per step.

## Determinism

Every body carries its OWN `Prng`, seeded from (run seed, encounter seed,
slot). That is deliberate: a shared stream would make a drop roll depend on
how many zombies happened to be alive when a body last changed its mind, so
the same input log would diverge the moment anything about the horde was
retuned. The sim consumes only `Prng` for chance and never reads a clock.
`hashSim` folds float *bits*.

**And every engine computes it alike** (`sim/exact.ts`, 2026-09-23, the
leaderboard's first step). ECMAScript leaves `Math.sin`, `cos`, `hypot` and
`pow` implementation-approximated, and the sim used all four (the serve and
the return angles, a split, the arc's and the burn's reach, the pull, a
ball's charge, a burn's decay) — so a replay was bit-exact on one engine and
not across them, which a leaderboard cannot live with: the player may be on
an iPhone (JavaScriptCore, in Safari and in an iOS app's web view) and the
server that checks the run is a Worker (V8). The sim now takes fdlibm's
kernels for sin and cos (a Cody–Waite reduction, then the polynomials — the
route this note named when it said the upgrade was there if cross-device
replays were ever needed), `sqrt(x² + y²)` for hypot and repeated
multiplication for a whole power: `+ − × ÷` and `sqrt`, which IEEE 754
rounds exactly on every chip. The autopilot keeps `Math`'s functions,
because it makes INPUTS and the recorder logs what it made. Measured: a
scripted player on the Lodge's siege on every ball and shield row, 19 runs
of 150 s, lands on the same hashes in node (V8), Bun and WebKitGTK's `jsc`
(both JavaScriptCore) — and on the old maths the two engines disagreed on
every run, because their own `sin`, `cos` and `hypot` differ over the same
20,000 inputs. `npm run engines` is that check, and fails on any
disagreement. The change is chaos, not tuning: over 30 siege seeds the
reference's mean wave went 31.7 → 31.1 and over 60 street nights 60 dawns →
59; over all 57 levels the totals read 38 lives and 199 through before and
37 and 202 after, with the Park's Medium band flipping on three edge boards
as CLAUDE.md says it will.

**The drag is on a grid, and a log is bytes** (`snapTarget`, `encodeFrames`,
`decodeFrames`). A pointer's target reaches the sim snapped to 1/256 of a
unit (about a sixth of a CSS pixel on a phone) and the recorder logs the
snapped value, so a log holds small whole numbers that replay exactly. In
bytes each frame is a byte of flags with the ticks since the last one folded
in, plus the target's move as a zigzag varint while a pointer is down: a
fifteen-minute siege played by the reference is 17,257 frames and 37.8 KB
(12.6 KB deflated) against about 1 MB of JSON, and replays in 0.76 s of V8.
`decodeFrames` answers null for anything that is not a log, because a server
reads bytes from anyone.

## The entry corridor

The arena is 9 × 24, and that is the BALL's box: walls at x = 0 and x = W, a
ceiling at y = H. The set keeps going past the ceiling for another 9.5 units,
and that stretch is where bodies appear and walk in from. There is no back
wall, because the horde has to come through where one would be; what marks
the ceiling is a flat SILL on the ground — the ball bounces off it, bodies
step over it, which is the arcade's own answer to that asymmetry.

The murk hides the join, and it is stated UP THE LANE — `render/fog.ts`
replaces three's fog chunks outright, reinterpreting `fogNear`/`fogFar` as
arena units; `render.fog` is the shape and the hour's `fogSpan` stretches it.

**Depth fog was the wrong question.** The camera looks down the lane at a
pitch, so a point higher off the ground is NEARER it than the road beneath —
a standing body's head is a good half-metre of view depth closer than its
own feet. Three's fog therefore ate the road and the legs and left the heads
clear, which read as grey dust lying on the ground with the horde standing
on top of it. Distance up the lane fogs every fragment in a row equally,
whatever its height and its x, so a body fades as one thing; and it is the
easier thing to author, since arena units are what the rest of the game is
written in. (The old derivation existed only because nobody can hand-type a
view depth.)

**And it thins as it rises**, halving every `fog.half` units, which is the
difference between fog and a fade: it LIES in the street, so the road at the
far end goes before the crowd standing on it and a distant rooftop still
shows through. Nothing in play is ever fogged (`fog.from` puts the near edge
clear of the sill) — that is a fairness rule as much as a look.

**And a second close, the DEEP HAZE, takes everything** (`fog.hazeDepth`,
2026-09-16): the same curve over a longer run, with no height term, so by
the corridor's end the facades' tops and the far lamps' posts have gone the
way the road did, and the set ends in a backdrop painted the haze
(`stage.ts`). The two combine as transmittances. It exists because the
corridor's end is ON SCREEN since the camera came down — under the old one
it sat above the top of the frame, and a rooftop that never resolved was
never seen not to. It PLATEAUS at `fog.hazeMax` (0.93) rather than 1: what
stands up out of the murk at the far end keeps a few percent of its own
colour, which is a silhouette — the junction's roofline against the
backlight, the last lamps' pools as faint warm patches — while the murk
still closes fully at ground level, so the far road is gone and a body
still appears behind the curtain. The things drawn unfogged because they
are additive (the mist quads, the lamps' halos) take the same curtain by
hand, through `hazeAt`, since fog on an additive sprite adds the haze to
what is behind it and brightens the very end it should fade into; the
fire's halo is exempt, being the one glow meant to come through.

**And it closes as `1 − exp(−k·u²)`** on the fraction `u` of the way from
`fogNear` to `fogFar` (`fog.close`). The square is borrowed from the sibling
kit's `exp(−τ²)` and is deliberately unphysical: what it buys is a FLAT FOOT
and a fast close, which is exactly the pair this game needs and cannot get
from Beer-Lambert — that would have to fog the near field to make the far
one dense, and the near field is the one thing that may never be fogged. At
k = 5.3 the far end saturates on its own, which is what retired `fog.over`,
a constant whose only job was to make a smoothstep finish early.

**And it is TWO COLOURS, not one** (2026-09-14), which is what finally
killed the seam. One fog colour was being asked to be both the air in the
street and the thing the far end resolves to, and it cannot be: match the
sky and there is no murk, differ from it and the road's far end meets the
background at another value — and that difference IS a line across the
picture. It drew one, right where the sill is. So `SkyDef.fog` is the MURK,
the air at road level, and `SkyDef.haze` is what everything resolves to and
what the background is painted. A fragment takes whichever pulls harder:
height (a rooftop is against the sky, not in the street) or distance (the
closed end IS the sky). Near and low is the murk; far or high is the haze.
The split is the sibling kit's ground-mist/distance-haze one, and its rule
that the haze must equal the horizon exactly, for exactly this reason.

The murk must also sit at or under the ROAD's own value where the fog
begins, or the leading edge lifts the road and draws the same line by the
other route. `test/sky.test.ts` pins the murk under the haze at every hour;
the road end of it is a matter for the shots.

**And its edge WANDERS** (`fog.billow`, `fog.mottle`). Fog of one variable
is a horizontal band across the screen however well the other two are
shaped, and it read as one — a straight leading edge over a flat interior.
A standing wave field in world xz moves the near and far edges TOGETHER, so
the murk reaches down the street in tongues and pulls back in others while
its depth stays the same everywhere (moving them apart would thin the fog
exactly where it reaches furthest, which is backwards — a tongue of fog is
the thick part). The same field shades the murk's own colour, which is the
only thing the deep end can vary by: past the leading edge the fog is
saturated and has nothing left to thin. It is four sines rather than a noise
texture, because a texture is a sampler, a sampler is a uniform, and a
uniform is a list of materials to remember. Static, too — the mist drifts
over it, the litter blows through it and the horde walks into it, and
drifting it would want a clock.

It costs one varying and one uniform, the haze — which is bound on
`Material.prototype.onBeforeCompile`, so every material inherits it and
there is still no list. The two that set their own hook (`render/cel.ts`,
and the road's in `set/scenery.ts`) shadow the prototype and so call
`bindHaze` themselves; forget it and that material's far end goes black,
which is loud rather than silent. It is a ShaderChunk patch and not an
`onBeforeCompile` because fog has to reach every material in the game, and a
per-material list is one somebody eventually forgets to add to — which fails
by quietly not fogging one thing. The mist quads
(`scenes[].haze`) are what give the murk its texture; a smooth gradient
alone reads as a wash.

### How a corpse comes to rest, and the bound on it

`corpsePose` draws a sprawl row and varies it per body; `flattenCorpse`
presses the result into the ground plane. The pose is a picture and only
`npm run shots` can judge it. The BOUND is testable, and it was wrong.

The press clamped each joint on its own (`CORPSE_RISE`), and X accumulates
down a limb — an upper arm at 0.35, a forearm at 0.8 and a finger at 0.35 are
each comfortably inside that clamp and sum to 1.74 radians of raised arm.
Measured over 87 settled corpses on ten boards: the worst stood at 56 % of
its body's walking height, propped on one elbow, and nine of the 87 were over
the 47 % `scripts/shots.mjs` recorded as the maximum. That figure came from
three boards and was a sample reported as a bound.

`CORPSE_RISE_CHAIN` caps the summed rise from the root down. **What it is not
is the whole story**, and the measurement is the only reason the value is what
it is: capping the chain at `CORPSE_RISE` itself moved the worst case by 0.3
of a point. Each bone has a base rotation premultiplied at its pivot, so a
local X is not world-up, and an arm's height comes as much from its Z splay
and the row's `roll` as from these eulers. 0.45 — with the rows' rolls down a
little and the fingers' lift cut, both of which were stacking on top of the
same arm — takes the same 87 corpses to 27–48 %, median 32 %.
`test/corpse.test.ts` pins the cap and, in the other direction, that a limb
still comes off the road at all, because a body pressed perfectly flat reads
as a plank.

**Which body draws which sprawl keys off the corpse SLOT** —
`gaitSigOf(c.id * 7 + c.gen * 13 + j)`. So any change that reorders the deaths
reshuffles every pose on the board. That is how this surfaced: a fix to the
ball's launch shifted the kill order, a body drew a different row, and the
guard caught a pose that had been reachable all along.

### The attached ball, and the one place it lives

`Sim.stickToPaddle` is the only thing that decides where a waiting ball is,
and it holds it a `NUDGE` CLEAR of the paddle rather than tangent to it.
That clearance is load-bearing, and the bug it fixes is worth keeping
written down because nothing about it is visible in the code that broke.

`circleOverlapsAABB` asks `ex² + ey² < r²`. A ball resting exactly on the
paddle's top makes that `r² < r²` — false in arithmetic, and a coin toss in
doubles. Whenever it landed true, `moveBall`'s push-out ran on the first
tick after the ball detached. It measured a vertical overlap of zero (the
shallowest axis, correctly) but the ball was travelling UP, and the `b.vy <
0` that used to sit in that branch's condition made it fail — so it fell
through to the horizontal branch and flung the ball to the paddle's edge. A
launch from a standing start at the centre of the arena moved the ball 1.27
units sideways in one tick: three and a half ball diameters, and the ball
appeared to teleport off the side of the paddle.

Two things came out of it. The clearance, so the question is never asked at
the tangent; and the split of WHICH AXIS from WHETHER TO BOUNCE in the
push-out, because the top being the nearest way out is a fact about geometry
while being struck by the paddle is a fact about direction, and one
condition cannot answer both. `test/balls.test.ts` pins all three
behaviours, and all three fail against the old code.

## The set, and adding a scene

`CONFIG.scenes` is a row per place, the same shape of table as `zombies` and
`balls`; an encounter names its row in `scene`, and the sim never reads it.
Everything in the row is presentation — ground, the lamps' colour and
strength, which lamps are real, stains, litter, haze, the backlight, and a
short list of DRESS RULES (`place`, `repeat`, `line`, `scatter`, `facade`)
that `set/dress.ts` runs into boxes. The LIGHT is not in the row: key, fill,
fog, the cel floor and the horde's tint are the hour's (`CONFIG.sky`, below),
so the same street is a different picture at midnight and at nine. A rule that runs up
the lane takes `from`/`to`, or omits them and gets the whole set, so "all of
it" cannot fall out of step with `render.corridor`. Props are box lists in `set/props.ts`
exactly as bodies are bone lists in `body.ts`, so a dressed street is one
cel InstancedMesh plus one unlit one for the parts that glow, and the whole
set is ten draw calls whatever is in it: road, two pavements, props, lit
boxes, decals, painted pools, halos, haze, litter.

Presentation numbers that are the same wherever a board is played — pool and
haze brightness, the dead-lens level, the contact-shadow throw, the flicker
and blink shapes — are `CONFIG.set`; what differs by place is the scene row.

**The street has a story, and every prop serves it.** Halloway Street is
an evacuation corridor that was cordoned down the middle of the road — the
one premise under which a barricade running ALONG a lane makes sense. So
the traffic is nosed toward the player because that is the way everyone
ran (`PropDef.flee` — the `line` and `scatter` rules both honour it), a
dead patrol car sits on the pavement, and the checkpoint on the APRON
below the breach line — sandbags with a gate, a floodlight on a generator,
painted light aimed up the street — is the cordon's last line. The lane
test knows the apron: below where the ball is lost and a body leaves, the
checkpoint may stand. The road itself stays plain: arrows, a stop line and
a crossing were tried, and on a phone the lane is the whole picture, so
they were clutter in the one place that cannot afford it.

**A box has an orientation, not a yaw.** Every box the dresser stands
carries a quaternion (`Dressing.qx..qw`, three's convention, handed to the
instance as it is), so a prop can lean (`Tilt` on a `place`/`repeat`:
`pitch`, `roll`, or a random `lean` — along the lane only, so a post beside
it cannot lean into the ball's box, which one did) or lie on its side
(`PropDef.topple`, a chance per scatter), and is DROPPED until its lowest
corner touches the ground (`propBounds`). Tests read a box's footprint
through `boxBounds`; nothing reads a yaw. The quaternion maths lives in
`math.ts`, shared with the body table.

**Footprints are rectangles.** A disc round a car fenced off half a
pavement, and no car ever found room to park until 2026-09-14.

**Things found together are a `cluster`.** An anchor placed like a
scatter, then satellites at offsets in its own frame, jittered, each with a
chance and each only if it fits on the pavement and clear of what is
already there: bins round a dumpster, a bench with its newsbox and bin,
cones round a sawhorse. The pavement reads as used, not sprinkled.

**Some boxes move on the wind.** A `PropBox` with `flap` swings about its
top edge (a tarp's loose side). The dresser records them with a phase of
their own; the scenery poses them every frame under a slow gust and a
quicker flutter, so nothing moves in step. Litter and mist move too; the
rule is that nothing in the picture is entirely still. (A run of police
tape in three bowing pieces was tried and read as a broken yellow line.)

**A building is its roof.** Under this camera a front is only seen where
the segment before it is shorter, so a facade is mostly a roof: a surface
of its own colour inside the parapet (`roofPaints`) and clutter at
`roofDensity` per square unit from `roof` (AC units, vents, tanks, hatches,
skylights), each readable from its top.

**The walls are a barricade line.** Under a camera looking straight up the
lane a face toward the lane is near edge-on — the old 0.5-high wall slabs
never read, and the ball bounced off nothing (the perspective camera shows
those faces at a grazing angle now, which helps, and changes nothing about
the rule). What reads is a thing's TOP and its face toward the paddle, so
the `line` rule lays pieces with a wide
top and a profiled end (Jersey barriers, sandbag walls, plywood hoardings,
the odd abandoned car) end to end along the lane's edge, each placed at its
own half-width so its inner face IS the edge. `test/dress.test.ts` walks
both sides and fails on any gap wider than a ball. The wall-hit effect
throws grey chips for the same reason: the face the ball struck cannot be
seen, so the contact has to be heard.

**The flanks are as wide as the widest frame can see (2026-09-20).** The
street's flanks are pavement and then facades eight deep, so a wide window
is full of building to its corners; the park's were lawn to 9 beyond the
gutter and then nothing, and on a 1440 × 900 window the top corners were
black. Measured rather than guessed — the frame's edges unprojected onto
the ground through `__zb.camera`: that window sees x −15 to 24 at the top of
its frame (the lane is 0..9), a 1024 × 768 one −13 to 22, a 932 × 430
landscape phone −22 to 31, and a 393 × 852 phone −3 to 12. The park's
`pavementWidth` went 9 → 22, so the lawn reaches what the widest frame
sees, and the far treeline's `reach` 18 → 27 to span it. The outer band
(x 19 to 32, and −10 to −23 in the garden) is dressed THINNER than the
promenade — a second, looser rank of oaks, a few trees and bushes loose on
the grass, and the park's EDGE: a hedge with the wood rising behind it on
each side, so the set is never seen running out the way the street's
facades never are. It is the middle distance, seen only at the edges of a
wide screen, and a lawn that is a wood to its edge is a wall again. A park
board went ~1400 prop boxes → 2150–2300, so `pools.props` went 2200 → 3000
(capacity, not cost); nothing about the phone's picture moved.

**The ground has a height per side (2026-09-18).** The park's left flank
is a sunken garden nine tenths of a unit BELOW the road (`ground.drop`);
its right is a lawn above it. `groundHeightAt(scene, x)` in `dress.ts` is
the one question — the dresser's `put`, the litter, the painted pools, the
stains and the rats all ask it, and `scenery.ts` sets the
left ground plane's height from it. The retaining wall is a `repeat` that
stands on the lower lawn with its cap a hand above the path; the steps are
a prop whose treads are authored BELOW zero. A fallen body (`Corpse.fell`)
is dropped the terrace's depth by the puppets after the ground lift, which
is measured against the road — unless the drop is a VOID (the Last Lodge,
`ground.drop.void`), where there is nothing to land on: `intoTheVoid`
takes the body over the rail, lets gravity have it with a drift and an
end-over-end tumble about its middle, and shrinks it away at
`render.abyss.seconds`, publishing its progress and position
(`Puppets.abyssAt`) for the view to shed pixels from (`vfx.derez`).

**A line rule has sides, a trip and something fallen (2026-09-18).**
`left` and `right` name each side's pieces (the park's railing and
balustrade); `fallen` is what lies in the BOARD's gap where the line lays
nothing — the street's toppled jersey, the park's flight of steps — placed
at the lane's edge on the span's centre; `trip` is what runs along the
board's trip (`EncounterDef.trip`), the knee-high edging the ball rebounds
off and a body goes over. `scatter` and `cluster` take a `side`, since the
park's garden and lawn are different places; `treeline` is the park's
`crossing`, trees across the lane's end with some depth to the row, at
whatever height the ground is there; and a `PropBox` may `roll` about the
prop's z, which is what lets a tent's roof slope.

**A crowd is bodies on the board (2026-09-18).** A far crowd of
silhouettes — a mass in the murk beyond the ceiling, then bands pressing at
the railing and climbing out of the garden, gameplay-blind on the rats'
rule — was built and cut the same day: two draws and a per-frame walk for
something that read as clutter at the top of the frame and as competition
at the fences, with nothing to hit. What replaced it is `SceneDef.horde`:
a place says how much horde its boards bring (a multiplier on the threat's
budget, a cap on the board at once under the live pool, and a PACE that
stretches every wave's arrival in the generator's `waves` — the sim is
untouched), the live and corpse pools went to 96 so the puppets can hold
it, and the street keeps `board.maxBodies` and pace 1 so its nights are
unchanged. The pace is what makes the rounds long: a crowd fed as fast as
it is put down is a short round however big it is, because a ball puts
down one a contact and in a dense crowd every flight is a contact.

### The temple: a place in space (2026-09-22)

The Illuminati is the third row and the first place a new player sees, and
the set claim held once more with three additions to the row, none of them
a renderer. **A PLACE MAY OWN ITS SKY** (`SceneDef.sky`: frames and a rate
of its own in place of `CONFIG.sky`'s; `skyAt` takes the frames it blends
and `scenery.ts` runs the clock at the place's rate — 0 here, one cold
frame, so the dawn never comes and nothing that keys off the hour moving
ever fires). **THE FLANKS MAY BE NOTHING** (`ground.drop.void`: the pavement
meshes are hidden, and `drop.sides: 'both'` drops the right flank as the
park's left already dropped, so `groundHeightAt` puts everything dressed
there six units down; a void without the drop is not a state, which is
why the flag lives on the drop — and what the void HOLDS is not dressed at
all since 2026-09-22 (below, *beyond the platform*)). **AND THERE IS A SKY** (`SceneDef.stars`, `render.stars`,
`render/stars.ts`): points on a SHELL round the set, constant pixel size,
additive and unfogged, depth-tested so the platform occludes them — the
faint many, most gathered into a BAND (a galaxy edge-on), the bright few
drawn through the soft sprite so each has a halo, a NEBULA of large very
faint soft points in a few deep hues clumped along the band (one hue per
knot, whose overlap is cloud without a quad ever being stretched), a
RINGED PLANET as a sprite of a baked disc, and METEORS one at a time — and
the BACKDROP goes while they are on, since it stands across the whole sky
past the corridor painted a haze this place has none of. THE SKY IS LAID
OUT FROM THE CAMERA (`Stars.place`, on the first show): the frame is
thirteen degrees across on a phone and thirty on a wide window, so the
planet, the band's great circle and a meteor's birth are stated as points
of the FRAME and unprojected — a planet put at a direction projected to
three frames off the left edge (measured with `__zb.camera`). The wheel is
0.0003 rad/s: in a frame that narrow anything faster is a pan. Two shapes
were tried and measured before the shell: a textured quad on the sky (a
texel stretched over six hundred units at a grazing angle is a grey
smear) and a floor of points below the set (bunched at the horizon,
nothing under the eye; a dozen stars on a wide window). **AND BETWEEN THE
PLATFORM AND THE STARS** (`SceneDef.beyond`, `render.beyond`,
`render/beyond.ts`, owned by the stage beside the stars and shown by the
scenery the same way; the siege's pressure handed in by `Stage.pressure`
from `main.ts`): one idea — the lodge is the last place the simulation
still renders — mirrored about the lane in marble and one cyan, seven
draws, none lit by a GPU light and none in the depth pass. THE SHELF is
`render/penrose.ts`'s tiling (Robinson triangles subdivided by the golden
ratio from a wheel of ten, paired on their bases into rhombs, the RIBBONS
found by a union–find per edge direction over shared edges), centred on
the lane's axis — a mirror axis of the wheel, so the two sides are exact
reflections — and kept where it lies past the lip: flat quads with each
tile's corner parameters, its render distance (distance out, a coastline
along the lane, a mirror-invariant hash), its tone and its two ribbons.
The vertex shader decides a tile's state against three thresholds in a
uniform (solid, flickering by a coin per tile per third of a second, sunk
to one plane, outline, gone) and the fragment draws the grout and the
outline from the tile parameters' derivatives; a SCAN is three neighbouring
direction-2 ribbons — straight rungs across the lane — lit from the rail
outward, pushing the render distance back where it passes. THE COLONNADE
is one instanced open cylinder: solid below a per-instance render height
lowered by the pressure, flutes and faint rings above it, both in the
fragment, drawn both sides (opaque, so no double draw). Its capitals and
Metatron's Cube are the LINES: one instanced mesh of camera-facing quads
(a segment's two ends in an object's frame, widened along eye × dir in
view space and lengthened by half their width so a solid's corners meet as
a knot of light), each object's turn a matrix in a uniform array of
sixteen — a frame uploads matrices and gains, never a vertex. The GRID is
one plane whose lines are drawn in the fragment (`fwidth` for the
anti-aliasing, faded where they would crowd into moiré and by distance
from the eye) with four RIPPLES in a uniform array; a body the void
reclaims (`Puppets.abyssAt` reaching 1, in the view) rings it where the ray
from the eye through its last place meets the grid. PENROSE'S TRIANGLE caps
the last pair of columns: three boxes in an open chain whose free ends lie
along the local (1, 1, 1); the camera never rotates, so that diagonal is
turned onto its z every frame and the triangle rolls about it, and the
vertex shader scales each point's view x and y by its depth over the
centre's — an orthographic view along the camera axis — so the two ends
meet exactly; where they meet, the nearer beam's fragments are thrown away
wherever the farther lies behind them along the view (a slab test against
a box a hair SMALLER than the beam — a hair larger lost the grazing
fragments and left a line of sky), which is how a solid corner draws. The
right-hand one is mirrored in view space about its own centre and culls
front faces. Every custom shader here takes the deep haze per fragment by
the game's own law (`hazeLaw` in `fog.ts`), and none names a uniform
`uHaze`, which `fog.ts` binds over. The geometry is pure (`sacred.ts`,
`penrose.ts`) and held by `test/beyond.test.ts`. **AND THE
TORCHÈRES BURN** (`PropGlow.mode: 'fire'`, `SceneDef.lamp.fire`,
`SET.torch`): a fire with a real light behind it joins the lightmap's
flickering group, which a place whose lamps are fires makes BREATHE
(`fire()` in `scenery.ts`, the backlight's slow wander) instead of
stuttering as the street's dying sodium does (`FLICKERS` names the group's
modes), its halo wanders on its own phase, and the scenery spawns the
fire rows of `vfx` over its coals from A SPRITE POOL OF ITS OWN
(`createSprites` a second time): the board's pools are chrome and hide
under a screen, and a torch burns on under Tonight's window. The flame
was two lit boxes before, and a box is not a flame. The paved walk over
the gutter (`templepaving`) is what stops the checker at the rail: the
road plane is the lane plus its gutters, and a repeating tile does not
know where the lane ends. The floor itself
is one grain term: `GrainDef.checker` and `checkerDepth` make the road's
tile a checkerboard by darkening alternate squares, the light square held
under a cream ball's value by test. Ten props — the ledge and the flat
MARGIN, the one thing that lies in the lane (an eye on the apron and a
hexagram mid-lane were laid and taken up the same day: a mark in the lane
is where the eye goes), turned balusters in boxes (a round one apiece is
378 of them), the two Doric pillars with fluted shafts and lit globes
(four and a half diameters tall — at six the globes sat under the margin's
score on every phone, measured on the still), the colonnade's column, the
torchère on its pedestal, the pedimented door with its standards on the
air (the fragment in four kinds and the island with a light on it went on
2026-09-22, for `beyond`) — and the pillars stand on the platform at the porch, because at x −1.75 they
stood past the gutter and were dropped into the void with everything else
there. THE TABLE'S ORDER IS NOT THE
SHELF'S: `illuminati` is the last `SceneKind`, since a campaign's seed
hashes the table's index and the Street's boards must stay the Street's;
`placeOrder()` (the free places, then the rest) is what every shelf reads.
`test/illuminati.test.ts` holds the place, the edge, the set and the floor.

## Frame hygiene

A phone reported freezes, "mostly at the end of the match" (2026-09-22).
Measured on the desktop with the CPU throttled 4× through CDP, playing real
boards in real time with the autopilot (scratch scripts, not a harness):
long frames with the main thread's own profile across them, three's program
list watched for growth, the heap sampled with collected objects included.
What it found, and the rule each finding left:

- **The light setup never changes mid-game.** three keys every lit
  material's program on the count of visible lights, and recompiles all of
  them when it changes. The breach line's point light was HIDDEN whenever
  its red faded — at the end of every cleared board — which recompiled the
  whole scene at exactly the moment the player called a hitch. It is no
  light now (`render.breachLight`); nothing may toggle a light.
- **Every shader is built at boot.** Nothing is drawn under the title, so
  the first Tonight built thirteen programs and the first frame of PLAY
  five more (the shield, the ball, the pickups, the rings, the sprites).
  `main.ts` calls `compileAsync` as soon as the first board is dressed (it
  walks every object, the hidden chrome included, against the lights as
  they stand) and then draws one frame under the title for the depth
  programs and the first uploads. Measured: all twenty programs exist before
  the title is dismissed; none is built in play.
- **No transparent DoubleSide material.** three draws one twice a frame
  and sets `needsUpdate` before each draw, re-deriving its program key — the
  hit rings' pool did that for the whole game (`fx.ts`), the largest single
  source of garbage the sampler found.
- **The audio graph is built in idle time.** It was built inside the first
  gesture — three noises, the slow wobble, the context — and a place's room
  the moment the context ran: one long task on the tap that pressed Play.
  An AudioContext may be made without a gesture (it starts suspended), so
  `createAudio` builds the graph and every place's room in idle slots at
  boot, and `unlock` only resumes it and blesses the music decks.
- **Opening a board is cheap.** `bakeLampMap` asked every lamp of every
  texel of the ground; each lamp now sums into its own reach's box, in lamp
  order, so the bytes are identical (checked against the old bake on forty
  random layouts). `audio.place` no longer rebuilds the bed for the same
  place. The tap that opens a board went 80 → 54 ms at 4×.
- **The frame allocates as little as it can.** Steady state (after thirty
  seconds, so V8 has optimised what it will — a minute is safer, see
  "Rendering budget rules"): 2.95 MB/s and 24 minor GCs in
  25 s before, 2.01 and 17 after. The rules the audit left, each measured
  A/B on a headless copy of the sim and the rigs: no `Math.hypot` in a
  per-frame path (V8 boxes its result, ~54 B a call — `shadowAt` alone was
  ~310 KB/s); no default parameters on the pose writers (`gait.ts` shares
  `set`/`setX`/`addXPair`/`setFingersX` with `bearer.ts`, which had its own
  copies), because a writer with defaults is too big to inline into a long
  pose and every call past the budget boxes its numbers; no array literal
  and no `for…of` over one in a per-frame path; a scratch object for what a
  non-inlined function takes (`Puppets.gaitIn`, `shieldPart`'s vectors,
  the rats' parts, the ball's wake rate); `qMulTo`/`qAxisAngleTo` for what
  turns every frame; the sim's `outOfBox` takes the box whole. What is left
  is mostly three's own uniform uploads — V8 boxes a number crossing into a
  WebGL call — which is the floor for any three.js game.

## Shadows and light

Two systems, split by who is casting. **The KEY has a real shadow map**
(`render.keyShadow`, 2026-09-14) — one directional light, one orthographic
box, 1024² on a phone and 2048² on a wide window. **Every lamp still throws
a sprite**, because eight lamps is eight depth passes and that is plan §3's
budget rule doing its job. There is no GPU point light in the scene at all
since 2026-09-22 (the breach's was the last; see below).

**Why the key is the exception to §3.** A shadow map costs (casters × the
light's own pass) and is usually unbounded on both. Here neither is: the
camera only ever slides over a 9 × 24 arena — a unit either way with the
paddle, a dolly for the ending, a slide under Tonight — so ONE box holds
everything it can see and there is no cascade, and everything in the set is
boxes, the friendliest geometry a depth pass gets. Measured by flipping
`keyShadow.on`: two draw calls and ~30 k depth-only triangles a frame.

**Its darkness and softness are the hour's** (`SkyDef.shadowStrength`,
`shadowSoft`, 2026-09-16). One strength (0.86) for the whole day was right
under the moon and a slab by day: at noon the hemisphere fill is bright, so
a cast shadow should be light, blue and soft, which is what BotW's midday
shadows are and why its world never looks lit by a lamp. Since the night
pass the moon's is 0.9 and its edge crisp, because the moon carries the
night now and a long hard shadow down the lane is the picture's best idea.

**The low quality, and what it was (the night pass, 2026-09-22).** The key's
shadows read as low quality on every screen, and it was two faults hiding
each other. (1) THE FILTER: three r186's PCF is five hardware-compared taps
on a Vogel disk rotated PER PIXEL by interleaved gradient noise — a sampler
meant to be averaged by a temporal pass, which this game has none of — so
every penumbra was a stipple and a soft facade's shadow was a screen-door
grid. (2) THE BOX: one fixed square 56 units across, round the whole set,
which a phone's 1024 map spent at 5.5 cm a texel on a strip of street
perhaps sixteen units wide. The hours' radius had been authored at 4.5–6.5
TEXELS because a smaller one showed the coarse map's stair-steps — which
spread the noisy taps over ten texels, which is where the grain came from.

What replaced them:

- **`render/shadowmap.ts` patches three's PCF lookup** (a ShaderChunk patch,
  so it reaches every receiver, imported by `stage.ts` before anything
  compiles; it throws at boot if three's seams move). A FIXED pattern — the
  same taps at every pixel, nothing to average, nothing to crawl — of a
  centre and two rings of eight, each tap a hardware 2×2 compare, weighted
  toward the middle. It SCOUTS: the centre and the outer ring go first, and
  where all nine agree (fully lit or fully shadowed: nearly the whole
  screen) that is the answer; only a penumbra pays for the inner ring. Nine
  taps almost everywhere, seventeen on a thin band. The outer ring is eight
  because a shadow edge entering between four scouts at 90° is inside the
  kernel before one sees it, which draws a contour at the outer edge of
  every soft shadow; at 45° it is about 1 % of the kernel's weight.
- **The box is FITTED to the view, every frame** (`fitShadow` in
  `stage.ts`, from `scene.onBeforeRender`, which three calls after the
  scene's matrices and before the shadow pass, with the camera being
  rendered). A directional light's shadow on a receiver sits at the
  receiver's own place in the light's frame, so the map only has to hold
  the RECEIVERS in view: the four corner rays met with the ground and with
  a plane `fit.high` above it, into the light's frame, a square round them.
  Its up is the lane (the long strip a phone sees lies along one axis), its
  side is quantised to `fit.step` and its centre snapped to whole texels,
  so the follow and the dollies slide it by texels. Never bigger than the
  old square (`extent` is now the clamp). A ray that comes down is taken
  all the way and the box is bounded up the lane where the murk has closed
  over the road (`fog.far` and its billow) — a cap on the rays' length
  stopped it short of the far road a view up the lane shows, found in review; and
  it reaches down to the place's lowest ground (`Stage.shadowFloor`, the
  temple's void six units under the road). Measured: 2.4–2.7 cm a texel on
  a 430 × 932 phone's street and Park, 3.7 on the temple; 1.9–2.3 on a
  1440 × 900 desktop.
- **`shadowSoft` is a width in the WORLD**, turned into three's texel
  radius through the fitted texel, so a phone and a desktop draw the same
  edge: 0.045 under the moon to 0.13 at noon.
- **The far end casts nothing** (`keyShadow.farCast`, `depthCutAt`). The
  moon comes from up the lane since the night pass, which is where the
  junction is — a row of fronts 6 to 15 units tall across the corridor's
  end, whose shadow at 24° is 34 units long: the whole street. It had been
  laying a slab over the lower lane since the junction was built, unnoticed
  while the moon was weak. The set's boxes wear a depth material that drops
  any instance whose centre stands past the corridor's end, in the vertex
  shader, so there is no discard; three copies an object's clipping planes
  onto whatever depth material it uses, so a world clip plane could not
  have been the shadow's alone.

The daytime keys also learned the canyon rule: 08:30 and an authored 15:00
sit high and nearer the lane's axis, so a facade's shadow is a strip along
one kerb rather than the whole road (which is what the blend from noon to
five had been doing on its way round), and the night's moon came round to
352° for the same reason.

**The breach line's light is painted** (`render.breachLight`, 2026-09-22).
It was the scene's one GPU point light, and two things were wrong with it:
the bearer stood inside its reach, so the player's own figure was washed
maroon on every board — and the Neutral curve, finding a red channel over
its knee, pulled the other two down with it, so his lit rim measured darker
under it than without; and three's forward path evaluated it on every lit
fragment of the frame to paint one patch of road. Now it is the lamps'
vocabulary: a band of light IN the road along the whole line (the ground
light, below), stepped like every pool, breathing with the threat, and the
same red on the
bodies within reach of the line through the balls' per-instance term
(`Stage.breachLight()` read by `Puppets`). The bearer takes none of it.

**Light on the ground** (`render/groundlight.ts`, 2026-09-22). Every light
that lands on the road is summed INTO the ground material's irradiance and
stepped by one function. The lamps always were (the lightmap); the lights
that move were not — a ball's pool, a pickup's, a burning body's, the
Beacon's and the breach line's band were additive quads over the road,
flat discs with the asphalt painted out under them and lenses where two
met. Now `lampLit` (road and pavements) takes `GROUND_GLSL`: a loop over at
most `groundLight.max` moving lights (world x, z, radius; a colour × gain),
broken at the live count, plus one breach-line term. The moving lights'
falloffs are JOINED before they are stepped (`1 − Π(1 − v)`, colours
weighted by how much each lands), so pools that meet are one shape; each
keeps a smooth hot core under its source. `groundBand` steps a falloff onto
`bands` tones, `hard` of the way, with the edge eased over a pixel and a
half (`fwidth`, always in uniform flow) — and leaves the falloff smooth
under the first step, so a pool melts into the road; the threshold is
nudged by the surface's grain and a slow world-space wander, so an edge is
a shape. The lamps' skirts go through the same function; their cores stay
smooth. Writers call `Sprites.light` → `groundPool` during the view's
update (the ball rig first; a fire's pool leaves `spare` slots for the
pickups written after it), and the board's sprite pool — the one built
with `{ ground: true }` — publishes the list in its own `update`, which
`main.ts` runs after the view and before the render, zeroed while the
chrome is off. The stage writes the breach term (`breachGround`) from the
same `paintLine` that shows the line. A light that is not a lamp is gated
by `SkyState.night`, the hour's lamps before a board's scale, so the
blackout dims the lamps and never the ball. What went: three instanced
meshes of additive quads (the ball's, the pickups', the vfx lights), the
breach quad and its baked texture, and `poolTexture`/`bands`, a second
copy of the step in JS.

**What it changed.** The key came OUT of `set/light.ts` entirely — no
direction, no stretch, no weight — so a sprite is the lamps' shadow alone.
Leaving the key in would draw its shadow twice, once correctly and once as a
blob beside it. One light, one shadow system.

**And a sprite goes out with the lamps**, which is the subtle half and was
briefly a bug. A sprite's darkness is the sum of the lamps' PROXIMITY, and
proximity has nothing to do with whether any of them is switched on — so for
one commit every body on a daylight board drew two shadows: the real one
from the map, and a sprite thrown by lamps that had been off since dawn.
`shadowAt` now takes the hour's `lamps` gain and returns nothing to draw at
0. The props' baked sprites follow it through the same re-throw path, whose
trigger moved from "the key has swung" (meaningless now) to "the lamps have
dimmed" — same code, correct event. `test/dress.test.ts` pins both.

A sprite shadow is a quad stretched away from the light — the same answer
`glow.ts` gives for bloom, for the same reason — and a lamp's light is a
field asked three questions. `render/shadow.ts` holds the sprite; the maths
is `set/light.ts`, because it is arithmetic and imports no three, which is
what lets `test/light.test.ts` and `test/dress.test.ts` hold it to its
bounds without a GPU.

**A shadow's length is per unit of the caster's height** (`maxPerHeight`),
not one flat ceiling. The flat one was reached at every low-sun hour —
`1/tan(elevation)` ran past 8, so a runner wanted 11 units, a walker 13 and
a brute 16.7, and all three came out of the clamp at exactly 4.6. Every body
on the street threw the same shadow, which threw away the one thing a cast
shadow says in a top-down game.

**One field, three users.** `Casters` is a scene's real lamps and its key,
read out of a dressing once. `shadowAt` asks it which way a thing throws
and how far; `lampAt` asks how much lamp light lands on a thing; and
`bakeLampMap` asks the second question of every texel of the ground. The
answers go three places: the props' shadows are baked once when a board is
dressed and thrown again only when the hour has moved the key
(`shadow.rethrow`; the standing table is kept on the `Dressing` for it),
while `view.ts` re-aims the horde's every frame into the same instanced
mesh; the lamp light on the props is sampled once and written as one float
per instance, and on the horde every frame; and the ground's is a lightmap
— RGBA bytes, R the steady lamps and G the flickering ones, so one uniform
a frame stutters a group without touching the texture — that the road and
pavements multiply themselves by. Prop shadows are a SECOND PASS after the
rule loop, not stamped in `put`: a prop laid before the lamps would
otherwise be lit by a street that did not exist yet.

**The lightmap goes through the road, not over it.** It is added to the
Lambert irradiance (`lampLit` in `scenery.ts`, a patch where three's own
`lightMap` would sit) so the road's colour and grain multiply it: a pool
sits IN the road. The old additive sprite sat on it, flattened the surface
and was the same circle at every lamp; and a road pre-darkened for that
sprite could not take daylight either, which is why `ground.road` is now a
road's colour and not a night's. The map is sampled by WORLD position — two
uniforms turn a fragment's xz into a texel — so the ground needs no second
UV set and anything flat could read it. A lamp's throw is the physical
falloff of a source at its height with a steeper exponent for a head that
aims down, under a hood that ends it at `poolRadius`, stretched along the
lane by `poolStretch`; the flickering lamp shares the map with the steady
ones in another channel.

**A shadow is a colour, never black.** `shadowMaterial` (`render/shadow.ts`)
draws the ground MULTIPLIED by `mix(white, tint, darkness)`, where the tint
is the hour's `shadow` — blue by day, indigo at night — and the darkness is
the sprite's alpha times the material's opacity times, for the instanced
meshes, the instance's own value. A black quad over a road and over a lamp
pool darkens both "toward black", which reads as a decal; a multiply takes
the same fraction of light from each, which reads as less light — and it is
what makes a painted world read as painted rather than rendered. Two flags
on it are load-bearing: `toneMapped: false`, or the tone curve pushes a
multiplier of 1 down and dims everything under the quad's corners; and
`fog: false`, or the fog mixes the whole quad toward the fog colour —
transparent corners included — and every shadow in the corridor draws its
rectangle. Both were found on screen. Blood under a corpse is the same
material with its own tint, one per corpse slot (`view.ts`).

**The tone map is NEUTRAL, not filmic** (`stage.ts`). The cel material was
ported from the sibling kit without the tone map that goes with it, and that
kit states the reason in one line: a filmic curve desaturates toward grey,
which is the opposite of a painted look. What it cost here was every warm
hour — a 0xffb474 sunrise key at 3.6 came out of ACES as brown, the sodium
pools came out as mud, and the rot greens went grey against them. Changing
it is not free in the other direction either: ACES had been quietly
compressing two things that were simply too bright (the backlight's radius,
the lamps' ground gain), and both had to come down once the curve stopped
hiding them. That is what a tone map that does not desaturate is FOR.

**The rim** (`cel.ts`, `set.rim`): the sky's fill colour on every face that
is edge-on to the camera, falling off by a power. On a box world that is
the SIDES of everything, lit like a sky would light them, and it is what
keeps a body's edge off a bright road by day. BotW does it with a fresnel;
here the camera never moves, so it is one dot product per fragment.

**Clouds are GONE** (2026-09-14). There was a tiling soft cover the road's
direct light was multiplied by as it drifted past, sampled by world position
through the same patch as the lightmap. At `period` 34 the dominant blob was
~11 units across and the road is 9 wide, so there was never a cloud PASSING
— there was one permanent stain over the whole playfield, moving the road's
direct light by a quarter. It read as dirt, and it was most of why the
asphalt looked like a stained carpet. The grain has a hue of its own at 2.4
units and is the blob mottle that earns its keep; two blob mottles at two
scales on one surface is one too many. The texture, the four uniforms, the
shader line and the per-frame drift all came out with it — git has them if a
scene ever wants weather, and it will want a tile nearer the arena's own
width.

**The road reads as DRIVEN** (the road pass, 2026-09-17). The blobs alone
read as felt at noon, and the answer was not more blobs, it was DIRECTION
and GRIT: a `streak` grain term stretched along the lane (`GrainDef.streak`
— wear polish and tar drag; rectangular value noise, `value2`), the
per-texel grit and flecks lifted and the tiles raised to 512 texels (256
magnified past a texel per pixel in the near field and blurred to mush),
the wheel tracks darkened to visibility and a grime strip laid along each
kerb (`stains.tracks`, `stains.gutter` — decals, since an across-the-lane
profile cannot live in a square tile), and the centre dashes WORN
(`PropDef.wear`, applied in `put`: some short, some dim, some gone, rolled
off the dresser's stream). The 2026-09-16 lesson stands — the road stays
plain of MARKINGS (arrows and a crossing read as clutter) — this pass is
surface, not signage. And the camera gained one move outside play: the
MENU DOLLY (`render.camera.menu`), a slide down-lane under Tonight's tab
so what reads through the page is the mid-lane rather than the fogged
corridor (sized for the hero window, which the deck replaced on
2026-09-23), eased home before a serve matters; a pure translation, proved by the smoke
harness like every real-time claim.

**The road is TWO MAPS** (2026-09-17, `roadMacroTexture` in `ground.ts`).
The tile alone was judged twice and lost twice: a repeating square can
carry GRIT but never COMPOSITION — no wear that follows the lane, no crack
that wanders eight units, no pour that happens once. So the road multiplies
a composed MACRO layer, baked once per scene over the whole street at the
lamp map's own rect (the shader reuses `vLampUv`; one fetch, replacing the
short-lived anti-tile blend), by the small grain tile, which since then is
grit only (`roadGrain` retuned: blob and tint down, the macro carries
both). The macro's layers are a painter's, big to small: two warm/cool
washes, soft-thresholded pour zones, the wheels' four worn bands wobbling
as real wear does, grime rising toward each kerb, and a handful of cracks
WALKED down the lane by a Prng and splatted as soft strokes — kept
near-parallel to the lane, because a diagonal crack reads as a skid, and
kept faint, because at full depth they read as oil. The wheel-track and
gutter DECALS retired into the bake (a decal multiplied the hour's shadow
colour and could double-darken under the baked bands). Tar hairline props
and repaving-patch props were both tried on the road and CUT: a cel-lit
box on the Lambert road cannot hold a near-road value across every hour —
two lighting models, one target — and anything on the road that reads as
a THING fails. The arrows lesson generalises; only surface passes.

## The painterly pass (2026-09-17)

Two shader-level moves, both driven by the hour's existing table, both free:

- **The shade has a HUE** (`cel.ts`). The toon ramp's dark end pulls toward
  the hour's shadow colour (`SkyDef.shadow`, normalised to hue only) and
  blends to white at full light — warm light, cool shadow, the BotW
  painter's move, landing on every cel-lit thing at once because the ramp
  is shared. The lamp and glow bounce terms deliberately keep the SCALAR
  band (`celBand`): a sodium lamp shaded through a blue-tinted ramp would
  come out blue.
- **Everything grounds** (`set.grounding`): the last half-unit above the
  road darkens toward the same hue — painted contact occlusion, one line
  before the fog has its say. Bodies' boots, prop bases and facade feet
  all sit down into the street for it.

## The street breathes (2026-09-17)

`render/set/life.ts`, stood by `Scenery.show` on the dresser's seed and
updated beside the litter and the mist. A scene says how much life it has
(`SceneDef.life`); the motion's numbers are `CONFIG.set.life`'s. The laws:

- **Gameplay-blind.** Nothing collides, nothing reads the ball, and nothing
  may borrow a drop's motion signature — fast spin, stillness and heartbeat
  are taken (`drops.kinds`); a rat's scamper, a bat's flap and steam's slow
  rise are none of them.
- **Rats live on the INNER PAVEMENT EDGE of the FAR HALF**, both measured:
  the gutter was the first home and the barricade line stands exactly
  there, so a gutter rat played to an audience of sandbags; and the phone's
  frame converges on the paddle row, so near-lane pavement is off its
  screen entirely. Three boxes — body, head, swishing tail — that sit up
  at rest, stretch into the sprint, and dash with a dart-stop-dart hitch;
  they take the lamps' light and cast the key's shadow like everything
  else. THE BALL IS A PREDATOR'S EYE: a glow landing within `rats.fear`
  bolts a rat away, flat out, no hitches — read from `SceneLight.glows`,
  the light the ball already throws, never from the sim.
- **Bats fly the DARK HOURS only** (`sky.lamps` gates a flight): a loose
  three-to-five crossing the far lane between long silences, each WEAVING
  on its own sine and BANKING into the turn (the weave's derivative is the
  roll), wings beating asymmetric — quick downstroke, slow recover — with
  the body knot riding the beat.
- **Steam leans down-wind** as it rises off the grates — three puffs a
  vent, harder in a gust — soft additive quads billboarded about Y, taking
  the haze by hand the way every additive thing does.
- **The wind GUSTS** (in `scenery.update`): two incommensurate sines summed
  and floored — a pure function of time, deterministic under a stepped
  clock — so every twenty-odd seconds the litter's drift, its hop chance
  and the props' flap all kick together and die back.

Cost: one InstancedMesh of boxes (cel material, casting nothing) and one of
steam quads — two draws — and a Prng per board.

**Lamp light on a thing is EMISSIVE, not albedo.** The cel material takes
an instanced float, `lampLight`, and adds the thing's own colour times the
lamps' colour times it (`cel.ts`). Emission because a lamp has to light the
shade side of a body walking under it, and albedo can only scale what the
key already gave. The float is the field's answer at the thing's feet times
the hour's dimming and the group's stutter (`SceneLight.steady/flicker`),
which the scenery folds in once a frame so nothing downstream knows about
either.

**Every LAMP pulls at once**, by how near it is — and only lamps: the key
is not in `set/light.ts` at all, because it has a depth map. The pulls are
summed, not
strongest-wins — that is what stops a body midway between two lamps snapping
its shadow from one side to the other; instead they cancel, which is smooth
and is also what actually happens. How much they agreed (`m / total`) also
shortens the result, so a body lit from both sides throws a stub rather than
a spear. Only real lamps cast — every lamp on the street is one now that a
lamp costs nothing to draw — and painted light (the signal, the fire) casts
nothing.

**The hour aims the key** (`sky.frames[].key`) and sets the cel ramp's shade
floor (`shade`). Low elevation is what makes the shadows long, and it costs
light twice over — the ground takes it at a grazing angle, and the lit band
on a body shrinks — so `key.intensity` and `bodies.gain` come up to meet it.
The night moon sits at 24° from up-arena, which rakes every shadow down the
street toward the player: a body's shadow arrives out of the fog before the
body does, which is eerie and a fair telegraph at once. The sunrise sun sits
at 12° and nearly straight down the lane, so the horde is backlit walking
out of it and every shadow comes at the player — which is the other picture.

**Elevation and azimuth are NOT independent**, and this is the rule the
shadow map taught (2026-09-14; before it, nothing rendered the consequence).
The set is a STREET CANYON: facades 3.2–6.5 tall, set back 4.6 either side
of a lane 9 wide. A key low in the sky and square ACROSS that canyon —
azimuth near 90 or 270 — throws the near wall's shadow over the entire road,
and then there is no sun in the picture at all, whatever the frame says its
sun is doing. Sunrise was authored at 7°/96 "throwing everything clean
across the lane", and with a real shadow map it rendered as a second night.

So the lower the key, the nearer its azimuth must run to the LANE'S OWN AXIS
(0 or 180), where the light travels along the canyon and the walls shade
their own side of it instead of all of it. Only a key high enough to clear
the far wall can afford to come across; sunrise, afternoon and dusk all had
to move, and the day's arc is simply a wider one now (50 → 165 → 296). The
corollary is worth stating too: a low sun on a flat road gives it sin(el) of
itself whatever the azimuth, so the ROAD is dark at those hours regardless —
the drama has to come from the silhouettes and the sky, which is what
aiming down the lane gives.

Two traps, both of which cost a debugging session:

- **Order on the ground is not cosmetic** (`LAYER` in `stage.ts`). A painted
  pool is ADDITIVE, so a shadow drawn under one cannot cut it, and a shadow
  that cannot cut light is invisible exactly where there was light to lose.
  Shadows go over the painted pools, the game's own marks over everything.
  (A real lamp's pool is in the road, and a shadow cuts it like anything.)
- **`vertexColors: true` needs a `color` attribute on the geometry.** Three
  gives an InstancedMesh per-instance colour and no per-instance alpha, and a
  shadow needs the second and not the first, so `fadeByInstance` folds the
  instance colour's red channel into alpha. But `color_vertex` reads
  `vColor.rgb *= color` — the geometry's attribute — BEFORE it applies the
  instance colour, and with no such attribute GL feeds it (0, 0, 0). Every
  alpha came out zero and the shadows were silently invisible: in the scene,
  compiling cleanly, drawing nothing. `fadeByInstance` takes the geometry and
  sets the attribute white so it cannot be got half right.

Markings and roof clutter throw nothing: neither stands on ground the camera
can see under.

**A light is two things, always** — a POOL where it lands on the ground and a
HALO in the air at the source. A pool on its own reads as a patch of road;
what says "this is emitting" is light around the thing. Both come from one
`PropGlow` row and both take the same brightness factor, so a lamp's stutter
dims its pool, its halo and its lens together — and so does the hour, which
takes every lamp down as the sky comes up, halo and pool and lens alike.
The pool is a sprite for a painted glow and a lightmap for a real one.

**The backlight** (`scenes[].backlight`) is the compositional one: something
burning up the street, past where the camera can see. It is never drawn, only
its light — a wide spill on the road at the top of the corridor and a glow in
the air over it, on a slow fire wander rather than a lamp's dropouts. It gets
no real light and casts nothing, and that is the point rather than a saving:
the fog already has bodies at black up there, so what it buys is the
SILHOUETTE. The horde walks out of a glow instead of out of nothing.

Two things it taught, both tuning rather than code. It has to sit well past
the top of the frame so only the SKIRT of its falloff is ever on screen —
centred nearer, it blows the top of the picture out into a sunset. And its
colour has to be DEEPER than the lamps in front of it: a distant fire that
out-burns the streetlights between you and it reads as the sky, not as a
fire. Both were got wrong first.

The three effects deliberately not taken, for the record: lightning (implies
a storm, and rain we do not have), a sweeping searchlight (a large narrative
addition that drags light across the whole board and fights readability), and
red or blue emergency strobes — red is a LEARNED language here, the breach
line and the commit telegraph, and a second red would poison it.

**The horde has a face and a tone of its own.** Two fixed-colour boxes on
the head (`maw`, `jaw` in `body.ts`) turn eyes into a zombie. Each block
gets a tone and a warmth of its own (`Puppets.tone/warm`), set when a body
walks on and carried to its corpse, so a crowd is not clones. (Hair was
tried — palette slot 3, thick on a runner, none on a brute — and read as
hats. Two things it taught: a box scaled to zero height is still a quad,
and the top of a head is what this camera sees of it.)

**The horde is lit by the hour, not repainted for it.** `sky.frames[].bodies`
is one row — a light colour and a gain — that `Puppets` folds into the rot
palettes from `CONFIG.zombies`, which never change, whenever the blend moves. The tint MULTIPLIES,
normalised so its own brightness is 1 and `gain` is the only brightness
dial: that is the difference between a light and a wash. Blending toward a
pale blue was tried first and turned the rot greens to grey-white, because
mixing in white is exactly desaturation. Eyes are unlit and take none of it
in any scene, which is what keeps the horde legible in a dark place — and is
why `gain` can stay modest. A settled corpse sinks toward `ground.road`, so
it dies into whatever it is lying on.

## The hour

`CONFIG.sky.frames` is the day as keyframes — midnight, the small hours,
predawn, sunrise, morning, day, afternoon, dusk, night — and `render/sky.ts`
blends the two either side of the clock into one `SkyState`, eased so the
day rests on each authored look for a moment rather than passing straight
through it. It imports no three; `test/sky.test.ts` walks the whole clock
at a hundredth of an hour and fails on any jump, holds the key off the
horizon (a key through 0° flips every shadow in the street), and asserts
the run's arc: the first board by lamplight, the last by day.

Every field is written straight into something live once a frame
(`scenery.applySky`): the stage's key, fill and fog, the cel ramp's floor,
the fog's reach (`fogSpan` — night wants the dark close, day wants a pale
sky to read as distance haze), the lamps' two gains, the mist's colour, the
horde's tint. Nothing is rebuilt when the hour moves, which is the whole
reason the day is a table of numbers and not a table of scenes. An
encounter names the hour it opens at (`hour`) and the clock runs on at
`sky.rate` — a presentation clock on render dt, never the sim's — so the
second board, opened at 5:30, sees the sun up before it is over.
`__zb.clock(h)` sets it for a still, and `npm run shots` photographs
predawn, sunrise and morning.

Daylight was argued against (the dark is the reveal: bodies walk out of
black, the backlight buys silhouettes, the eyes carry the read) and taken
as the run's arc anyway. What it needed was a road that could take the sun
— see the lightmap note above — and the two pictures that earn it: a hard
low sun across the lane at sunrise, and a clean bright road by morning that
the horde stands out on.

**A scene changes the set, never the game.** The arena, camera, paddle,
ball, sill and breach line are identical in every scene and live in
`stage.ts`/`view.ts`; `scenery.ts` does not know they exist. Nothing a scene
places may stand where the ball flies or where the horde walks: inside the
lane only FLAT things (markings, covers, patches, all under the ball's
0.007 shadow disc), and in the corridor nothing below the tallest head.
`test/dress.test.ts` holds every board's dressing to that, headless —
`dress.ts` imports no three for exactly this reason.

**A swap allocates nothing.** Every mesh is built once at boot at
`CONFIG.pools` sizes (`props`, `lit`, `decals`, `practicals`, `litter`,
`lights`); `show(encounter)` re-dresses and rewrites matrices, colours,
light positions and the fog colour into the same objects. A scene that does
not fit throws, like an encounter that exceeds the zombie pool. Dressing
draws from its OWN `Prng`, seeded from the encounter seed: the sim's streams
are replay state, and a set that borrowed one would change how a body
walked the moment a bin was added. Same board, same street; two boards in
one place, two streets.

**What the camera can show decides the art.** The camera is perspective
now, low, and looks straight up the lane (`render.camera`, 2026-09-16; it
was orthographic and pitched 34° from vertical until then) — 42° on a
phone and 50° on a wide window, since a tall screen hands the frame to the
sky as the camera comes down, and converging to `farScale` on both, since a
field of view is an angle and the same angle converged the street twice as
hard on the phone. So the street
CONVERGES: a phone sees the lane, `render.margin` of kerb either side at
the paddle's row, and past that the pavements, the fronts' inner faces and
the cars' noses that used to exist for wide screens only — and the far end
of the corridor is on screen, dissolving into the deep haze and a backdrop
painted the same colour, with sky above it. What used to be true is worth
keeping in mind: under the orthographic pitch nothing converged, a thing at
height h projected h·tan(pitch) further UP the arena with no cue that it
was height rather than distance, and a tall anchor at the top of the
corridor landed above the frame (an overpass was tried and could not be
seen). **The street ends at a junction now** (`crossing`, 2026-09-16):
fronts across the lane at the corridor's end, facing the player, the road's
far edge under them and the side facades running into them, so nothing is
ever seen ending — the low camera had put the road's end on a phone as a
straight line where the backlight's pool ran out of ground. It stands in
the deep haze and reads as a roofline (the haze plateaus at `hazeMax`),
with the backlight burning behind it: the glow in the air sits well past
the fronts so that only their roofline cuts it — a billboard is tilted
toward the camera, and one centred on the fronts had its lower half in
front of them — and its light on the road is a separate pool short of the
road's end. The far anchor is still light — the last lamp stutters, a dead
signal on the corner blinks — and light is the one thing drawn unfogged,
because a source is what should show through haze; but a far source goes
WITH DISTANCE now (`hazeAt`), or a lamp at the corridor's end burns at full
in the sky.

Adding a scene: a row in `CONFIG.scenes` (and its kind in `SceneKind`), any
new props as rows in `PROPS` (and `PropKind`), a `scene:` on the encounters
set there. Three rules when writing the row. Palette: nothing near a zombie
palette or a game colour — the horde and the ball stay the brightest things
in the frame. Light: a COLD key and WARM lamps (or the reverse), never both
warm — the street's first cut lit everything sodium and read as brown mush;
with a moonlight key every warm thing in it is a lamp, and bodies walk
through the pools. Bodies: pick `bodies.tint` to match the key, and set
`gain` so the horde is not the darkest thing in its own scene.

## The puppets

A body is a bone table: every bone a unit box scaled to its box — tapered
and bevelled in the vertex shader since 2026-09-23 (below) — placed by
`pivot` in its parent's frame with the box centre at `offset`, rotated by a
base rotation then a local YXZ euler. `compileSkeleton` flattens that into
typed arrays per LOOK (height scales lengths, girth scales widths, the
kind's plan and the outfit's cloth reshape bones by name).
Per frame, each live zombie: velocity from the drawn motion → a facing that
leans into travel → gait phase advanced by DISTANCE (never wall time, so
feet don't slide) → gait and idle poses blended by speed → overlays: the
body's own undead posture, the arms' secondary drift and lag, the commit's
coil and lunge, a head that turns to watch the paddle (and until 2026-09-18
turned to watch its MIRROR — see below), any flinch → eased
toward with a 16/s exponential → the cloth's springs → FK → 31 matrices into one InstancedMesh
(eyes into an unlit second one). Instance blocks are stable per zombie slot
and per corpse slot; a dark block is written zero-scale once. A corpse copies
the live pose on the kill event, falls about its feet over 0.5 s while easing
into `corpsePose`, then over `render.corpseFade` seconds sinks toward the
scene's own road colour with its eyes going out, and is then left alone. The evidence
of the fight stays; a cleared board used to be a field of bodies as bright as
the living, competing with the ball.

**The head watched the mirror of the paddle, for as long as it had watched
anything** (fixed 2026-09-18). A positive yaw turns a face toward the rig's
own LEFT (`lookPose`; the bone table puts the face on local −z), and the angle
the puppet handed it was positive when the target was on the body's RIGHT, so
every head in the horde turned away as the player crossed the lane. `paddle.ts`
had the convention right the whole time — the bearer's `-Math.atan2` watching
the ball — which is what made the two comparable at all. It survived because
the paddle is mostly straight ahead of a body anyway, so the error is a few
degrees the wrong way rather than a head on backwards, and because nothing
measured it: found by the studio, which parks a body and aims its head at a
mark, then measured in the street with one body pinned mid-lane and only the
renderer driven — the eye midpoint against the body's own axis swung 0.0100
per unit of paddle AGAINST it before and 0.0100 WITH it after.

**A sprawl is a row, not a generator** (`SPRAWLS` in `gait.ts`). One
generator with a few scalars on it is one silhouette with a few scalars on
it, and a cleared board of those was a field of identical starfish. There
are five ways to come to rest — thrown back wide, crumpled in on itself,
twisted, bowled over with the arms past the head, rolled onto a side — a
body draws one from its signature, and the old per-body variation (a slack
neck, one elbow deader than the other, the splay) then runs *within* the
row, so two bodies that fell the same way are still two bodies.

**Only Z is in the ground plane, and that is what makes these rows look the
way they do.** A sprawl is written in the standing frame and then pressed
flat, so each local axis means something different once the body is down.
X lifts a limb off the road or digs it in, and is clamped both ways — which
is why A BENT ELBOW OR KNEE CANNOT BE SEEN FROM ABOVE: both are X-only
hinges, so bending one points the forearm or the shin at the sky. Y is
rotation about the body's LONG axis, horizontal once it is down, so it
rolls everything above a joint off the road and nothing clamps it — the
first draft used Y freely for a "hips against shoulders" twist and stood two
rows of corpses up on one shoulder, which `npm run shots` failed the board
for. That leaves Z, the abduction axis, genuinely in plan. Torsion has to be
said with an asymmetric Z splay instead.

**The roll off the back is per row, and deliberate.** `corpsePose` returns
it and the puppet applies it about the direction the body fell (once flat,
that IS its long axis). Per row because a row with its limbs drawn in can
afford a lot of it and a starfish can afford none: roll a splayed arm and it
goes through the road. The values are what the harness measurement left room
for, row by row.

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

**Dismemberment is masks and a pool, and the sim never learns limbs exist**
(`CONFIG.render.dismember`, `PARTS` in `body.ts`, `render/parts.ts`,
2026-09-17). A detachable part is a CLOSED SUBTREE of the bone table —
derived from `PARENT`, never listed, so nothing leaves without its parent or
stays behind under what left; three parts is the table (two arm chains,
the head) and `test/parts.test.ts` holds the closure. The rules:

- **A part wears the body's own colours, never the frame's** (2026-09-20).
  The pool copies the block's instance colours at detach, and a limb comes
  off on the frame of the HIT — the frame the stagger flashes the whole body
  toward white — so every arm knocked off a living body was copied at the
  top of that flash and lay on the road grey while the body it came off
  stayed green. `throwParts` now paints the block in the corpse's own tone
  (dark 0.85, a third toward the corpse grey: a severed limb is dead flesh,
  the tone the body will settle to) BEFORE the pool copies, and the caller
  repaints the living body's hurt, redden and flash — or the falling
  corpse's flash — after it in the same frame; the live loop throws before
  it tints for exactly that reason. The corpse path was already safe by
  accident (its setup paint was flashless and its flash paint came after
  the throw); the paint inside `throwParts` makes both paths safe by rule.
- **A limb leaves at the SHOULDER, not the elbow** (2026-09-19). The table's
  first two rows were the forearm chains, and the result was too quiet: the
  piece that left was a 0.25 stick and the piece that stayed was a 0.33 one,
  so from forty units up the silhouette barely changed and a maiming read as
  a stumble. A body is read by the arms it reaches with, so the arms are what
  it gives up. The change is a table change and nothing else — `shoulderL/R`
  hang off the CHEST, siblings of the arms rather than their parents, so the
  cap stays behind as the stump and the subtree derivation picks up the upper
  arm, forearm, hand and every finger on its own. What flies is a bent,
  two-colour limb (the upper arm on the torso's palette slot, the forearm and
  hand on the skin's) rather than a stick, and `PART_BONES_MAX` went 5 → 6,
  which is 24 more box instances in a mesh that already holds 5,568.
- **A hit that costs hp costs a whole arm, and the LIVING body wears it** —
  persistent damage you can read at a glance, so a brute down both arms
  is nearly done. The wear is DERIVED (`def.hp − hp` says how many arms
  should be gone), never counted, so a hit the renderer missed self-heals on
  the next one; the mask carries onto the corpse — ON THE KILL EVENT
  (`killMask`, 2026-09-17), never read from the live block at the corpse's
  first drawn frame: the sim reuses zombie slots, and a new body activating
  the slot in between cleared the mask, so the corpse grew its arm back
  beside the part it had already thrown. Anything a corpse needs from the
  body it was crosses when the body dies, not later.
- **A kill throws a part with the blow** — the head under its roll (and
  always, once there are no arms left), an arm otherwise, sometimes a
  second alongside. The head is a kill's alone: lit eyes are the tell a body
  is still running, so a living body never loses its head. **A blast takes
  EVERYTHING the body still has** — it is the spectacle moment, and
  `blastDamage` means a blast kill is never a partial anyway; the renderer
  knows a kill is a blast's because the blast event precedes its kills in
  the same batch. A hit and a kill landing in one frame (blast + ball) hand
  the hit's unspent throw to the corpse, so the arm still flies.
- **The death itself POPS** (2026-09-17, the deaths pass): the fresh corpse
  burns white for `KILL_FLASH` seconds — the stagger's flash, spent once on
  death, because a body that folds without a pop reads as fainting — and its
  drawn slide rides the row's knock (`SLIDE × Sim.ball.knock`), so a heavy
  ball BOWLS a body over and a light one drops it where it stood. `fx.ts`
  answers with two bursts on purpose — the type colour is the spray that
  says WHICH body burst, `colors.gore` (a dark desaturated crimson, well
  away from `breach`'s alarm red — gore is decoration, never information)
  is the low heavy fan that says it BURST — and a brute going down shakes
  the frame.
- **The masks are applied in `Puppets.write`, in the one place** — the pose
  path keeps posing the stump it cannot see, the way no pose generator knows
  where the floor is. `groundLift` skips masked bones so a corpse cannot rest
  on an arm it no longer has.
- **A flying part is instances in the SAME two meshes** (`Parts`, a ring pool
  of `dismember.pool`, oldest reused) — zero extra draw calls, and the key's
  real shadow map takes the parts for free. Flight is render dt, which is
  legal (fx are presentation): with the blow at `launch + the body's knock ×
  the ball's` — the sim's own shove language, so a runner's arm sails and
  a brute's drops at its feet — one bounce, then it eases flat and the litter
  fades into the road on the corpse's own clock. It detaches at the bone's
  drawn transform on the same frame the mask hides the bone, so nothing pops.
  **How it lies is derived, not authored**, in three rules and in this order
  (`Parts.flatten`, off the chain's extents in its own flight frame):
  a chain with a clearly THIN axis puts that axis straight DOWN, which lays
  both of its long directions on the road at once; a chain with a clearly
  LONG axis and no thin one lies with its length horizontal, because a limb
  on its end is a bollard; anything else puts its most-downward face flat
  down. The thin rule arrived with the arms and is what they need: the elbow
  is bent in every pose a LIVING body is in, so an arm chain is an L with no
  single length (measured across all three types walking, reaching and idle),
  and an L settled by the face-down rule stands on its elbow or its hand. The
  length rule still lands what the corpse press straightens, and the head is
  caught by neither — it keeps the way it fell. `test/parts.test.ts` holds
  which rule each part falls to, because all of that is a fact about the gait
  and the bone table rather than about `parts.ts`.
- **Every roll is `breakSigOf(id, gen)`** (`gait.ts`, the sprawl's discipline)
  — pure in its inputs, so a seed's board breaks the same way in every run
  and the shots harness photographs the same picture twice.

The harness consequence: the `bodies` mesh's count stopped being a whole
number of bodies when the part pool moved in, so `shots.mjs` and `lift.mjs`
read bones-per-block from `__zb.bones` instead of dividing.

## The character pass (2026-09-23)

Asked for "high quality models that have our artistic style done well",
after Breath of the Wild. What the pictures showed first: every kind was
the same mannequin (the kit's anatomical table, seven and a half heads
tall) at three sizes; a walker in play is about forty CSS pixels tall on a
phone, so its head was a dot and its hands — eight of its 29 boxes — four
pixels; and at night the moon, which comes from up the lane behind the
horde, turned green walkers, tan runners and grey brutes one blue. BotW's
lessons, taken in order of what forty pixels can carry:

- **A kind is a BODY, then a colour.** `ZombieDef.plan` reshapes bones by
  name: the walker a big hung head, a paunch and arms that reach the knee on
  thin legs; the runner long legs under a short trunk, a V of a chest, a
  small head craned forward; the brute a gorilla — traps that swallow the
  neck, forearms that widen to the wrist, block fists, short thick legs.
  Legs are the one change with a consequence past the picture, so the root's
  height is DERIVED off the leg chain (`Skeleton.root`, the old constant
  0.875) and the stride scales with it (`Skeleton.leg`), or a short-legged
  brute floats and its feet slide. `test/character.test.ts` holds every
  look's soles at zero and the three silhouettes apart as ratios height and
  girth cannot fake.
- **Stylised proportions, and a mitt.** The base table's head is bigger,
  the feet chunkier, the chest a V (a taper), and a hand is a palm, one
  block of fingers that curls and a thumb — the index finger was a box
  nobody could see, and its bone paid for the BROW, a ridge the eyes glow
  from under.
- **The face and the cloth are ANCHORED** (`BoneDef.anchor`). An eye, the
  brow, the mouth, the jaw, a head of hair, a tie, a coat's tail states its
  pivot FROM a point of its parent's box — the box's centre plus `anchor` ×
  its size — and its `pivot` is only the nudge from there. The first cut
  stated them as absolute pivots, so every plan that resized a head restated
  its eyes, brow, mouth and jaw, and every outfit that sized a hood or an
  apron restated where it sat for its kind; anchored, a plan resizes the
  head and the face goes with it, and an outfit fits any kind's chest.
  `test/character.test.ts` holds the eyes on every look's face.
- **Shaped boxes** (`render/shapebox.ts`). A per-instance `shape` (taper x,
  taper z, bevel in world units, and what the surface is) deforms a unit box
  in the vertex shader: the taper narrows one end, and the bevel pulls every
  face in along itself so the 32 stitch triangles between the box's own 24
  vertices open into chamfers whose normals run from one face's to the
  other's — a rounded edge from the vertex count of a plain box. The bevel
  is divided by the instance's scale per axis (a chest's and a finger's are
  the same width in the world) and capped at 0.35 of a side. The normals go
  through the taper's inverse transpose (worked in the module). A shaped box
  is never bigger than the unit box, so every bound read off a matrix — a
  corpse's lift, a part's lie, the grounded check — still bounds it.
- **The shadow is cast by plain boxes.** The bevel is 32 triangles a box
  that a 2.5 cm shadow texel cannot show, and the depth pass draws every box
  the main pass does; measured, the stills went from about 190 k triangles
  a frame to 590 k with the bevel in both passes. So the horde casts from a
  third InstancedMesh of plain boxes sharing the bodies' own instance
  matrices and shapes (the same attribute objects, uploaded once) through a
  depth material that tapers them. three has no shadow-only flag and its
  shadow pass tests the MAIN camera's layers, so the set's `count` is zero
  in the main pass (`onBeforeRender`, which three calls before every main
  draw and never in the shadow pass) and the whole cap in the shadow pass
  (`onBeforeShadow`, which runs first). 590 k → 390 k. Most of those are
  the dark blocks' degenerate triangles, which the GPU discards before
  rasterising; the vertex count is what it was. The casters are built
  EMPTY on the bodies' own buffers, and share their instance COLOURS too,
  for one reason: three keys a depth program on whether a mesh has
  instance colours, and the bearer's does — so the two are one program,
  built at boot by the casters (drawn under the title, where the bearer,
  being chrome, is not). Without that the first frame of play compiled the
  bearer's shadow (found in review).
- **The character light** (`cel.ts`, `CEL_CHARACTER`, `render.character`,
  three's own toon chunk with its direct term replaced rather than a copy
  of it).
  Three terms the street does not take, read per box off what the surface
  is (0 an object, 1 cloth, 2 skin): a RIM of the key's own light on the
  edges that face it and turn from the lens (BotW's backlit outline — the
  moon rims the horde from behind at night, and it dies in the key's shadow
  with the light it is made of); a TERMINATOR band where light turns to
  shade, saturated (gouache's hot edge) and warmed on skin; and a RAMP
  that darkens the legs against the head — PAINT over the finished pixel,
  like the grounding; moved before tone mapping with the hue, the tone
  curve's shoulder half undid it and the bearer out-shone the Rift at
  noon. It never LIFTS the head: at 1.05 the Net's and the Beacon's
  helmets out-shone the ball. A character has NO FOLIAGE: the crown and the
  sway are compiled out of its program, which keeps its vertex attributes
  at 13 of the 16 WebGL2 promises (it had reached 15).
- **The kind's hue through the moon** (`render.character.hue`). A palette
  counter-tint was tried first and could not work: what the camera sees of
  a walker at night is its shade side, tinted by the hour's deep-blue
  shadow hue, and dividing that out of an albedo turns every body orange
  under a lamp. So it is per pixel: a character's lit colour is pulled back
  toward its own hue at the brightness the light gave it, `keep` × how
  night it is, set with the hour's other cel state (`scenery.ts`, the
  studio) — in LINEAR light before three tone-maps, on the REFLECTED light
  alone, so the lamps, the balls' glow and the breach line's red keep their
  colour on a body (the first cut ran after tone mapping and took them
  too). The moon still darkens, cools and shades; it no longer repaints.
- **Who they were** (`Outfit`, `CONFIG.zombies[].outfits`). The kind is
  the body, the skin and the eyes; the PERSON is the cloth, muted so the
  kind still reads first: office shirts and ties, hoodies, hospital gowns,
  pyjamas, a cook, a doctor's coat; joggers, couriers in a hi-vis band, a
  hood up; and on the brutes the riot line that fell, a site worker, a
  doorman, a butcher. Colours are named SLOTS (`body.ts`) — skin, top,
  arm, bottom, shin, sleeve, hand, shoes, hair, accent, coat — and a LOOK
  is a kind × outfit × colourway, rolled per body off its slot and entry
  tick (pure: a seed's board dresses the same crowd) and carried onto its
  corpse. A negative entry tick is the studio asking for the kind's
  SIGNATURE, its first look. Hair is receding (`CROWN`): from this camera
  the top of a head is as tall on screen as the face, and a full head of
  hair read as a crowd in top hats; a 'natural' head of hair is one of
  `CONFIG.hair`, rolled per body.
- **What hangs, swings** (`gait.ts` `clothSpring`, `render.cloth`). Three cloth
  bones, zero in the table until a look or a row sizes them — `hair` (a
  hood, a helmet, a ponytail), `strap` (a tie, an apron, a band, a radio,
  an antenna), `tail` (a coat's tail, a gown's back, a baton) — and the
  strap and tail, and whatever a survivor names (`SurvivorDef.cloth`), ride
  damped springs toward plumb (`plumbOf`: the NEGATIVE of the fold above
  it — rotations add down a chain, and the first cut added the sum, so a
  tie swung twice as far into the belly as the chest had folded and the
  Keeper's ponytail stood up over her head when she went down), trailing
  the walk, swinging on the step, thrown by a hit. Under-damped on
  purpose: a stop rocks past and back. One helper drives every piece in
  both rigs (`swingPiece`) off one type (`ClothPiece`: how freely it swings,
  whether it hangs): a vest's band neither swings nor hangs and rides the
  chest like a box of it; an antenna does not hang, and only whips.
- **A corpse wears who it was, from the stash.** The look, the hair and the
  arms a body had lost cross to its corpse on the KILL or FALL event
  (`stashDead`), never off the live block on the corpse's first frame, which
  may already be the next body; a body that fell used to grow its lost arm
  back, since only a kill stashed the mask.
- **The chrome lift was re-measured** (`npm run lift`): the reshaped brute's
  corpse demands 1.14, so `far` is 1.37; the runner's thinner trunk reads
  0.063 — a floor, the tool casting against whole unit boxes — and `near`
  stays 0.08, which the noon ball test needs.
- **The survivors have a shape language.** The Sentry square and heavy
  (the least bevelled person: a barrel chest, pauldrons, a bedroll on the
  pack, a radio and a baton swinging, a reflective band across the back);
  the Keeper an athlete's V with her ponytail on a spring; the Relief
  crisp (`build.bevel` 0.15) with its antenna whipping. A row's `skin`
  shows where it shows — the Keeper's face; the Sentry's balaclava stays
  the jacket's.

Not taken: outlines (CLAUDE.md, and BotW's edge is the rim); a sculpted
mesh from outside (it breaks nothing-binary, the masks, the studio and the
boxes that are the style); painted textures on bodies (they shimmer at
forty pixels); face detail past the brow (invisible in play).

## The ball, and adding another one

`CONFIG.balls` is a row per ball, the same shape of table as `CONFIG.paddles`
and on the same law (2026-09-16): **a row is a sidegrade.** The sim copies a
row onto `Sim.ball` at `startBoard` — speed, cap, damage, knock, gain, drops,
and the two verbs as a tick count (`chillTicks`, `chillPace`) and a flag
(`plough`) — and never reads the row by name again. Every ball on a board is
the same row: `serve` hands out `ballKind` and a split inherits its parent's
kind, so the board has one set of numbers and not one per ball. `Run.ballKind`
sits beside `paddleKind`, the ledger carries both, and the profile remembers
both (`unlockedBalls`, `ballFor`, on the paddles' terms: a feat off a counter,
a price, or a find — `Run.find` draws from one pool across both tables).
Adding a ball is adding a row.

The verbs, and where each is spent: **chill** is written on the body at
`zombieContact` (`Zombie.chillUntil`) and read in `moveZombies`, where it
scales the forward goal — the walk, the press and the run at the line alike,
so a chilled body that has committed still crosses slowly — and in `damage`,
where it lengthens the stagger. **plough** is one condition in `moveBall`: a
ball that put the body DOWN does not reflect; one that only hurt it still
does, which is what keeps a heavy ball a ball and not a pierce that never
ends. `knock` scales the shove through the same `damage()` dial. The
autopilot reaches dawn on every row and every row is replay state
(`test/balls.test.ts`).

**burn** (2026-09-20, the Wildfire) is the third verb and the first that acts
over time and between bodies, which is why it earned a verb rather than a
bigger number. `zombieContact` calls `ignite(z, 0)`; a burning body carries
`burnUntil`, a damage accumulator `burnAcc`, its generation `burnGen` and the
tick it next spreads, `burnNext` — all four folded by `hashSim`. `Sim.burn`
runs once a tick after the balls: every alight body takes `burnDps` a second
carried as a fraction and spent a whole point at a time through `scorch`
(hp is an integer everywhere else, and a fraction would be a second kind of
damage); a point that does not kill is a `burn` event and not a `hit`, so
the puppet chars the body and takes no arm off it — an arm comes off with a
blow, and there was none — and one that kills goes through `kill(…, byFire)`
with the corpse marked `burned` and NO DROP ROLLED. Then, on its own clock,
the body tries each neighbour within `burnReach` of its hull through the
grid, each with `burnChance` off the BURNING body's own `Prng`, so a spread
roll shifts no other body's decisions; a caught body lights at `gen + 1`,
burns `burnDecay ^ gen` as long, and a generation under `burnMin` never
catches, which is the whole of what ends a chain. `burnCap` is on the
spread alone — the ball's own ignition always lands. In `moveZombies` a body
alight has `burnPanic` on everything forward, the way the chill does, and
is never paused or holding: it PRESSES, which is the verb's cost. The trail
is picture only and sets nothing alight. `scripts/levels.ts --ball` is the
instrument, read as totals against the Standard's; `test/balls.test.ts`
holds the shape.

**Four more verbs on 2026-09-21**, one per cell the grid still had open —
`arc` (instant, between bodies), `pull` (over time, on POSITION), `charge`
and `rift` (the first two verbs on the BALL rather than the horde). Each is
copied onto `Sim.ball` as numbers with a zero that skips its pass, and each
carries its cost inside the verb, panic's shape.

**arc** (the Arc): `zombieContact` calls `Sim.arc(z)` when the body the ball
struck is DEAD — a body only hurt holds the charge. From that body the
charge leaps to the nearest live body within `arcReach` of its hull that the
chain has not landed on (`arcChain`, slot order breaking a tie, no stream
spent), `arcHops` times, each landing `arcDamage` through `damage(…, by 2)`
— which lands NO STAGGER for an arc, a shove and never a stop — with the
jolt turned ACROSS the lane (`side`), so a rank is scattered and nobody is
further from the line. The `arc` event is FROM (x, y) BY (nx, ny), the
whole delta, at hop `value`; a kill by a hop says `2`. Three rules that
read as taste were each MEASURED (the row's comment has the numbers): on
every touch the reference lost one life over both places at every tier
against the Standard's thirty-five; with the stagger off the hops, nine;
released by a kill, two; with the jolt across the lane, three; with no jolt
at all, one — the chain's DAMAGE is the strength, and nothing done to the
shove touches it. What pays for it is the ball's pace (the Frost's) and the
road's economy (`drops` 0, a row's first nought there): parity at 32 and
175.

THE CHAIN STOPPED HURTING SO THAT IT COULD FIRE (2026-09-21). Over all 57
levels a kill's charge found a neighbour 41 % of the time and landed 0.74
hops — the row's one verb, absent from three kills in five. It cannot be
widened while the hops hurt (reach 1.6 alone is 13 and 99 against the
Standard's 35 and 180), the chain's damage being the strength and the row's
pace and drops being spent already; a bigger `jolt` is a cost but a weak,
non-monotonic one (3.0 is 9 and 77, 5.0 is 18 and 109). So `arc.damage` is
0 and the row has its pace and its economy back — reach 1.8, three hops,
speed 10, cap 16, `drops` 1 — for 32 and 171, where it already stood, at
81 % of kills chaining and 2.12 hops landing. `damage(z, 0, …)` leaves hp
untouched and still applies the knock, so a hop throws its body across the
lane and marks it shocked without taking a point. Rejected: reach 1.3 with
the hops still hurting, paid at speed 8 and cap 11 — 32 and 183, and
41 % → 45 %, a change nobody feels.

**pull** (the Void): `Sim.pull` runs between the horde's walk and its
separation, so a crowd drawn together still settles and nothing is drawn
into the shield or a bar. For every ball in flight, every live body within
`pullReach` of it (hull to centre) moves toward it at `pullRate` × (1 − gap
/ reach) a second, and its `tx` goes to the ball's line — the bar's rule, a
mind changed. Nothing emitted, nothing rolled. Every kill on the row marks
its corpse `taken` and the kill event says `3`: `Puppets` sink it AS IT
FALLS over `vfx.void.well.take` seconds (no flash, no settling, the floor's
budget untouched; `presence` reads `Downed.span`), the view lays no blood,
`fx` fires no fan and no chips — a well closes instead.

THE RATE IS PER SECOND AND THE BALL DOES NOT STAY (2026-09-21). 1.8 at 1.0
measured parity — 34 and 185 where 2.2 at 1.6 was 28 and 147 — and read as
NOTHING, which is not a contradiction: a 10 u/s ball is within reach of any
one body for about 0.4 s, so a flyby moved a walker 0.11–0.18 units, a third
of its own 0.42 radius and less than it walks unaided in that time (probed
with one parked body and one ball, nothing else acting). At 3.0 a pass moves
it about half a unit — a body's width clear of the rank — and the price is
`drops`, 1 down to 0.4, which is the burn verb's lever on a row that already
UNMAKES what it kills. 33 and 176 against the Standard's 35 and 180. Neither
`speed` nor `cap` can pay for it: a slower ball dwells longer in its own
reach and pulls harder per pass, so cutting pace refunds the cost; `gain`
pays only because it thins the CONTACTS.

A WIDER `reach` IS THE STRONGEST LEVER THE VERB HAS, and this file said the
opposite for a day. The weight is `1 - gap/reach`, so widening RAISES it at
every gap inside the old radius and lengthens the dwell besides — probed at
1 u of offset, a pass moves a walker 0.469 at reach 1.8 and 0.761 at 3.2 on
the same rate. Reach alone to 2.6 is 17 and 106, and 3.0 at rate 4.5 is 7
and 44. The shipped 2.6 at rate 4.0 spends both remaining prices — `drops`
to 0 and `gain` to 0.4 — for 34 and 177.

AND IT STOPS AT THE BALL'S SURFACE, which is a fix and not a taste.
`sweepPointCircle` refuses a hit it STARTS inside, correctly, for every
other caller; the pull is the only thing in the sim that moves a body ONTO a
ball rather than the ball onto a body. At 1.0 it could never close the gap
between two ticks, at 3.0 it can — and then the body sits AROUND the ball,
every later sweep begins inside it, and the ball leaves the far side having
hit nothing (measured: a gathered walker overlapped by 0.41 with no `kill`
event, where the Standard killed the same body at t5). The step is clamped
to `d - (b.r + z.r)`, which leaves `c` at zero rather than under it and
hands the hit to the ball's own sweep on the next tick. `test/balls.test.ts`
holds it, and fails by 0.58 units with the clamp taken out.

**charge** (the Comet): `Ball.charge` is units flown since the last BODY —
`moveBall` adds every leg's length, a wall and a catch keep it, a serve and
a split start at 0 (`hashSim` folds it). `zombieContact` adds
`min(chargeMax, floor(charge / chargePer))` to the hit and says so with a
`surge` event carrying the points; the caller zeroes the charge after the
contact has read it. 7 per point was a quarter strong because the
reference's returns off the sill come down ten units into the crowd; 10 is
inside the instrument's noise of parity.

**rift** (the Rift): in `moveBall`'s wall branch a SIDE wall that is not
the boarded stretch of a gap is a door — the ball is placed at the other
wall at the same height with `vx` untouched (so it is moving away from the
wall it appears at and the next leg cannot re-enter), `px` moved with it so
the renderer's interpolation does not sweep it across the lane, and a
`rift` event fired at each mouth (`value` 0 where it left, 1 where it came
back). The ceiling still returns it, an open stretch still loses it (the
sweep reports no wall there), planks are still knocked down. `autopilot`
folds the landing as a plain modulo of the span on this row rather than a
reflection. Parity without a number moved: 34 and 182.

The instrument's noise is worth writing down: the same row re-run lands a
different edge board, and the totals move by about eight lives either way
(the Comet at 12 per point measured stronger than at 10 on one pass and
weaker on the next). A row is read against the Standard's 35 and 180 as a
band of that width, never as a number.

### How it is drawn (`render/ball.ts`)

The ball is a rig the way the paddle is, and the reason is what the old
drawing looked like: a flat-shaded icosahedron with its own colour as
emissive at three quarters, so the lit and shade sides came out the same
value and Neutral tone mapping clipped the cream to white, under an additive
halo three radii wide that blurred the silhouette into the road. No
terminator, no highlight, no shadow that separated from the road. A bright
round smear — "it looks 2D".

**One material for the set.** A small `ShaderMaterial`, one instance per
row so rows can differ in geometry: the row's core colour banded against the
hour's key the way the cel world is (the direction `aimKey` puts the light
at, so the terminator agrees with every shadow), with a shade floor
(`ballFx.shade`) below which the shade side becomes the GLOW's hue rather
than black — the ball is its own light, and the ball test has to pass at
22:00; a fresnel rim in the glow colour, which is what reads as round; one
hot specular dot toward the key; and a seam band in the glow colour about the
roll's equator, because a smooth sphere spins invisibly. Rows differ by
attributes (`core`, `glow`, `seam`, `facets`, `cut`, `light`), never by
shader; the Frost is `cut`, flat-shaded off screen-space derivatives. The
key's tint is normalised before it reaches the lit side, so the row's core is
the brightness and the hour only warms or cools it. A STATE (pierce, blast)
tints the glow — the shade side, the rim, the halo, the trail, the light —
and never the core.

**It rolls.** About the axis across its path, at the row's `spin`, with the
orientation accumulated as a quaternion so a rebound reverses the roll
rather than snapping the sphere. The stretch along the travel is applied in
WORLD space — the instance matrix is `T · A·S·A⁻¹ · R`, the aim, the scale,
the aim back, then the roll — so the roll never tumbles the ellipsoid.
Stretch, squash and roll are presentation; `CONFIG.ball.r` is the hit shape
for every row. A rebound is still detected as a CHANGE OF DIRECTION rather
than from an event, which catches walls, the paddle and bodies alike.

**It throws the key's real shadow, and only that (2026-09-16).** The shadow
comes from an invisible twin (`colorWrite` and `depthWrite` off; the depth
pass swaps in its own material) at the UNLIFTED position, because the drawn
sphere rides `chromeLift` and a shadow cast from up there lands a unit off
under a low key. It briefly threw the horde's lamp sprite too, and that was
a contradiction drawn on the road: the sprite exists only while the lamps
are on, which is exactly when the ball's own glow is brightest, and a thing
that lights the road cannot also lay a dark smear inside its own pool — its
own light would fill a lamp's shadow. The shadow lab measured the sprite
near-invisible everywhere but directly under a lamp, where `minLength`
smeared it longer than the ball.

**The energy goes into the world.** The halo hugs the ball (`halo` is a
multiple of the radius) and the glow is spent where light lands: a pool on
the road under the ball (additive, in the road, at `LAYER.pool`) and
`SceneLight.glows` — the balls this frame as colours with a reach, asked the
lamps' own question by `glowAt` for every body and the bearer, and added as
emission through `glowLight`, a vec3 per instance beside the lamps' float
(`cel.ts`). Both fade with the hour's `lamps`: light on a noon road is
nothing and costs nothing. Props take none.

**A waiting ball is held up in the bearer's hand.** The sim seats it a
`NUDGE` beyond the box's front edge (below), and from this camera that spot
is behind the shield AND behind the bearer's own chest, which is about a
unit nearer the camera than the ball; the lift that wins over a corpse is
nowhere near enough, so at rest the ball was a glow leaking round the
bearer's back. Two other answers failed first — balancing it on the rim (the
rim and the helmet project to the same screen height and the helmet is
nearer) and leaning the shield back to 26° so its top cleared the ball
(measured on the GPU: no change, because the panel was never the occluder).
So the near hand comes off its handle and cups it beside the helmet
(`render.paddle.shield.hold`, in the root frame, mirrored to the side a Net
catch landed on), the rig exposes where (`PaddleRig.held`), the ball rig
draws it there at true depth, and a serve blends the drawn ball from the hand
onto the sim's own ball over `ballFx.serveBlend`, which reads as the throw;
the lift ramps in over `liftIn` after that. The paddle rig therefore updates
before the ball rig, and the bearer takes the balls' light a frame late.

A uniformly transparent shell does not read as light; it reads as a
translucent solid, because its edge is as bright as its middle. Hence the
sprite, and hence no post-processing bloom (`glow.ts` says why).

### The chrome rides the ray to the eye, so a corpse cannot swallow the ball

The ball sits ON the road — a 0.17 sphere spanning y 0–0.34 — and a settled
corpse rests on the road too, cresting 0.37–0.61. So a ball that passes over
a corpse in the SIM, where it collides only with live hitboxes, went straight
through it in the PICTURE. Nothing was misordered: the depth buffer correctly
drew the taller thing in front, and the ball had simply never been in the air.

The fix is `render.chromeLift` (`render/lift.ts`): the ball is drawn a step
ALONG THE RAY FROM IT TO THE EYE, which is pure depth — it stays on the same
ray, so it draws on exactly the pixel it did and the player still aims at
the truth while the ball wins the depth test. Under the old orthographic
camera every ray was the view axis and the lift was one vector for the
whole board (verified then: the same css (222, 358) at lift 0, 0.35 and
0.70); it is one ray per thing now, read off the live camera, because the
camera slides. Drops ride it too; the ground shadows do not, because they
are the road's.

BOTH DEMANDS ARE MEASURED, and `npm run lift` is the measurement: every
settled corpse and every live body on the three calibration boards at two
seeds, the body mesh's own instance matrices cast against from the live
camera (260 corpses, 520 bodies, 2026-09-16). A corpse DEMANDS up to 1.10
before a ball on the road behind it draws in front (a brute's; a walker
0.89, a runner 0.54) — the ray has to get past the corpse's whole LENGTH
now, not just its crest, because it leaves the road at 40° rather than 56°.
A live body at contact range ALLOWS only 0.10 before the ball shows through
it (a runner's trunk, the ball behind it; a walker 0.29, a brute 0.41), and
that is an occlusion the player needs.

Under the old camera those were 0.673 and 0.707, and 0.70 stood in the gap.
There is no gap now, so the lift is SITUATIONAL: `far` (1.15) with nothing
living within `reach` (0.5) of the ball's edge, sliding to `near` (0.08) at
contact. The slide is along the ray, so only the depth test sees it, and it
takes two or three frames at full pace. What it gives up: a ball at contact
with a body while passing over a corpse clips the corpse for those frames.
The numbers are the camera's — re-measure when `render.camera.pitch` moves.

The first attempt at the old number was reasoned rather than measured, and
was wrong by half: it compared the ball and the corpse AT THE SAME z, but
occlusion is decided at the same SCREEN POSITION, and the corpse geometry
covering the ball's pixel is further up the lane than the ball is. That puts
a second cosine in it. 0.35 looked right on paper and changed nothing in the
picture, which is how it was caught — and why the bounds are a script now.

## The sprites (2026-09-20)

Every soft thing in the street that is not a box — flame, sparks, smoke,
frost crystals, dust, ichor mist, a cold breath — is a camera-facing quad
from one of two pooled InstancedMeshes in `render/vfx.ts`: ENERGY, additive,
for anything that is light, and MATTER, normal-blended, for anything that is
stuff; plus two flat pools of MARKS on the road, rime (additive, the drops'
pool sprite in the frost's hue) and scorch (the blood decal's own multiply
material in soot). Four draw calls for the whole vocabulary, none in the
depth pass, and a pool with nothing alive draws nothing — matter first and
energy over it, so a flame ADDS onto the smoke behind it, both after every
other transparent thing in the set.

**CPU-stepped, in typed arrays**, the way `fx.ts`'s debris is: position,
velocity, life, two sizes, spin, gravity, drag, a three-stop colour ramp,
two alphas and a fade-in per particle, packed to the front each frame so
`count` is the live number. A few hundred a frame is nothing beside posing
192 bodies; what a phone feels is FILL, so the numbers to watch are in
`CONFIG.vfx` — the sprite sizes and the pools (640 energy, 320 matter, 24
marks each). A GPU-integrated particle (write a spawn record, let the shader
compute the rest) was the other way and was not taken: cheaper on the one
thing that is not the cost, and it cannot react mid-life.

**Three more ways to fire one, and a sixth draw (2026-09-21).** `ring`
spawns a puff's particles on a circle round a point with their velocity
toward it (or away): the Void's motes fall INTO the ball, the one inward
motion in the vocabulary, and a well collapses to its point. `streak` lays
one particle from a point to a point, turned to the segment as the camera
sees it and as long as it (`Pool.len`, the RAY cell's own axis) — the Arc's
bolt is `fx.bolt`, a chain of these along a line kinked at every joint. And
the SIGILS are a pool of their own (`Sigils`, `vfxSigils`): one baked alpha
mark — rings, radial ticks, a triangle with a circle at each vertex, a
centre dot, `sigilAt` at 128 px because a ring with ticks is nothing in a
64 px cell — drawn flat and TURNED about the road's normal, the Void's own
mark under it rewritten every frame (`sigil`, two layers at incommensurate
rates the other way from each other) and the WELLS it leaves where it
unmakes a body (`well`, timed, contracting). The marks pool could not hold
it: a mark that turns is not a mark it knows. Nothing new was baked for the
four rows but the sigil; the Rift's mouths, the Comet's surge and the Arc's
flash are the star and the ray cells in the rows' own colours.

**A still cannot see a tenth of a second.** `npm run shots` waits 240 ms
after a case for the board card's fade, and the frame loop keeps animating
presentation in that time while the sim is held — so a bolt alive a tenth
of a second was in the pool at the arc's own tick (measured with a probe:
52 particles spawned, the brightest pixel at the target 1.0) and gone by
the shutter. The bolt lives a fifth of a second now and its sparks nearly
half, which on a 60 Hz phone is the difference between six frames of the
one thing the row does and twelve.

**The atlas is baked, not shipped.** Eight 64 px cells drawn at boot by
`paint.ts`'s `rgbaTexture` — four flame licks (one teardrop, seeded so no two
neighbours are the same lick), a soot puff (three blobs, so its edge is
mottled), a spark, a six-point flake, a hard shard. Nothing binary enters the
repo. The lick is the one cell with COLOUR in it: a hot core and a warm edge
are two colours at once, which an instance tint can scale and never draw;
the rest are white and take the puff's ramp. The shader is one vertex and
one fragment for both pools, a cell index and an alpha per instance, tone
mapped like the halo so additive colours land where the ball's do; `fog` is
off because everything here is in play.

**A puff is a row** (`PuffDef`), and the module knows no effect by name:
`puff(def, x, y, z, n, dx, dz, spread)` fires one, `mark(kind, x, z, size,
life, gain, colour)` lays one. Every puff takes a step toward the eye at
birth (`PuffDef.lift`, the chrome lift's idea): a flame on a body's chest is
INSIDE the body's boxes and a quad centred there is clipped by them; the
step puts it on the near face where the camera sees it, and the view adds
the body's own radius on top.

**Who fires what.** The BALL RIG spawns a row's `wake` (`BallDef.wake`,
fire or frost) by DISTANCE in flight — the same density at any frame rate,
spread back along the frame's segment — and by TIME at rest, so a waiting
fireball still burns in the bearer's hand and its portrait has flames (the
studio names both pools in a ball's shot); every nth lick brings a spark or
a smoke puff. The VIEW dresses a body that is alight (licks over its height,
sparks, smoke off the top, dying down over its last half second) or chilled
(flakes clinging, a breath off the head), and a burned corpse burning low
for `vfx.fire.body.corpse` seconds over a scorch laid once per corpse
generation; a burning body also lights itself through the same `glowLight`
term the balls use (`Puppets.lampOn`'s `burn`) and is pulled to ember in
`paint`, a chilled one to ice. `fx.ts` answers events: the blast is a
detonation (a flash, a ring of licks thrown out, embers that fall, a smoke
ring that grows, a scorch) with the cubes kept as shrapnel; a brute's landing
throws dust; the barricade breathes concrete dust when the ball hits it and
a plank falling throws more; a kill has an ichor mist beside its gore fan;
a body catching flares; the Frost's kill SHATTERS into shards and glints
with no ichor — ice does not bleed — and its rebounds leave rime on the road
and the shield. Emission is gated on the board's chrome (`View.chrome`,
`Sprites.chrome`): under a screen nothing spawns and what is alive dies out.

**Motion is the read, not colour** — the drops' law on weather. Fire RISES
and flickers: a lick climbs, shrinks and goes yellow → orange → dark red;
sparks fly ballistic; smoke grows and fades behind, and by day the smoke is
what carries a fire, because additive light on a noon road is nothing.
Frost FALLS and lingers: crystals drift down almost still, glints twinkle in
place, a breath rolls off. Measured on a phone still: at 0.26–0.48 s and
0.24–0.42 units a lick was a dot behind the ball and the trail read as a
comet's smoke with no fire in it; at 0.4–0.7 s and 0.3–0.55 units it is a
tail of flame, some seventy alive at cap pace against a pool of 640.

### Drawn the way Breath of the Wild draws them (the second pass)

The first pass was soft radial gradients that faded out, and on the stills a
lick was a glow blob and smoke was fog. What that game does, and what the
sprites do since the same day:

- **Flat tones with a hard edge.** A cell carries a COVERAGE (R) and a CORE
  mask (G), and the fragment posterises the core into bands
  (`CONFIG.vfx.tones`): the rim at `shade` × the tint, the tint, a core
  lifted `lift` of the way to white — three bands for light, two for stuff.
  A flame is three flat tones like the cel-shaded body it is on.
- **Erosion, not fading.** A cell carries a NOISE (B), weighted 0.72 against
  0.28 of the coverage so the thin edges go first, and a threshold that
  rises over the puff's `erode` window of its life eats the sprite away;
  what survives is `smoothstep(e, e + 0.1, noise)`, a sliver of softness on
  a crisp edge. At 0.55/0.45 a smoke puff stayed a round bubble to the end.
- **Stretch along motion.** A puff with `stretch` projects its velocity onto
  the camera's right and up, turns the quad's +y to it and lengthens by
  `1 + stretch × speed` (narrowing by the root, so the area holds): a spark
  is a streak from the RAY cell, a lick leans into its rise, dust elongates
  as it is thrown and settles round as the drag takes the speed. A puff
  without it spins as before. Every quad also draws an aspect of its own
  (`vfx.aspect`), so nothing is a uniform circle.
- **A size pop.** A third of its size at birth, full over the first `pop` of
  its life, then the row's growth — the anticipation beat.
- **The blast, staged.** A spiky STAR core (a new cell) with eight RAYS
  blasting out, the two rings, fourteen licks thrown outward and ten cubes
  as shrapnel — three fast beats — then twenty-six embers that fall and ten
  puffs of lit smoke that linger two seconds and dissipate: the slow ones.
- **Lit smoke.** Soot born warm (lit by the fire under it), cooling to
  black, its top band the lit side. Measured twice: a dark blob was nothing
  at night; lifted a fifth of the way to white it was a chain of pale
  bubbles. `tones.matter.lift` is 0.08 and the warmth is in the ramp.
- **Fire lights the road.** `Sprites.light` is a pool of light for this
  frame; the view lays one under each burning body, breathing with the
  flames, and a fainter one under a burning corpse. The ball already laid
  one, and it is most of what makes its fire read as light. (Since
  2026-09-22 a pool is light IN the road, not a quad on it — "Light on the
  ground" has the account.)
- **The Frost hardened.** The trail is CRYSTALS from the shard cell,
  tumbling as they fall; the shatter is fourteen chunks; a chilled body is
  pulled to ice at `vfx.frost.tint`; the rime a catch leaves is laid a step
  up the lane, where the bearer does not hide it.
- **A paused board spawns no weather.** `View.update` takes `emit`, false
  under the pause, and passes it to the ball rig; what is in the air
  finishes on its own clock.

Nothing here reads the sim or writes to it, and the randomness is
`Math.random`, as the debris's is.

## The sound (2026-09-21)

Every sound in the game is synthesized from a row of `CONFIG.audio` on a
Web Audio graph the moment it is needed. Nothing is recorded and nothing
binary ships — the noise and each place's room are baked at boot from a
seed (`audio/bake.ts`), the way `paint.ts` draws the particle atlas. The
module is presentation, with `render/`'s standing: it reads the sim and
never writes back, never imports three, and rolls its variation off
`Math.random` as `fx.ts`'s debris does.

**Why synthesized.** A board puts down 50–180 bodies and three `kill.wav`
files on rotation are the most audible cheapness a game like this can have,
where a row varies per instance for free; the tables here are re-tuned
constantly (the ball rows three times in two days) and a sample is frozen;
the phone is the budget and a hundred one-shots is megabytes on a build that
ships nothing binary; and the graph has to be built for latency anyway, so
a sample and a synth cost the same code. Generated SFX (ElevenLabs) and
library SFX were the other ways and were not taken for the one-shots.

**A sound is a row** (`SoundDef`): layers, a gain, how many of itself may
play at once, a priority, a coalescing window, a room send, whether it is
placed in the lane, how the event's force moves it, and its jitter. A layer
is one of five shapes (`SoundLayer`):

- `tone` — an oscillator with a pitch envelope (`freq` → `to` over `glide`).
  The drop is what makes an impact physical.
- `noise` — a colour (white, pink, brown) through one filter, the filter's
  own envelope optional.
- `modal` — a MATERIAL struck: a burst through the material's excitation
  filter exciting a bank of damped resonators (`MATERIALS`: shield,
  concrete, plywood, steel, ice, chime, bone). A mode is a bandpass whose Q
  is derived from the decay the row states (a second-order resonator rings
  for 0.455 · Q / f seconds to −60 dB) — up to Q 40, past which it would not
  be a filter any more and a sine with the decay as its envelope takes over.
  The chime's modes are a struck bar's (1 : 2.76 : 5.4), authored at C5 and
  played at an offset; `notes` and `every` play it as a phrase.
- `voice` — a THROAT: a sawtooth wandering from `freq` toward `to` in four
  steps of `wobble` semitones, through the vowel's three formants
  (`VOWELS`) scaled by `throat`, breath noise beside it, the amplitude
  trembling at `tremor` Hz and roughened by slow brown noise
  (`mix.voiceRough`) — a clean tremolo is a synthesizer and a groan is not.
- `pings` — n short tones over `spread` seconds, random in a band
  (log-uniform, so a shatter is not top-heavy) or ordered up or down.

Every envelope is exponential (`setTargetAtTime`, τ = decay / 6.9 reaches
−60 dB at `decay`); a linear ramp is used for an attack only. `synth.ts`
turns a row into nodes at a time on the context's clock and every source
disconnects itself when it ends.

**The planner is pure** (`audio/plan.ts`, `test/audio.test.ts`). It is
`fx.ts`'s `consume` for the ear: the same switch over the same pooled
events, resolved through `EVENTS: Record<EventKind, SoundKey | null>` —
the annotation is the check that every kind says what it plays. Three kinds
resolve through a table of their own: a KILL by the body's type (`KILLS`)
plus the ball row's own `kill` layers, a CATCH by the drop (`DROP_CATCH`),
a LOST ball by whether it went down the steps. Every contact lays the ball
row's `tone` over the material's sound, which is how the Frost is glass on
the same concrete and the Bowling is a weight on the same shield. Then:
FORCE (a contact's gain and pitch ride the ball's speed against its cap; a
kill's ride the body's weight; a throat's pitch rides the body's type, the
runner high and the brute low), JITTER (the row's own, per instance), and
COALESCING — a repeat of the same row inside its window is folded into the
last and remembered, so the next one after the window is a little louder
for the ones it stands for. Three balls in a tide fire `hit` ten times a
second; nobody hears ten. Pan is x across the lane; depth is y from the
paddle's row to the ceiling.

**The engine** (`audio/audio.ts`). Three buses — effects, air, shell — into
a master, into a `DynamicsCompressor` set as a brick wall, into the
speaker; the effects bus through a `WaveShaper` soft clip first, for
weight. One `ConvolverNode` is the ROOM, fed by a send every voice puts a
share into (more with depth); its impulse response is `bake.impulse` for
the place — a cluster of early taps a canyon of facades hands back, then a
noise tail decaying to −60 dB at `tail.seconds` and darkening as it goes,
the two channels decorrelated by `width` — swapped when the place changes,
sized by quality tier (`mix.tiers`). A DUCK gain before the air and before
the wakes is how the world steps back for a breach, a life and a blast.
Voices are budgeted the way the floor is: `voices` of a row at once and the
oldest stolen, a cap by tier and past it the lowest priority goes, a steal
being a 10 ms fade and never a cut. Spatial is a `StereoPanner` and a
lowpass by depth — not an HRTF panner, which a phone cannot pay for and a
camera that never turns does not need.

Four things play through it:

- the sim's EVENTS, once per step from `stepOnce` beside `fx.consume`, each
  step of a frame scheduled `sim.dt` after the last so a batch lands in the
  order it happened;
- each ball's WAKE — a loop per ball slot (`BallVoice.wake`) whose level
  follows speed against the cap, its pan and depth the ball, a slow noise
  on the gain for a crackle (the Ember, the Wildfire) or an LFO for a breath
  (the Void), the Comet's whistle pitched by speed;
- the bearer's FEET, fired by distance walked (`mix.stride`), the row's own
  (`STEPS`: a footfall, a lighter one, the Relief's servo);
- the AIR (`audio/beds.ts`): a place's layers (`AMBIENCE`), one sustained
  synth each, steered every frame by the world — how far on the lamps are,
  what is queued, the threat, and the scenery's own gust (`scenery.air()`,
  the signal the litter, the flaps and the steam already ride, so the wind
  heard is the wind seen: Breath of the Wild's grass and its wind are one
  system). The MURMUR is the horde's own moans, far, beyond the ceiling,
  riding what is queued and not yet on the board, so the horde is heard
  before it is seen; the BIRDS come with the dawn, keyed to how far on the
  lamps are; and the SCORE comes and goes over it. What the air is made of
  is the sixth pass and the seventh, below. THE AIR IS THE
  BOARD'S: under a screen over the street it drops to `mix.menus`, a trace
  — felt behind the glass, not heard — and under the title it is off.

**The unlock, the pause, the switch.** A context may only start inside a
gesture, so the engine arms capture listeners on the window for the first
pointer, touch, key or click, builds the graph and resumes it there, and
takes them off once the context runs; iOS INTERRUPTS a running context (a
call, the mute switch) and hands it back suspended, so a state change that
was not this module's own re-arms them. A hidden page suspends the context
(`audio.hidden`, off `visibilitychange`); `Settings.sound` is the one
switch — *On*, *Effects only* (the air's bus at zero), *Off* (suspended) —
and `mix.levels` holds the gains behind each. The shell sounds its own
moves through `ShellHooks` (a sheet rising, a page sliding, one going) and
a capture listener on every button; the ceremony asks for its cues
(`RunActions.sound`: a chime a step of the chord per star, the perfect
sparkle, the verdict, the dawn's four notes); a find, a buy, an equip and a
contract done are the app's to say.

**Silence is the default, and music is an event.** No bed of music, in
play or out of it: sound here is information — a ball about to be lost, a
body at the line, planks going — and a bed competes for the same channel.
The musical things are the chime's phrases (Breath of the Wild's piano
behaving as a sound effect) and, since the seventh pass, the SCORE's cues
— a phrase every half-minute, never a bed (below). The shell's sounds are
the Sheikah slate's manner: glassy, short, pitched, reverberant.

**A contact is a note** (`audio/key.ts`, `MUSIC`, the second pass). A
board is in a KEY: a root per place (`MUSIC.roots`, MIDI — the Street in D,
the Park in F) and a scale per hour — minor pentatonic while the lamps are
on, major once they are off, so the dawn is a change of mode and not only
of light. A layer marked `tuned` is quantized onto the key's nearest note
from where the row states it (`quantize`, any octave) and moved a scale
step per ZONE across the lane (`degreeAt`, `step`; six zones over the
arena's width), and drops its jitter and velocity pitch to do it — a note
out of tune is worse than one that repeats, and the material under it (the
shield's ring, the concrete's knock, the body's thud) keeps both. Every
ball row's `tone` layers are tuned and nothing else about a contact is,
which is how ten rows stay ten timbres (a sine, a triangle, a square,
glass, a sub) and all of them in tune; the lane is a keyboard and a rally
is a melody the paddle writes without meaning to. A tuned `pings` picks the
scale's notes inside its band (the Frost's shatter is an arpeggio, a
sparkle a chord), the chimes and the shell's taps land in key, and the
drone sits on the root and slides to the next place's over two seconds.
Pentatonic both ways on purpose: five notes that never clash, so a tide of
contacts landing together is a chord. Pure and tested; the engine computes
the key each frame from the scene and the lamps and hands it to the
planner, the shell's cues and the bed.

**The wind is low and slow.** The first bed was brown noise through a
bandpass at 380 Hz at half the mix with a pink whistle at 2.5 kHz beside
it, and the first listen heard it as constant static — the loudest thing in
the game, and the one wrong thing. Wind is felt in the chest and heard in
the gusts: two brown noises through a lowpass at 200 Hz that breathes,
panned either side and out of step, opening to 3× in a gust; the whistle a
thirtieth of that, ×5 in a gust. The `shuffle` came in the same pass: feet
dragging toward the line, steps at an uneven rate from either side, keyed
to `sim.threat` — the one bed layer that is information.

**Nothing in flight is static** (the third pass, after the second listen).
The wakes were steady filtered noises — the Standard a bandpassed white, the
Frost a highpassed white, the Ember and the Wildfire bandpassed pinks — and
so were the park's rustle and the lamps' buzz, and every one of them was
heard as static, because a filtered noise held still is static whatever it
is called. The rule now, held by `test/audio.test.ts`: a wake's noise is
brown or lowpassed under 500 Hz — a roar, a rumble, a breath. Fire is POPS
(`WakePops`, `audio/wake.ts`): short bandpassed bursts at an uneven rate
that rises with speed, over a low roar; that is what a crackle is. Glass and
lanterns are tuned shimmers, a `detune` pair that beats and moves as a pair
with the key. The Standard is silent in flight. The lamps HUM (three sines
with a stutter) and the leaves FLUTTER (a fast random amplitude, deep, and
only in the gusts) — both gone in the seventh pass. `wake.ts` is one module the engine and the sheet share,
and the sheet renders a bed layer at `mix.air` × its gain — the first sheet
played every layer at 1 and was heard as a wall the game never plays.

**The rally climbs, a kill is a chord.** Clean
catches in a row (`MUSIC.streak`) lift every tuned note by scale degrees —
three (a fifth in both pentatonics) at six, five (an octave) at fourteen —
and two chime notes in key say the tier was reached; a lost ball drops it
back and the next catch is heard lower. Every ball row voices its kill with
a tuned note of its own on top of the body's death: the Bowling and the
Void the root an octave down, the Lantern a fifth up, the Wildfire a dyad,
the Arc a low square. (The drone carried a THIRD over its root that said
the mode, minor under the lamps and major as they went out, until the
seventh pass took the drone out; the score's lines say it now.)

**The throat's breath is the vowel whispered** (the fourth pass, after the
third listen). Every row the listen named — the groans, the grunt, the
yelp, the gasp, the three deaths — shares the `voice` layer, and its breath
was raw white noise through a wide bandpass mixed beside the voice: static
by construction. The breath is now noise INTO THE SAME FORMANTS as the
sawtooth (`mix.breath` of it), a whisper of the same vowel; the saw is
tilted by a lowpass before the formants (`mix.tilt`), so its top harmonics
do not buzz; the tremor is mostly pitch — cents of vibrato on the
oscillator's `detune` (`mix.vibrato`) with a little tremolo on the gain
(`mix.tremolo`); and the roughness is baked SLOW NOISE (`bake.wobble`:
random values at `mix.wobbleHz`, cosine-interpolated; `synth.modulate`
plays it onto any param at any rate through `playbackRate`) on the gain and
a little on the pitch. That last replaced every slow modulator in the
engine — the throat's roughness, a wake's flicker, the lamps' stutter, the
leaves' flutter were all brown noise through a biquad at 8–14 Hz, and a
biquad that low leaks hiss into whatever it modulates. The kills' wet slaps
and the dive's scrape went from white to pink; the throw's air is a
resonant whoosh rather than a highpassed hiss. The gust the beds read is
now 0..1 (`scenery.air()` divides by the signal's own peak of 1.56): the
park's wind was sized for 1 and gusted to 1.56, which was the "too loud".

**The tally counts.** `Ceremony.tally` takes a cue and calls it while the
score rolls — how far along, every 45 ms — and once when it lands; the
cleared and dawn screens hand it to `RunActions.sound` as `tick` at a
keyboard degree that climbs with the number, and `land` (two chime notes an
octave apart) at the end. The arcade's oldest reward, in key.

**The music is the player's own tracks** (`audio/music.ts`, the fifth
pass). `src/audio/music/track-N.mp3`, found by one `import.meta.glob` the
way the portraits are, sorted by N, played in order on a loop with a
crossfade of `mix.music.fade` between two decks — an `<audio>` element each
behind a `MediaElementAudioSourceNode`, streamed, never decoded whole (a
five-minute track is fifty megabytes of floats on a phone). A deck's gain is
only the crossfade; the level is the bus's; `musicIn` carries `mix.music.
gain` and the road's share (`inPlay`) on a node of its own, because the duck
and the road's share on one param fought and the duck lost. THE BLESSING: a
media element may only start inside a gesture, and on iOS that is per
element, so the engine's unlock plays both decks on a generated instant of
silence (a 48-byte WAV data URI, made in code) and pauses them; from then on
the crossfade may start whatever it likes. A hidden page pauses the decks
(`music.suspend`) as well as the context — an element's clock runs on
whether or not the graph renders it. A file that will not play is skipped
and said once under dev. Every track needs a row in `ASSETS.md`: the first
thing in the repo that is not the repo's own.

**A level per bus** (`Settings.effects/air/music/shell`, W21c). The one
three-way switch became four `Level`s — *Off* · *Quiet* · *Normal* · *Loud*,
`mix.levels` holding the gain behind each name, loud over unity on purpose
with the limiter as the ceiling — on a Sound page of their own off Settings,
with one toggle that is not a level: whether the music plays under a live
board (quieter, ducked) or waits for between boards. `readSettings` reads
the old `sound` field once more as the default the four salvage against, so
a player who had chosen *Effects only* keeps the air off.

**The horde does not all speak** (`THROATS`, `SoundDef.chance`). A board
opens with thirty bodies walking in, and the first cut groaned for every
one: a chorus, not a sound. A body is heard by the odds of what it did and
what it is — rolled before the coalescing so a silent one counts for
nothing. Since the seventh pass (below) the table also says WHICH voice: a
walker walking in is never heard, a body deciding on the line moans a
third of the time, a brute roars arriving, always; a flinch is silent. The
murmur carries the crowd; a moan means one body. The music opens quiet and
between boards by default.

**The air is in key, and a gust is a note** (the sixth pass, after the
fifth listen). The listen named "humming" and "a wind sound that comes on
sometimes, almost pure noise, hard on the hearing". Five airs were
filtered noises with a tone or two among them, and the gust lifted the
whistle six times (`gust: 5` on a hiss at 2.6 kHz) — that was the wind
that comes on. Every held layer went TONAL and sat on the board's key
(`BED`, `beds.ts`, each layer keeping its own copy of the key and sliding
its tones when it changes). The PAD, the HUM, the SHIMMER, the INSECTS and
the PHRASE below were all taken out in the seventh pass — four held tonal
beds under every second of a board were what the next listen called "not
pleasant" — and are kept here for what they taught; the WHISTLE and the
BREATH stand:

- the PAD (`drone`): the city under everything as a chord — the root an
  octave down, the fifth, the root, the fifth above, each a pair of
  triangles `beat` Hz apart so it beats slowly, each drifting on its own
  slow noise (`modulate` at 0.07 Hz) so the chord breathes like a distant
  choir, panned apart, under a lowpass that breathes; the THIRD still says
  the mode (`MUSIC.third`). Two saws a hair apart were the first drone, and
  a detuned saw is a synthesizer whatever it is under.
- the HUM (`hum`): the lamps on the key's root an octave down, its
  harmonics as sines, stuttering on baked slow noise. It was the mains at
  100 Hz, which against a root in D is a tritone — the "humming" was a
  lamp out of tune with the street.
- the WHISTLE (`whistle`, replacing the hiss): THE WIND SINGS. A gust's
  voice is an Aeolian tone — the note wind makes over a wire or an edge — a
  sine on a note of the key's upper octave with its octave under it on the
  other side, a slow vibrato, slow noise on its gain; it swells in late in
  the gust (`curve` 1.6 on the gust) and rises less than a semitone as the
  gust peaks (an Aeolian tone climbs with the wind), and the next note is
  picked a step or two along the scale WHILE IT IS SILENT, so a night of
  gusts is a slow pentatonic wander and no note ever steps mid-air.
- the SHIMMER (`shimmer`, replacing the park's rustle): the leaves as
  light — four triangles two octaves over the root on the scale's notes,
  spread across, each fluttering on its own fast noise, living in the
  gusts. A fluttered pink noise was the rustle, and a fluttered noise is a
  noise.
- the INSECTS: two crickets on the key's nearest notes a step apart,
  trilled by a sine (a square trill was sidebands) in their own bursts from
  their own sides; the BIRDS open each phrase on a note of the key (the
  major, by then) and slide up off it; the MURMUR's throats on an open
  fifth (root, fifth, octave two octaves under — the pad's own chord,
  hollow) wandering off it, and darker, because it is far.
- the PHRASE (`phrase`): Breath of the Wild's field piano, the one thing
  that game plays over its silence — a few chime notes, a random walk on
  the scale around the chime's own note, from somewhere across the lane
  and mostly in the room, soon after a board opens and then every
  half-minute or so. ONLY WHILE THE BOARD IS PLAYED AND NO TRACK OF THE
  PLAYER'S IS (`BedWorld.playing`, which the engine answers from
  `music.playing()`): the game's own piano yields rather than laying a
  pentatonic over a track in another key. A phrase and not a bed of music,
  and one row to cut if it is too much.
- the BREATH (`wind`): the one held noise left — brown under 110 Hz, two of
  them panned apart breathing out of step, a gust opening the filter to
  165 Hz and lifting it at most 1.8×. Felt, not heard. `test/audio.test.ts`
  holds a noise layer's `gust` to 1 and the breath under the chest.

The murmur was not static and did not change for that reason: it went to
the fifth for harmony's sake. (The seventh pass made it the horde's own
moans, far, one at a time — a held chord of three saws is not a crowd.)

**And the air is the board's: between boards it stands down.** The listen
after the sixth pass heard the new air "playing when it shouldn't, in the
menus, when the regular music is playing", and slightly loud on the road.
Both are the same fact: `mix.menus` was 0.4, which is right for WEATHER
behind a screen and wrong for MUSIC, because between boards the player's
own track is playing in a key of its own and two tonal beds in two keys is
the one thing that cannot be mixed. So the air steps aside for the music
(`mix.menus` 0.1) exactly as the music steps aside for the board
(`mix.music.inPlay`), the piano yields to a playing track outright, and
the road's air came down a step (`mix.air` 0.5). The street is still SEEN
under Tonight's scrim; that is the picture's job, not the air's. What
the loudness taught: TUNED CONTENT CARRIES FURTHER THAN NOISE AT THE SAME
LEVEL — the pad measured 6 dB under the drone it replaced (RMS −35.9
against −29.9) and was heard as louder — so the levels of a tonal air
cannot be inherited from the noisy one it replaces, and every row this
pass added now sits under the murmur, the one layer of the air that is
information.

**The horde has two voices, and the score is a music box** (the seventh
pass, 2026-09-22). The listen: "a lot of zombie sounds that all sound very
similar and not very good", "the background music during the game is not
pleasant", and Breath of the Wild, Goosebumps and Are You Afraid of the
Dark? as what it should be. Offered a recorded or generated bank, the
user chose to stay synthesized with fewer voices.

- TWO VOICES, EACH A BANK. Seven rows spoke on one throat — walking in,
  deciding on the line, a flinch, a yelp over the edge, a groan in every
  kill, and the bearer's grunts at a throw, a dive and a cleared board.
  Two do now: a MOAN (three shapes) for a body that has decided on the
  line, a ROAR (two) for a brute. `SoundDef.variants` is a small bank,
  one picked per instance by the planner's `layersOf`; `THROATS` resolves
  an `enter` or a `commit` by the body to a row and its odds. A kill is a
  thud and the ball's note; the bearer does not grunt.
- A BETTER THROAT (`synth.ts`). The mouth MOVES (`vowelTo`: the three
  formants and their Qs glide from one vowel to the next over 85 % of the
  sound — a held vowel is a filtered buzz); the pitch has a LINE (`arch`:
  up a bump that peaks a third of the way in and is gone by 70 %, then
  down to `to` — the contour a moan is known by, where the old one was a
  random wander in four steps); the throat CREAKS (`fry`: the saw's level
  swung by a sine an octave under it, riding the same detune so the two
  stay phase-locked — period doubling); a brute GROWLS (`growl`: the baked
  slow noise played at `mix.growlHz`); a moan is darker (`tilt`). Every
  modulation — tremolo, roughness, growl — acts on a gain stage AHEAD of
  the envelope, so it is a share of the sound and dies with it; it rode
  the envelope's own param, at a depth fixed to the peak, and swung the
  tail round zero — the old rows' spectrograms show a deep pulse every
  tenth of a second.
- THE MURMUR IS THE SAME MOANS, FAR (`BED.murmur`): one at a time from
  anywhere across the lane, two semitones low with three of spread,
  lowpassed at 700 Hz, mostly in the room, every 5.5 s with a trickle
  queued and every 1.6 s with the whole horde. One voice for the horde.
- THE SCORE (`audio/score.ts`, `BED.score`), in place of the pad, the hum,
  the crickets, the shimmer and the field piano. Three instruments, the
  three sounds of a children's ghost story and the three a synth plays
  honestly: a MUSIC BOX (`tine`: a 2.1 s fundamental, a twin 2.6 Hz sharp
  for the shimmer every music box has, a faint octave, the cantilever's
  6.27× partial gone in a sixth of a second, and a pin's `click`); a
  THEREMIN (one voice a line — a sine with a triangle under it for the
  reed, a `setTargetAtTime` portamento between notes, the first scooped up
  45 cents, the vibrato ramped in 0.35 s into every note, a dip and swell
  on each re-articulation, a long release); and a PIZZICATO (`pluck`: a
  string's five harmonics, the higher ones shorter, and a finger's snap).
  A CONDUCTOR (`createScore`) keeps a grid of bars from when the score was
  built: every 16–34 s a CUE lands on the next bar — a motif on the box, a
  phrase on the theremin, or the box answered by the theremin a bar after
  it ends (odds 5 : 2 : 3), never the line played last — and when 12 or
  more bodies are alive a PHRASE of four pizzicato bars walks under it,
  cut short under 7, louder with the threat, then a REST of four to eight
  bars whatever the crowd does (an ostinato under a park board's minutes
  of eighty bodies would be a bed again). Every line is WRITTEN, in
  eighths, whole bars: the night's minor with its sixth and raised
  seventh (the lullaby down through the sixth to the leading note and
  home, the question left on the sixth, the carousel's chromatic slide,
  the nursery rhyme, the sting), the dawn's major, when the theremin
  stops. The pitches are exact semitones over the place's root FOLDED
  INTO EACH INSTRUMENT'S REGISTER (`registerRoot`: pizzicato 90–180 Hz,
  theremin 250–500, box 500–1000), never quantized onto the contacts'
  pentatonic. Only while a board is played and no track of the player's
  is; over a screen nothing is scheduled and the next board opens with
  its own quiet.
- A `sine` MATERIAL is additive in every register, because the modal
  switch from a filter to a sine by ring is a change of timbre and an
  instrument has to sound the same at D3 and F3; its transient is its
  `click` (the burst heard directly), which a sine mode never gets.
- LEVELS ARE THE OLD AIR'S, measured on the sheet: the box peaks at
  −26 dB, near the field piano's −27; the theremin's RMS near the pad's
  −41 (it read −29.6 at first, eleven over the pad the listen had called
  too much); the pizzicato peaks at −28.

`npm run sounds` has a tile per motif, phrase and pizzicato bar
(`score:*`), held to the static band like the air, and a long tile per
place for the score and the murmur; `shots/sounds-before/` is the pass
before, rendered from HEAD in a worktree, for an A/B. `__zb.audio().score`
counts cues and bars, so `scripts/smoke.mjs` proves the score plays on a
live board and schedules nothing under the result screen.

**The balls, heard well** (the eighth pass, 2026-09-22). The listen: "the
arc ball and the frost ball sound good but it is too constant". Five ball
rows held a tone for the whole of every flight — the Frost a beating pair
of sines at 2.6 kHz, where the ear is most sensitive, the Arc a sawtooth
buzz at a level that hardly moved with speed, the Lantern, the Comet and the
Rift a hum — and nothing else about a flight changed while the ball was up.

- A WAKE IS A FLOURISH (`WakeDef.rest`, `tail`; `audio/wake.ts`). Its body
  — the tones, the roar — is a gain under an envelope the engine drives
  with SECONDS SINCE THE BALL'S LAST CONTACT: in over `mix.wake.attack`
  (50 ms, so the contact's own transient is heard clean), back over the
  row's `tail` to `rest` of itself. A row that holds a tone rests at 0.15 or
  under (the Frost and the Arc at 0); a fire keeps half, a bowling ball's
  rumble 0.6, because those do not stop between hits. The engine kicks a
  ball's clock (`kick` in `audio.ts`) on its wall, shield and hazard
  contacts and its launch — events that name the ball — and on a hit or a
  kill, which name the body, for the ball nearest it.
- WHAT TICKS IS HEARD THROUGH IT. Pops and the new GLINTS (`WakeGlints`:
  tuned sine pings on the key's notes inside a band) go to a gain of their
  own beside the body, at the wake's level but outside its envelope, and
  come thicker after a hit (`floor` of their rate in the rest, the row's
  `rest` or a quarter, whichever is more). The Frost ticks with glints and
  the Arc snaps with pops, where each held a tone.
- WHERE THE BALL IS (`mix.wake`). Over both, a level the engine sets per
  frame: `far` of itself at the ceiling (a wake only darkened with distance
  before), up to `approach` more coming straight at the shield and
  `recede` less going away, the ball nearest the shield in full and every
  other at `others`, and all of them stepping back toward `fatigue.floor`
  as the rally counts toward `fatigue.at` clean catches — the contacts'
  notes carry a long rally.
- THE ARC'S CHAIN IS A RUN. A chain's hops were emitted on one tick and
  played one identical zap each, and the coalescing folded all but the
  first. The planner now places hop n at `n × mix.arcStep` and `n` scale
  degrees up, folded only against its own hop (`shape`'s `fold`), and the
  `arc` row is a tuned zing over a crack of static: a chain of three is a
  three-note run.
- A CONTACT HAS A HAND IN IT (`mix.contact`, `Cue.bright`, `Cue.vary`,
  `Shape.vary`). A row that answers force is played through a lowpass that
  opens from `soft` Hz at a crawl to `hard` at the cap (one filter with the
  distance's, the darker of the two), and each layer after the first takes
  its own level within ± `vary` of the row's, so a long rally is never the
  same blend twice. A WALL now takes the ball's pace as its force: it took
  the hit's normal over the cap — a unit vector, so a constant — and
  `wallTrim` scales the walls back to where that constant had them.

Measured on the sheet with the wake struck every 0.9 s (its tiles are that
now, 2.7 s long, since a held tile is a sound the game no longer plays):
the Frost's flight 5.7 dB under its old level and the Arc's 6.4, both near
silence between hits; `scripts/smoke.mjs` and a real-time probe on the
Frost, the Arc and the Ember run clean.

**A sound never stops the game** (2026-09-22). The flourish above crashed
the game in play: a contact is stamped `mix.lookahead` ahead of the clock,
so seconds-since-contact was negative for a frame after every hit, the
envelope and the rate of pops and glints went negative with it, and the
scheduling loop counted backwards until a buffer source was started at a
negative time — which THROWS, and nothing caught it before the frame loop.
The sheet could not see it: its wake tiles never ask for a time before a
contact. Fixed three ways over: `flourish()` (pure, exported, tested at
negative, zero, NaN and infinite times) clamps; every source in the engine
starts and stops through `startAt`/`stopAt`, which turn a bad time into now
and a bad offset into zero; the pop and glint loops schedule at most
`MAX_TICKS` a frame; and the engine's facade is `guarded` — every entry
point in a try, a failure skipped and said once in the console. The Arc's
hop became a strike at the same time: a crack, a zap sweeping down, a
crackle and the jolt in the body, under the tuned zing that climbs the
chain — the zing on its own was not heard as lightning.

**A board ends in the voice it was played in** (the ninth pass,
2026-09-22; `audio/finale.ts`, `FINALE`). The endings were four rows of
the shell's table — a chime per star at a major triad (out of key over a
minor night), a chime for the verdict, four chimes at dawn, a tick and a
chime for the roll — and nothing at all on a loss. `createFinale` plays
them on the score's instruments, exported from `score.ts` as single notes
(`tineAt`, `bellAt`, `pluckAt`) beside `playBox` and `playTheremin`, every
note an exact frequency off the key's root folded into its register. The
ceremony (`ui/screens/run.ts`) calls `RunActions.finale` at its own beats:
`begin` (the engine ducks the player's music and the street's air for the
ending, `FINALE.hush`), `tick` with the roll's progress (a music-box note
only when `tickStep` reaches a new step of the key — a run, never a note a
frame), `land` and `total` (the tally's cue now hears the value, so the
last landing is the one that locks the score in: a low pluck, a sub, the
key's triad struck in bells), `star` and `nostar` at each star's beat (the
key's own triad — `triad`, its third whichever the hour's scale holds —
fuller at every star; a missed star its note muted), and `verdict` with the
stars (down in minor, up to a major chord, the theremin rising). A
ceremony landed by a tap (`Ceremony.skipped`) hears only the total and the
verdict. The app plays `overrun` as a lost night's screen comes up — the
music box winding down under the theremin — and the dawn screen `dawn`,
the box's dawn line in major over a swell with the birds, its roll unheard
under it. One level for all of it (`FINALE.gain`), measured on the sheet's
`finale:*` tiles: three stars −7 dB down to one star −14, the loss −13.5,
under the find's −5.6.

**Measured, then heard.** `npm run sounds` (`sounds.html`,
`src/studio/sounds.ts`, `scripts/sounds.mjs`) renders every row — the
sounds, the shell's, each body's death, each ball on the shield and putting
a walker down, each wake, each bed layer — through an `OfflineAudioContext`
on the same synth with a seeded stream, reports peak, RMS over the sound's
own span, length to −60 dB and DC, fails a row that clips, vanishes or runs
on, writes the WAVs and photographs a sheet of waveform over spectrogram.
AND HOW MUCH OF IT IS STATIC (the sixth pass): `static` is the spectral
flatness — the geometric mean of the power over its arithmetic mean, 0 for
a tone and 1 for white noise — taken inside each octave from 300 Hz to
9.6 kHz (the band the ear is sharpest in, an octave at a time so a slope
is not read as a peak), each octave weighted by its share of the row's
whole energy from 40 Hz up, so a rumble under the chest says nothing and a
held hiss says what fraction of the sound it is. Every held row — a bed
layer, a wake — must read under 0.2; a one-shot is not held to it, since
a groan has breath and a shatter is a burst. Calibrated against the rows
the listens had named: the wind's hiss 0.54, the leaves 0.51, the old wind
in its gust 0.10, a groan 0.22; a chord, a hum, a chime and a crackle of
pops all under 0.1. Two things the calibration taught: one flatness over
the whole band read a brown noise's tilt as 0.00 while the ear called it
static, hence the octaves; and at 2048 points the murmur read 0.40 — a
73 Hz sawtooth's harmonics are closer than the window's mainlobe, so a
comb read as noise — hence 8192.
The first pass measured five rows clipping raw (the blast at +3.2 dB, four
ball-kill stacks) and the throats at −28 dB — three formants at their Q pass
a fifth of a sawtooth, so `mix.voiceBoost` lifts every throat as
`mix.modalBoost` lifts every mode. What the sheet cannot say is whether a
row sounds right; that is the play button on every tile, `s`/`S` in the
live mix, and a pair of ears. The groans were the row to listen to first:
formant synthesis is the one technique here that may not carry a close-up,
and a generated bank of eight would be the one recording the game has a
reason for. The listen did find them wanting; the answer chosen was fewer
and better synthesized ones (the seventh pass, above). The real-time claims — unlocked by the first
tap, the air on under the board, voices in a rally, silent when hidden and
back when shown — are `scripts/smoke.mjs`'s, and it makes them.

## The frame, and the two things that can take it away (2026-09-20)

**How often the game draws** is `app/pace.ts`, pulled out of the loop and
tested because it is three lines of arithmetic with four ways to be subtly
wrong and every one of them shows up as a frame rate rather than an error.
The rule: N is the display's measured rate over the cap, FLOORED, and a
frame that is skipped is skipped whole — no dt, no step, no draw — with the
time it covered landing in the next frame that draws.

The floor is the whole of the rule, and the module's header is where the
measurements live: the `hz > cap * 1.5 ? round(hz / cap) : 1` it replaced
put a 90 Hz panel exactly on its own threshold, so any jitter flipped the
decision frame by frame and the panel drew ~69 fps of alternating stutter.
Flooring removes the threshold rather than moving it, and can never land
below the cap, which rounding could. `test/pace.test.ts` holds the table
(60 → 60, 90 → 90, 120 → 60, 144 → 72, 240 → 60), jitter included.

**A lost WebGL context is a hidden tab that did not say so.** The GPU takes
the context back when the OS is short of memory or another tab wants it,
which is routine on a phone. three heals the PICTURE by itself — it calls
`preventDefault()` on the loss, which is what allows a restore at all, and
re-uploads every geometry, texture and program on the way back, with
`render()` a no-op in between — so nothing in the renderer breaks. What
three cannot know is that this is a game: ungated, the loop goes on stepping
the sim against a canvas that draws nothing, and a loss of a few seconds is
a few seconds of horde walking into a breach line the player cannot see.

So the stage REPORTS it (`Stage.onContext`, `Stage.lost`) and the app
decides: a loss pauses the board exactly as a hidden tab does, and unlike a
hidden tab it pauses whatever `Settings.pauseOnLeave` says — that setting is
about a player who looked away, and this player is still here, looking at a
blank street. The loop's `live` gate takes `!stage.lost()` too, for the case
where the pause was refused because a screen was already up. The restore
leaves the game PAUSED: the picture coming back is not permission to resume
a rally. Only a real browser can prove any of this, so it is
`scripts/smoke.mjs`'s, through `WEBGL_lose_context`.

## Rendering budget rules

The phone is the budget, and what a phone feels is FILL and REFRESH
(`render.perf`): the loop renders at most 60 fps in play and 30 under a
screen, a phone gets a 1024 shadow map, and the pixel ratio is capped at 2
and stepped down from there only while frames are being missed
(`app/governor.ts`). No post-processing pass, ever. The per-frame work is
otherwise cheap where phones are strong: one directional key with one
shadow map fitted to the view (the exception plan §3 allows,
`render.keyShadow`), one hemisphere fill, and the lamps and the breach line
as light painted into the ground plus a float per instance — never a GPU
point light. The ground is Lambert, not Standard: it is the one material
under every light on every pixel. Everything that moves is an
`InstancedMesh` with `DynamicDrawUsage`; the horde's mesh is PACKED, so its
`count` is the bodies there are, and the other pools keep their live
entries at the front and send only those. About 36 draw calls; 140–155 k
triangles on a hard street through both passes (it was 390 k while the
horde drew every block it had).

**What was audited and what it found (2026-09-18).** The two costs that
scale with the horde are the puppets' POSING (CPU: 29 matrices a body then,
31 since the character pass, live and falling; a settled corpse is written
once) and the DEAD in the depth pass (a corpse is 29 boxes then, 31 plain
boxes since, cast and drawn for as long as it lies there).
The pools went to 96 for the Park, so the second had to be bounded: THE
FLOOR HAS A BUDGET (`render.corpseSink`, `render.corpseKeep`) — a faded
corpse sinks into the road and is drawn no more, its stain and its thrown
limbs with it, and never more than `corpseKeep` are drawn at once, the
oldest going first. The sim's corpse ring is untouched, being replay
state. What was looked at and left: the fog's four sines per fragment (the
one per-pixel cost the murk adds; a texture would be a sampler on every
material, which is the cost it exists to avoid); the whole-buffer upload of
the puppet mesh's matrices each frame (`updateRanges` would upload only the
live blocks — worth doing the day a device readout says the upload is
felt, and not before); and the pixel ratio, whose next step down is 1.5 —
the one lever that halves fill, and the one to try FIRST on a phone that
struggles, from the `f` readout.

**What the performance pass did (2026-09-23).** Measured before touching
anything, by scratch probes in real time: CDP's CPU throttle, the main
thread's metrics, V8's sampling heap profiler, and GPU time off
`EXT_disjoint_timer_query_webgl2`, which headless Chromium on the RTX does
expose — the absolute milliseconds are a desktop's, the PROPORTIONS are
the finding. A busy street frame was 1.28 ms of GPU: the shadow pass 43 %,
the ground's fill 42 %, the horde 38 % (most of it ~4 700 EMPTY blocks of
the mesh's 6 120, drawn in both passes), the set 33 %, the transparent
things 29 %, the bearer 17 %; a pixel ratio of 1.5 took a third off it.
Under Tonight the scrimmed street was drawn at the full 60 for 2.4–3.2 ms
each. Five changes, each measured again after:

- **Under a screen: 30 fps and a lazy shadow** (`perf.menuFps`,
  `Stage.shadowsLive`/`refreshShadows`, `perf.menuShadowEvery`). The key's
  map is redrawn while the camera moves (the menu dolly), when a board is
  dressed, and once a second for what drifts. Tonight: 60 draws of 2.7 ms
  a second became 30 of 1.1 — four fifths off the GPU's second, and half
  the main thread's at a 4× throttle (157 → 75 ms a second).
- **The horde is packed** (`Puppets.claim`/`release`). A body takes the
  next slot of the mesh when it walks on or falls, and when it goes dark
  the LAST slot's block moves into its place, whole — every per-instance
  array it is drawn with — so the run is unbroken and `count` is what is
  there. The limbs' pool sits at the FRONT of the mesh, fixed; the shadow
  caster (which shares the matrices) takes the count in `onBeforeShadow`.
  A harness asks `__zb.bodyAt(block)` where a block is drawn; `block × N`
  means nothing now. A hard street: 391 k → 153 k triangles and 1.78 →
  1.41 ms of GPU; the Park's tide 419 k → 139 k; the Lodge's siege 403 k →
  100 k and 3.35 → 0.87 ms.
- **Upload what is used** (`uploadFirst`, `uploadSpan`, `Dirty` in
  `render/instanced.ts`). three sends a whole array unless it is handed a
  range: the horde's arrays went up whole every frame (743 KB), and so did
  every sprite pool, empty or not, and the set's flaps, springs and glow.
  A pool now sends its live front, the set one range from the first
  instance touched to the last (a whole write outranking any range in the
  same frame), and a pool with nothing alive is not drawn at all.
- **The pixel ratio follows the frames** (`app/governor.ts`,
  `perf.adapt`). Stepped 2 → 1.75 → 1.5 after two seconds of frames drawn
  under 90 % of the cap in play, and only when the frames' own work is
  small (a CPU-missed frame gains nothing from fewer pixels); back up after
  eight clean seconds, the wait doubling each time a step up is undone.
  Only under the `auto` quality. Proved by a probe that handed the page
  two display frames in three: 2 → 1.5 in five seconds, back to 2 in twenty
  once the frames came back; at a 6× CPU throttle it never moved.
- **No numbers through a non-inlined call in the posing** (`Puppets.arg`,
  one scratch record for the per-body values `paint`, `write`, `compose`
  and `lampOn` read). AND THE ALLOCATION THE PROBE CHARGED TO THE POSING
  WAS MOSTLY V8 WARMING UP: after twenty seconds of play `Puppets.update`
  read 4 MB/s, after a minute 0.02–0.4. `--trace-deopt` showed why — a
  function that long deoptimises the first time each rare branch runs (a
  first kill, a first sink, a first limb thrown) and runs unoptimised,
  every double a heap number, until it is recompiled; a dozen of those in
  the first forty seconds and none after. Measure allocation after a
  minute of play, never twenty seconds. (Safari's engine NaN-boxes its
  doubles, so on an iPhone none of this allocates at all.)

What is left, measured and not worth a change: three's own uniform uploads
(a number crossing into WebGL is boxed), and the ground's fill, which is
the Lambert ground under the lamp map and the moving lights at every pixel
and which only the pixel ratio moves.

`shots.mjs` finds the body mesh by NAME (`bodies`), not by picking the
largest InstancedMesh: the set's props are unit cubes under the same cel
material and their count divides by the body pool just as cleanly, so the
old guess would one day have measured a street full of wheelie bins and
reported it clean. Its grounded check skips a body that is sinking.

## Where the M1.5 ragdoll goes

`Sim.corpses` already records (position, fall direction, type, tick) per
kill. `view.ts` poses a capsule from it. The ragdoll spike replaces that
pose with a pooled Rapier body driven from the same record, then snapshots
the settled pose back into a static instance — the sim never learns the
difference (plan §3's three-layer split).

## The shell — `src/ui/`

The game is the canvas; the shell is everything drawn over and around it.
`docs/ui.md` is the kit and the screens as designed; this is how the code is
laid out.

```text
src/ui/tokens.css     every colour, size, weight and the type ramp — 1:1 with
                      the Figma collection "UI v3", and the only place any of
                      them is written
src/ui/el.ts          el / set / fill / svg. The whole view machinery
src/ui/kit/           the thirteen components, one file each, named as in Figma
src/ui/kit/kit.css    their styles, sectioned per component
src/ui/shell.ts       the screen stack, the chrome, the sheets
src/ui/format.ts      how a number and the clock are written on screen
src/ui/art.ts         the collection's portraits, looked up by the row's own
                      key — one `import.meta.glob` over `src/ui/art/`, so the
                      build hashes them and nothing types a path
src/ui/art/           the pictures themselves (`src/studio/`, `ASSETS.md`)
src/ui/screens/       one file per screen — `run.ts` the title, W9 and the two
                      endings, `start.ts` S1/S2, `murk.ts` the eye field behind
                      them, `night.ts` W5/W6, `draft.ts` W7/W8, `loadout.ts` W3,
                      `between.ts` W2/W15/W17 and the tab router,
                      `collection.ts` W12/W14/W18/W19/W20 and the shelf pages,
                      `item.ts` W13 for every table and W22 Drops,
                      `horde.ts` W14 the bestiary and W14b a body's page,
                      `between-shell.ts` the context, the page shape and the
                      trail a pushed page carries (`Page`, `stackOf`)
kit.html              the kit page: every component in every state at 393
```

**The shell is a STACK, not a slot**, because the v3 flow is a stack: the map
presents a node preview over itself, the loadout presents a ball picker, and
both dismiss to what was underneath. A screen is `{ id, chrome, body }` — it
declares a nav bar, a tab bar, a sheet, a scrim, and the shell draws them; it
never paints its own. `shell.top()` is the id on top, which is what the frame
loop's "is the board covered" policy keys off, and `clear()` uncovers the
board. Nothing in `shell.ts` knows what a board, a night or a run is.

A screen that wants "tap anywhere" gets the whole LAYER, not the scrim: a
page panel covers the scrim entirely, so a handler on the scrim never fires.
A control inside it handles its own tap and the ground handler stands off —
otherwise Play fires twice.

A screen may also hand the shell a `back` — a full-bleed layer behind the
panel. The start menu's murk is one; W10 and W11's captures will be.

**A page over a screen gets the base black; a sheet does not.** A stack keeps
what is underneath in the DOM, and a page's scrim over another page shows
that page's text through the gaps between its groups, which reads as a fault.
So `announce()` puts black behind any PAGE above the bottom layer — and never
behind a sheet, because a sheet is felt over what is beneath it and the node
preview's whole point is the map still visible above it. A sheet carries a
grabber, and everything below the top layer is `inert`.

**A screen could name a WINDOW** (`Screen.window`, 2026-09-17 to 2026-09-23):
one element in its body that the live board showed through, the shell's
ground masked to everything but its rectangle. Tonight's hero card was the
one user, and it went with the deck (below, "Tonight is a deck"): only one
board can be live, and a board under a screen is an empty street. The shell
states every layout it draws now; the map still reads one back, one layer
down (`fitRoute` below), and so does Tonight's deck, to centre a card.

**THE MAP FITS THE ROOM IT IS GIVEN** (`fitRoute` in `screens/night.ts`,
2026-09-20). The route's field states its own height — the night's layers at
one authored pitch — and a screen with less than that scales the WHOLE
drawing rather than re-pitching it, so nodes, roads and the air between them
shrink together and a road still stops at the edge of the circle it runs to.
A second pitch for a deep night was tried first and is a magic number per
depth that is still wrong on a short phone. It became necessary when the Park
went eight layers deep: a flex item's automatic minimum is its own content,
so on a 375 × 667 phone the field simply refused to shrink and pushed the
Loadout row and the hint off the bottom of the screen, with *Start* printed
through the sky clock. `min-height: 0` on `.ng` and `.ng-stage` is the other
half — without it the stage is stretched by the field and there is nothing to
measure against. The room at the field's ENDS is what a caption needs and is
measured (26 for a node's half, 11 to clear its halo, 13 for the line): it
was 28 and had always overflowed, invisibly, into the slack a taller screen
leaves.

**How a screen arrives** is three animations and nothing else: a sheet
rises, a page pushed over another slides in from the right, a page arriving
over the BOARD fades. Transform and opacity only, off under Reduce Motion.
There are no exit animations.

**A REPLACEMENT IS NOT AN ARRIVAL** (`enterOf`), so a screen that replaces
another carries none of them. The fade is the one animation that runs on the
whole LAYER rather than on the panel, and the layer carries the ground the
scrim is painted on — so fading one in fades its 0.82 scrim in with it, and
the board behind comes up to full brightness for 180 ms and goes back down.
It was never a gap: `replace` unmounts and mounts in one synchronous block,
so nothing paints between the two, and the fix is to ask for no animation
rather than to close anything. A native tab bar does not animate between
tabs either — a tab is a place you are already in, not a screen arriving
over the game (2026-09-15).

**It was written for the tab bar and was always the wider rule** (2026-09-20).
Every tap of Tonight's difficulty or place picker flashed the street, and so
did every way out of an ending, because those paths RE-DRESS THE BOARD: they
clear the shell and put a screen straight back, and the second step had no
idea it was a replacement. Two halves to the fix. `enterOf` stops asking
whether both sides are tabs and asks only whether anything was there — and
fading the PANEL alone was tried first and was not enough, because Tonight's
scrim then lived inside its hero card rather than on the shell's ground, so
the window was a hole in a page that had not arrived yet. And the shell now
remembers the screen that just left (`leaving`), for as long as "just" means
the same turn: cleared on the next microtask, which is the end of the turn
and before anything paints, so whatever a handler does synchronously counts
as one arrival and a mount any later is a real gap that should animate like
one. Measured off the compositor at 60 fps — the card's band went 34 → 16 and
climbed back over 180 ms, which is this animation's own duration — and held
by `scripts/smoke.mjs`, since the stills harness holds the frame clock and
photographs the settled screen and is blind to it by construction.

**The board's chrome hides under a screen.** The paddle, balls, hit rings,
drops (`View.chrome`) and the breach line with its lamp (`Stage.chrome`) are
the game's UI in world space; `main.ts` turns them off whenever anything but
the pause sheet is on the stack, so under a list the street is scenery. The
bodies and the set stay.

**And the board does not TICK under one either.** The frame loop's `live`
asks `screens.current() === null` alongside the pause and hold flags. This is
a correctness rule rather than a saving: Play opens the board and then pushes
Tonight over it, and `ready` is not a waiting phase — `Sim.step` spawns the
waves and walks the horde in whether or not the ball has been served. So the
night's first board used to run for as long as the player spent reading the
menus. Measured 2026-09-15: thirty-five seconds of menu time and the board
opened with all six bodies already walking and none left off screen; a minute
unattended and the shield was gone, a life with it, five breaches on a board
nobody had seen. The pause sheet needs no exception, because pausing already
sets `paused`.

The thing to take from it is about the harnesses rather than the loop.
`npm run shots` holds the frame clock and steps by hand, so `live` is false
there whatever is on screen — it could not have caught this and never will
catch anything like it. **A claim about time passing has to be proved by
`scripts/smoke.mjs`, which is the only harness running in real time**, and
that is where the guard for this sits: the tick must not move between Play
and the loadout, however long the walk through the tabs takes.

**An opaque screen stops the renderer.** The start menu is its own art, not a
scrim over the diorama, so `Chrome.opaque` tells the frame loop the board is
hidden and the `render()` call is skipped — measured at 0 draw calls on the
title shot, against 25 before. Everything else still ticks: the scene has to
be current the moment Play uncovers it.

`app/hud.ts` is the in-play HUD ALONE now — score, best, board, what is left,
lives, shield, the live modifiers and the one line of transient text. It
builds its own DOM, as the shell does, so `index.html` is the canvas, the
vignette, the rotate prompt and the fatal overlay and nothing else: there is
one place a piece of UI is defined, and it is the file that owns it.

**There is no framework here on purpose.** A screen builds its nodes once and
updates them through handles it kept, the way `app/hud.ts` already does, so
nothing is diffing a tree while the renderer is drawing a horde. `el()` takes
one attribute bag: a function under an `on*` key is a listener, `text` sets
textContent, everything else is an attribute.

Rules that keep twenty screens from becoming twenty dialects:

- **A colour lives once, in `tokens.css`.** No component and no screen may
  name a colour, a size or a weight of its own. `CONFIG` stays the home of
  world and tuning numbers; tokens are the UI's, and the two never mix.
- **The tone helpers are last in `kit.css`.** A component states its own
  default ink — a tile's note is secondary — and a tone is the caller saying
  this one line *means* something, which has to win.
- **The UI layer carries its own reset.** The kit page renders without the
  game's `styles.css`, or a component is only correct in one of the two
  places it is used. That is what the box-sizing line in `tokens.css` is for.
- **Status bar and Home indicator are MOCK ONLY** (`kit/phone.ts`). On a real
  phone both are the OS's and the shell reserves `env(safe-area-inset-*)`
  instead of drawing anything; they exist so a screenshot can be held against
  the Figma frames, which include them.
- **A node type is a row** (`kit/node.ts`), the same as a zombie or a ball: a
  new kind of board on the map is a new entry in that table, never a new
  drawing path. The map node's STATE — ahead, here, taken — is separate from
  its type, because the road taken is the tint and that is the map's only
  colour.
- **The kit draws its own icons** as inline SVG. An icon font or a sprite
  sheet is a binary and `ASSETS.md` is the gate — which is also why the type
  ramp runs on `-apple-system`: on the phone the design targets, that IS
  SF Pro, and Inter in the Figma file is the stand-in for it.

`npm run kit` photographs `kit.html` at 393 CSS px to `shots/kit.png`, which
is the width every v3 frame is drawn at, so the PNG can be held straight
against the Figma kit stage. The kit is the one part of the app whose
correctness IS its picture: every screen is instances of it, so a component
that drifts drifts on twenty screens at once.

Vite builds `index.html` alone, so `kit.html` and the gallery never reach a
deploy — and until a screen imports the kit, neither does a byte of it.

### Tonight is a deck (2026-09-23)

`ui/screens/tonight.ts` is W2. The places are a DECK (`kit/deck.ts`) of
POSTERS (`kit/poster.ts`): one tall card per place in `placeOrder`, each the
place's photograph (`portrait('places', k)`, shot by `npm run studio` in the
real game), and one card for the places still to come. The card that comes
to rest in the middle is the choice; a DOCK under the deck acts on it.

**What it replaced, and why.** The hero card was a WINDOW onto the live
board (`Screen.window`, `cutWindow`): the shell masked the card out of the
page's ground, and — because re-measuring on `scroll` is a frame behind the
compositor and a phone's momentum scroll showed the street beside the card —
the hole that followed the card was CONTENT, a second ground inside the
scroller with the hole at the card's own offset. That machinery worked and is
gone, because the idea could not grow: only one board can be live, so a card
for every place could only ever be a picture, and the live board under a
screen is an EMPTY street (a board under a screen does not tick; its chrome
hides), so even the one place it showed had no horde in it. Under it the
places were a shelf of small cards below the fold on every phone — measured,
the row began at y 995 on a 393 × 852 whose tab bar is at 803 — and a pick
redrew the page to its top with the shelf reset, the chosen card scrolled
out of sight.

**A card at rest chooses without a redraw.** The deck reports a card once
it has SETTLED (`scrollend`, or 140 ms of quiet where there is none), never
while it is passing. Tonight then calls `Between.onChoose`, which is
`chooseNight(place, tier, false)` → `newRun(true, …, redraw = false)` →
`begin(false)` → `openBoard(false)`: the board is re-dressed behind the page
and `screens.show(null)` — which would have taken the page away — is not
called. The page, its scroll and the deck stay exactly where they were, and
the dock is redrawn in place. The re-dress is 15–25 ms of main thread on a
desktop and measured 58–91 ms at a 4× CPU throttle, so it runs on the task
after the next frame (`requestAnimationFrame` then `setTimeout 0`): the dock
paints first. A second card settling before then replaces the pending
choice; Play and the card's own page land it before they read the run.
Because a page can be pushed after a choice Tonight made without being
redrawn, `Between.run` and `Between.profile` are GETTERS in `main.ts` — a
page reads the run as it is. A siege writes no difficulty over the profile's
(`chooseNight`): its one is Easy, and swiping past the Lodge used to send the
Street back to Easy from Medium.

**The street dissolves, it never cuts** (`render/dissolve.ts`,
`render.dissolve`). A re-dress changes the set, the sky and the hour in one
frame, and under the 0.82 scrim that was a hard jump every time a card
landed. So `chooseNight(…, false)` HOLDS the picture first: one render, one
`drawImage` of the scene onto a plain 2D canvas laid straight after it
(`.dissolve` in `styles.css`, under everything else), then the re-dress
under it, and two frames later (the pace may skip the first) the held
picture fades off the new board over half a second as a Web Animation on
its own layer, so the re-dress's long task cannot stutter it. It is a copy
and not two boards blended in the renderer because the dresser rebuilds
the new set into the same meshes: once re-dressed, the old place exists
only in the pixels. The copy is at CSS pixels, a quarter of a phone's
buffer, which nobody can tell apart under the scrim. A second choice
inside the first's fade copies what is ON SCREEN (the board drawn into the
held picture at one minus its opacity), so the street never jumps back.
Only the quiet choice holds: a redraw brings a screen of its own.

**The deck's own rules.** Mandatory centre snap with `scroll-snap-stop`, and
ONE CARD A GESTURE besides: a hard enough flick still carried Chromium two
cards, so the deck remembers the card a finger landed on (`pointerdown`,
touch) and walks a longer landing back to the neighbour before reporting
anything. A tap on a neighbour brings it to the middle instead of pressing it
(a capture-phase click listener on the row); so do the dots, the arrow keys
and focus. FOCUS FOLLOWS BACK: however a card came to rest, a focus inside
the deck moves onto it — a wheel or a trackpad moving the deck under a
focused card used to leave the ring on the neighbour it slid off to, a
sliver of orange at the edge (2026-09-23) — and a card with no button of
its own (*Still to come*) takes focus itself, or the arrow keys stopped in
front of it with the ring left behind. A mouse gets drag and hover arrows,
as the shelf does. The first
layout PLACES the start card in the middle (a ResizeObserver — nothing has a
width before the screen is in the document); it is never scrolled to. The
neighbours step back — scale 0.95, opacity 0.45 — on a scroll-driven
animation over each card's own view timeline, on the compositor; where there
is none the cards stay full size. A shut card is looked at, never chosen.

**The dock is three rows of fixed height** — a control, a sentence, the
action — so every card's button lands where Play does and the page under it
does not move as the deck is swiped. The card's height is what the screen
leaves (`--poster-h` in `tonight.css`): 477 on a 393 × 852 (467 with a home indicator), 300 on an SE,
capped at 560.

**A place just opened is revealed once.** `bankNight` keeps the place a night
opened (`reveal`, off `recordNight`'s `opened`); the next Tonight takes it
(`takeReveal`) and slides the deck to it 650 ms after arriving, which chooses
it. *New* on its card is derived — open, never played there, and the player
has played something — so the first night there takes it off with nothing
stored. `scripts/smoke.mjs` proves the quiet choice (the same layer, the same
scroll, the dock following) and the ladder through the deck; the stills are
`tonight`, `tonight-street`, `tonight-shut`, `tonight-new`, `tonight-park`,
`free-tonight` and `waiting`.

## The start menu, and the eye field

`ui/screens/start.ts` is S1 and S2 — one screen with two amounts of earned
state. SINCE TONIGHT BECAME THE HOME (2026-09-23) it is the doorway, and it
carries no more than that: the logotype with the horde's eyes in its O, one
line, one button, *How to play*. Its tap is also the gesture a browser wants
before it will play a sound or go fullscreen, which is why it is not simply
skipped. The eyebrow is where a WAITING night stands and nothing else; the
place-and-hours line and the lifetime best went (a place is Tonight's to
choose; bests are a place's and a difficulty's). A newcomer (`main.ts`
`newcomer()`: no night finished and none waiting) reads one line of how to
play where the three gestures were a list — they are the briefing sheet's.

**Three ways out of one button** (`onPlay` in `main.ts`). A waiting night is
*Continue*, straight back into it (`resume()`: the pause sheet or the map —
it used to open Tonight, which offered Continue again). A NEWCOMER'S PLAY IS
A BALL: straight into the first board of the first open ROUTE (`firstPlace()`
— the Street on the web; none on the free side, whose only place is the
Lodge, so that Play opens Tonight), on Easy, via `newRun(false, …)` — no
Tonight and no loadout. Unless the URL shaped the run (`P.shaped()`):
`?place=park` is a link to the Park and lands on Tonight showing it, and
every harness boots shaped. Everything else opens Tonight. Pressing the
button, the horde NOTICES (`murk.notice()` and the breach line's flare) and
the navigation comes 380 ms later — so `RunActions.onPress` is its own call,
made synchronously in the tap, because `enterDisplayNow` (fullscreen, the
portrait lock) needs the gesture it is in. The harnesses wait for the title
to leave (`fromTitle` in both) rather than for a fixed pause.

`ui/screens/murk.ts` is the field (docs/ui.md has the table): four layers of
pairs, the count per 393 px of width, placed as fractions of THE ROOM above
the title's block (`--foot` in `murk.css`, so `top` is `calc((100% - var(--
foot)) * var(--yn))`), seeded by `meta/daily.ts`. It is ALIVE, and none of it
runs script per frame but the gaze: `pointermove`/`pointerdown` on the window
write two custom properties on the field once a frame (`--px`, `--py`), and
every pair works out its own turn in CSS from where it stands (`--xn`,
`--yn`, the layer's `--gz`), eased by a transition — a finger's touch is
looked at for 2.6 s and then they look down at the line again. The close-in
is a 48 s `scale` on each layer from the vanishing point; the flicker is one
full-screen layer's opacity and the bodies' opacity on the same 21 s clock,
the bodies standing IN FRONT of the lit fog so it silhouettes them; the
notice is a `scale` and a `filter` on the field. `Murk.stop()` lets go of the
window's listeners, called from the screen's `release`.

**The logotype is a drawing** (`kit/logotype.ts`, `kit/wordmark.ts`,
`scripts/logo.mjs`, the same day). Typed in `--font-ui` it was a different
logo on every platform — and on a Linux desktop Liberation Sans Bold, an
Arial clone at 700 for the 900 asked, which is what looked wrong on
localhost. `npm run logo` reads Inter Black's outlines (`@fontsource/inter`
through `opentype.js`, both dev dependencies; glyph by glyph, since
opentype.js has not got every GSUB lookup Inter uses and Inter's kerning on
these capitals is nothing), sets ZOMBIE over BREAKOUT at −0.03 em of
tracking and 0.8 em of leading with the ink at x 0 and the capitals at y 0,
finds the counter of the O as its smallest contour, seats the eyes on its
centre (each 0.26 of the counter's width, 0.13 apart) and writes path data
in font units. The component draws it as one inline SVG — two paths filled
by the tokens, the eyes' glow an SVG filter in the drawing's own units (a
CSS drop-shadow inside a scaled SVG is read in user units by one engine and
in screen pixels by another), an id per mark — sized at `--wm` em capped by
`--logo` and shrunk to its column by `max-width`. Nothing is measured at run
time any more, and `LOGO_FITS` measures the drawing, which is the same on
every machine.

What earns its keep in the field, kept from the first pass: one pair per
screen is CLOSED — a slit rather than two dots — and that single detail is
what makes every other pair read as an eye. The eyes carry two soft shadows,
because that is what glowing in the dark looks like; the horizon gets one and
dims. A body is LIGHTER than the void behind it, which is what fog does to a
silhouette. One red only. Every pair drifts on its own duration with a
NEGATIVE delay, because a field that begins in step never stops looking in
step. The lamp pools sit far enough off frame that what reaches the picture
is the edge of a pool.

## The night (plan §8 P4)

Three files above the sim, all headless and all deterministic, and one rule
holding them apart from it.

```text
meta/night.ts   nightFor(place, tier) → Night: nodes, layers, start, dawn
meta/board.ts   boardFor(runSeed, node) → EncounterDef
meta/run.ts     Run: the ledger, the roads, the totals, what a node pays;
                save() / restore() for a night left for now; who holds the
                open board (`watch`) and the levels held by hand (`held`)
meta/record.ts  a record per row — what a ball, a shield, a survivor has done
meta/salvage.ts the checks both saves read with: a count, an own key, a list
```

**A NIGHT IS A PLACE AT A DIFFICULTY (2026-09-18).** It was the DATE's until
then — `dailySeed()` seeded a route that scattered node types across whatever
places were unlocked and jittered every threat, scored once a day. A place is
a CAMPAIGN now: `CONFIG.campaigns[place]`, its layers in a table, walked at
one of three difficulties, the same boards every time. `docs/levels.md`
is the whole of that change — the tree, the difficulties, the hard road, the
specials, the chain that opens a place, and what went. Everything below about
the SHAPE still holds; what changed is that it is a claim about a table rather
than a property of a generator, and `test/night.test.ts` walks every campaign
against it.

**THE ROUTE IS A LAYERED DAG**, layers of one or two, every node of a layer
leading to every node of the next. Some layers fork, and a fork rejoins at
the layer after it. That single constraint is what makes "every route is the
whole night" and "every route reaches Dawn" facts about the shape rather than
properties a table has to be careful enough to have: there is no dead end to
author, and `test/night.test.ts` walks every path of every campaign
exhaustively rather than sampling. It also gives W6 the ONE road not taken it
wants to show beside the road taken.

**HOW DEEP, AND WHERE THE FORKS FALL, IS THE PLACE'S** (2026-09-20). Every
night was seven layers with forks at 1, 3 and 5, and the Street and the Park
drew as one map with the paint changed. The Street is SIX boards with two
forks and the Park EIGHT with three; the test holds a floor of five (Start, a
fork, a rejoin, a fork, Dawn), a ceiling of eight (what the map can draw), and
that no two places share a length or a silhouette. The THREAT CLIMB went with
it — `night.threat` was a step of 0.9 a LAYER and is a climb of 5.4 across the
NIGHT, spread over however many layers there are, so every night opens at the
same threat and reaches Dawn at the same one. A longer night adds boards,
never a harder morning.

**AND A FORK IS A DIAMOND** — it opens from one node and closes into one, so
the wide layers are every other layer rather than wherever a seed put them.
This began as a drawing complaint and turned out to be a modelling one. Three
forks scattered through five middle layers put two wide layers next to each
other on most seeds, and a wide layer leading to a wide layer is all-to-all:
four roads that CROSS, drawn as an X, twice over on a typical night. No amount
of curve-fitting or pruning fixes it, because the crossing is in the GRAPH — a
real choice at a forked layer whose next layer also forks requires the lines
to cross. Alternating the widths removes it at the source: twelve roads
instead of fourteen, no crossings, and every line on the map is one somebody
can walk. The cost is that the map's silhouette is the same every night, with
the variation in what stands ON it; a structure you read at a glance is worth
more than one you re-parse nightly (2026-09-15).

The five middle types were PLACED by rules rather than shuffled and repaired,
because the constraints were placement rules and a repair pass can undo the
repair before it. They are AUTHORED now, one row a layer, and the rules became
tests: a nest never in the first two boards, and at a fork the second road
named in the primary's `against` list, so the two roads are always different
KINDS of thing — pressure against pay. A fork of two hordes is not a decision.

**The second road is also the HARD one** (`CONFIG.night.hardRoad`): +2 threat
on top of its node type's bias, 1.5× on every point the board scores
(`EncounterDef.scoreMult`, spent through `Sim.award` so no scoring site can
forget it), and 40 scrap on clearing it (`Run.finish`). A fork where both
roads cost the same is a tap.

The clock is the route's spine and it is the PLACE's: depth d opens at
`camp.from + camp.span · d/6`, which is 22:00 to 08:00 down the Street and
23:00 to 05:00 across the Park. `CONFIG.night.from`/`span` stay the canonical
night that `pastDusk`, the hour bands, the overrun chart and the stats dial
are stated against, and every place's clock sits inside it — so nothing
downstream had to learn a second one. A board only drifts about 0.4 h while it
is played (`sky.rate` is an hour to 90 s), so most of the night passes BETWEEN
boards, on the map.

**A BOARD IS A THREAT NUMBER, SPENT.** `threat = 1 + 5.4·(depth ÷ the
night's last depth) + the node type's bias + the hard road's + the
difficulty's` (no jitter since 2026-09-18: a level you can learn is a level
that is the same twice; the climb is the NIGHT's rather than 0.9 a layer
since 2026-09-20, so a six-board night and an eight-board one open and end
at the same threat); `budget = 4 + 6·threat`; a body costs 1, 2 or 4
(`CONFIG.board.cost`), and a SHAPE says how the budget is arranged — when
each push walks in, through which band of the width, and what it is made of
by budget rather than by head count. Unspent points carry from one push to
the next, because a floor per type quietly loses a brute over five of them.

A shape is allowed in a threat BAND, and both ends earn their keep. The floor
is obvious: a brute opener at threat 1 is not a hard board, it is the only
board. The ceiling is the one that had to be learned — the body cap is 28
(the pools are 32 and the corpse pool is 32 with it), so a walker-heavy
arrangement SATURATES: at threat 5 it spends its whole budget and at threat 7
it is trimmed back to the same 28 bodies, and the cost curve goes backwards.
A trickle of walkers at threat 7 is not a hard board, it is a long one. With
the bands in place, cost climbs monotonically from 7 at threat 0.5 to 50 at
9.5 and only flattens past what a night ever asks for.

**A DIFFICULTY IS THREE NUMBERS ON TOP OF THAT** (`CONFIG.difficulty`,
2026-09-18): a threat offset, a multiplier on the budget, a cap on the crowd
at once (a place's own `horde.cap` scales by the same ratio against Easy's,
and neither passes the live pool), whether the board STREAMS, and a
multiplier on every arrival gap. The live pool is 96 and posing them is CPU,
so more difficulty can only mean more in TOTAL arriving closer together:
Hard streams, up to `board.maxTotal` (600). **Easy is the identity** — threat
0, budget 1, pace 1, cap `board.maxBodies` — which is what keeps everything
below true.

`CONFIG.run.calibration` is the three boards that WERE the run until
2026-09-15. They spend 10, 23 and 43 points — threat 1.0, 3.2 and 6.5 — and
`test/board.test.ts` holds the generator to within 20 % of their cost and
45 % of their body count at those threats, which is the whole claim that a
generated board is the same kind of object the game was balanced on. They are
also what `npm run shots` photographs (`?cal=`), because a picture is only
worth comparing against yesterday's if it is the same board.

**A SPECIAL ROUND IS A ROW ON A LEVEL** (`CONFIG.specials`, 2026-09-18). It
may change the picture without limit and exactly ONE number of the horde —
the place's one-rule budget, applied to a level. Three of the four things it
writes are renderer-only and arrive on the encounter: `sky` (a cast, which
`castSky` already did for the nightly sky it replaced), `lamps` (a fraction
of the hour's lamp gain, applied in `Scenery.applySky` BEFORE the cast so the
two agree about how dark it is, and inherited for free by the ground's pools,
the sprite shadows, the mist and the balls' glow, since all of them read
`sky.lamps`), and `fog` (`setMurk` in `render/fog.ts` — a module-level
override rather than an argument, because `fogNear`, `fogFar` and `hazeAt`
must agree and one reading the place's numbers while another read the board's
is the bug that shape cannot have; `stage.atmosphere` sets `fog.near` as well
as `fog.far` for it). The fourth is `horde`, which the generator spends. A
special only ever sits on a hard road or on Dawn, so it is never an ambush.

**THE LEDGER HAS ONE OWNER AT A TIME.** This is the rule that let `lives`,
`score` and `shield` move up to the run without becoming two numbers that
disagree. The run owns them between boards; the sim owns them while one is
being played. `Run.board()` and `Run.ledger()` hand a board over,
`Run.finish(sim)` takes it back — and in between, the run never reaches into
a sim that is running and the sim has no idea a night exists. `Sim.next()` is
gone with it, and so is `Phase`'s `'won'`: a board can be cleared or lost,
but reaching dawn is the RUN's outcome. `Sim.stats` became THIS BOARD's tally,
cleared every time one opens, and `Run.totals` is the night's — including
`ticks`, the time spent ON boards, which is what W11 means by how long a
night took and is not the clock that ran between them.

The shield now CARRIES across boards rather than refilling at each one, which
is what gives a Shelter node a job: it is the only thing that gives pips back
(`CONFIG.night.pay.shield`). What a node pays is a table — `none`, `perk`,
`find` or `shield` — and a perk or a find becomes `Run.owed` until a screen
answers for it. Walking on without answering banks it, which is exactly what
leaving the screen does, so the rule is stated once: a skipped draft and a
find you already own are the two places scrap comes from mid-night.

### The hazards: what stands in the lane (2026-09-16)

A generated board may carry HAZARDS — `EncounterDef.blocks/bars/gap` — drawn
by `layoutFor` from `CONFIG.board.layouts` the way its horde is drawn from
`shapes`: one weighted row per board within the threat band, seeded, with
one whole-layout jitter (per-block jitter would tear a car off its own
circles). The generator rebates a gap layout's `threat` off the body budget
before spending it.

The sim copies the rows into fixed slots at `startBoard` and owns every
consequence: the ball sweeps blocks (circles) and bars (boxes) as
arcade-owned surfaces — corpses still never change a rebound — and the gap
is a stretch of the wall sweep that reports no hit, after which the ball is
simply lost, the bottom's rule through another door. The horde takes
`blockAtHazards`, between `separate` and `blockAtPaddle`: circles push
one-way at the separation rate and the crowd streams around them on its own
drift; bars carry the paddle's slide rule PLUS a mind-change — a held
body's `tx` and `lane` move past the open end, because slide alone
stalemated against the body's own drift (measured: walkers parked on a
corner for 120 s, twice, at two strict-bound bugs). A bar touches at most
one wall.

"The paddle's slide rule" was, for two builds, a SECOND COPY of it.
`Sim.outOfBox` is that rule written once (2026-09-20): the broad reject, the
nearest-face escape for a centre swept INSIDE the box, and the push out
along the line from the nearest point for a centre outside it — which is
what rounds the corners the way the ball's own sweep does. It returns false
when the body was never touching, which is what the two `continue`s in the
copies were doing. What each caller keeps is what actually differs: where
the body slides to afterwards, and what the box charges for the contact.

The one behavioural difference is a parameter, `keepClear`, and it is the
paddle's: the paddle is player-controlled, so a body it shoves must never be
parked where it does not fit — against a wall, or inside something else — or
the board can deadlock, and it goes along the lane instead
(`offPaddleAlongLane`). A bar does not move, so nothing it pushes is being
pushed anywhere new; it clamps and resolves again next tick, which is
measured to empty a board. The extraction was held to being a no-op by
fingerprinting 90 boards — every calibration row × every hazard layout ×
three seeds, played by the reference player — and comparing phase, tick,
kills, breaches, falls and `hashSim` before and after.

The dresser draws the same rows (`dress`'s `hazard` argument;
`Dressing.hazardFrom` marks whose boxes are whose): blocks become props at
their circles, bars become jerseys laid across the lane, and a gap breaks
the barricade line, drops a toppled piece in the gutter, and marks its lips
— and any bar's open end — with knocked-over amber lamps blinking in the
dead signal's mode. W6's preview reads `hazardLine` so nothing is met
unwarned. Guardrails live in `test/hazard.test.ts`; the horde-tuning
clearability test strips hazards, because losing a gap board is its design.

### The set answers the ball (2026-09-22)

The ask was a car that makes a noise and flashes its lights when the ball
strikes it, and every place feeling more alive for the same reason. Three
things were built, and only one of them plays.

**The wreck's alarm is the sim's** (`board.hazard.alarm`,
`LaneBlockDef.alarm`, `Sim.soundAlarm`/`alarmPull`). A hazard struck is
its own event now — `hazard`, `value` its index into the blocks then the
bars — where it was a `wall`; a ball on a circle that carries an alarm (all
three of the wreck's) sets it wailing for `seconds` unless it went within
`cooldown`, and emits `alarm`. While it wails every body within `reach`
that has not COMMITTED is drawn to the car's middle — `rate` at the car,
nothing at the edge, stopping `stand` off it so `blockAtHazards` keeps it
out of the circles — and its drift target turns to the car: the Void's
pull on a point that does not move, run beside it. `alarmUntil` and
`alarmReady` are folded by `hashSim`. It is a TRADE by construction — the
bodies nearer the line walk back to the noise, the ones up the lane behind
the car walk to it faster — and it measured as one: the reference over the
three calibration boards with the wreck, seventy seeds each (210 boards),
lost 14 lives with 210 bodies through with no alarm and 16 with 229 with
it; `npm run levels` stayed in band at every tier (38 lives, 199 through,
against 35 and 180, inside the ±8 of noise). The first cut wailed 4 s on a
9 s cooldown and the reference set it off 4.6 times a board — a quarter of
every board whooping — so it is 3.5 s on 12 now. The preview says so (*Its
alarm still works.*), because a hazard the player can use is one they are
told of.

**Everything else is presentation** (`render/set/react.ts`, `PropReact` on
the props). The dresser records THE PIECES THAT ANSWER (`Dressing.pieces`:
every prop with a `react`, every piece of the lane's line by side and
span, every board hazard by index — kind, box range, where, yaw, glow), and
the scenery keeps which instance each dressed box became (`slotOf`: the
props mesh, the lens mesh, or a cylinder that never moves). `react.ts`
consumes the sim's events per step — a `hazard` answers its piece (a bar
is several jerseys: the nearest), a side `wall` answers the line's piece at
that point and every `wall`-triggered piece within its reach, an `alarm`
blinks the wreck for its length, a `blast` startles the crows — and
each frame checks the `near` pieces against the balls' light (a torchère's
flare). An answer is up to seven things a row may carry: a SPRING (the
piece's boxes turned about its foot, away from the blow, and hopped,
ringing at `hz` and dying at `decay`, stronger for a faster ball; lenses
move with it; a piece on the wind is left to the wind), a THROW (the new
`vfx.debris` rows — glass, cloth, paper, leaves, sparks, chips, grit — off
the set's own sprite pool), a LIGHT (a glow's level multiplied: a lamp
STUTTERS, a torchère FLARES and lights the floor a moment, the warning lamps
near a struck barrier RACE), a BLINK (the `INDICATOR` lenses every car and
van carries, lit amber, with amber pools on the road under the corners and
the headlights' white ahead while the alarm wails), a RUSTLE (a crown's
sway attribute kicked), a PULSE (a ring of light on the temple's marble
where the rail was struck, growing as it fades), and a FLUSH (rats out of a
dumpster, crows out of a tree). The spring, the throw, the blink and the
pulse answer every blow; the light, the rustle, the flush and the voice
rest between answers (`rest`). Nothing answers while nothing is struck, and
a spring re-uploads the props mesh only while it rings — which the pieces
on the wind already do every frame.

**What the ball struck is also what it SOUNDS of** (`PROP_VOICES`,
`Surfaces`, 2026-09-22). Every wall contact was `wallHit` — concrete — on a
street whose line is concrete, burlap, plywood and two dead cars, beside
a park of iron railings and a temple of marble, and a wreck, a dumpster
and a pile of luggage mid-lane all knocked like a kerb. The planner now
asks the set (`Surfaces.wall(x, y)`, `Surfaces.hazard(i)`, answered by
`react.ts` off the dressing, handed in by `main.ts`) and plays the prop's
row under the ball's own note: `hitCar` (a sheet-steel bong, the chassis,
the trim) and `hitCarGlass` past 0.72 of the cap, `hitDumpster`,
`hitCases`, `hitBins`, `hitSandbags`, `hitPlywood`, `hitIron`, `hitStone`,
`hitMarble` (two new materials, `iron` and `marble`), and concrete for a
prop with no row. The levels are the old wall's, measured on the sheet
(peaks −11.8 to −14.7 dB against `wallHit`'s −12.3; the cases and the bins
first read eleven and fifteen under it). What the SET says that the sim
does not sound goes through `Audio.say` → `Planner.say`, placed and
coalesced like any row: a lamp's `spark`, a torchère's `flare`, a crow's
`caw` (the throat on a small bird: the formants ×1.9, high, creaking).
And the effects stopped throwing grey concrete chips off every wall —
the set throws what each thing is made of.

**The street's life answers too** (`set/life.ts`). CROWS perch on the
barricade's top in the far half (`SceneDef.life.crows`: five on the
street, four in the park, none in the temple), four boxes each — body,
head, two wings folded along the sides — and go when a ball's light comes
within `fear` or a wall is struck within `startle`: off over their flank,
accelerating, climbing, gone, and back in to a free perch half a minute
later, gliding to land. A shaken tree puts out crows that fly ACROSS the
lane, since its lawn is barely in a phone's frame. A dumpster or a bin
struck puts out rats that dash for the nearer gutter (their own three
slots). A grate a ball rolls past gouts steam (`steam.stir`). Proved by
looking — frame sequences cropped round each reaction, since a still
cannot see a tenth of a second — and by `scripts/smoke.mjs` playing
boards with it all on without an error.

### A place's one rule is a hazard row (2026-09-18)

A scene changes the set, never the game — so the one thing a place may
change about play is a row of the vocabulary above, merged onto every board
played there. `SceneDef.lane` names a gap (and, with it, a trip) and the
line W6 says it with; `laneOf(scene)` in `meta/board.ts` hands the rows to
the generator, which puts them on every board at that place and never
draws a gap LAYOUT there (one open wall is a rule, two is a sieve). The
sim reads the encounter as ever and never learns the place's name; the dev
switch `?place=park` pins a calibration board there through the same
function.

The park's row is a gap that is OPEN from the first tick (`WallGapDef.open`,
`Sim.gapFree` — no planks, nothing to knock down, the view draws none) at
the steps beside the shield, and a TRIP up the same side: the stretch where
the wall is still a wall to the ball and open to a BODY. Two things happen
at an open edge and both are the sim's:

- **A ball down the steps costs the rally, not a life.** `loseBall` reads
  whether the ball left through an open-from-the-start gap and, if so,
  counts it in `stats.overEdge`, serves a fresh ball after the respawn as
  ever, and spends no life; the `ballLost` event carries `value` 1 so the
  ring at the hole is the hazard's amber and not the breach's red. Measured
  first: a three-unit hole mid-lane cost the reference player 1.4–2 balls a
  board against none on the street, and the short stair by the shield still
  one — every one a ricochet coming down, not one a serve, over thirty
  boards. A cordon that FAILED (`gapHp` knocked to 0) still costs a life
  through its hole: the old door, the old price.
- **A body goes over.** `clampX` does not hold a body at an edge that is
  open to it (`bodyOpen`: the gap, or the trip); its centre crossing the
  edge is a fall. And at the edge a stagger is a fall: `damage` sends a body
  within `hazard.tripReach` of the open edge over when the hit shoves it
  that way — the shove alone moved a walker half a unit and took a body
  every ten boards. `fall` puts it out of the fight for `fallScore` of its
  row, counts it with the kills (it was put down) and in `stats.falls`,
  rolls no drop, and lays a corpse marked `fell` past the wall, which the
  puppets drop the terrace's depth. The reference player knows an open
  wall (`overTheEdge` in `autopilot.ts`): a catch aimed at a body whose
  line leaves through it is a ball thrown away, so that body is out of
  reach whatever the angle says.

### A board may stream (2026-09-18)

The live pool is a cap on the CROWD, never on the board. `scheduleHorde`
writes every body the waves bring as an entry (type, when it walks on,
where across its band), sorts the entries by the tick they walk on, arms
the first pool's worth into slots and queues the rest; `spawnDue` re-arms a
slot whose body has died, breached or fallen with the next in line, at its
own scheduled tick or `rearmTicks` from now if that has passed — the wait
is what lets the corpse the slot left be drawn once before the block is a
new body (the puppets carry the live pose across on the corpse's first
frame). A body's own stream is seeded by its index in WAVE order (`arm`),
so a board that fits the pool is the board it always was, byte for byte;
`hashSim` folds the queue's head and the total, `remaining()` counts what
is queued, and the HUD's hairline is over `Sim.total`. A shape opts in with
`stream` (the generator's cap becomes `board.maxTotal`), may spend a
multiple of the threat's `budget`, may be kept to `places`, and carries a
`weight` beside its band-mates. The tide is the first: park only, threat
4.5 up, one and a half times the budget on top of the place's own, weighted
2 — a hundred and more with the brutes last, up to `board.maxTotal`. A
hundred bodies is minutes, not seconds: a ball puts down about one a
contact, and no shape changes that.

### The night has a sky (2026-09-18)

`CONFIG.sky.variants` is a table of CASTS over the hour's light: per-channel
multipliers on the key, fill, murk, haze, shadow, mist and body tint, and a
factor on the key's strength. `nightFor` draws one for the whole night from
its own stream (`STREAM.sky`, so a row added to the table moves no route),
every node carries it, `boardFor` writes it onto the board when it is not
`clear`, and `scenery.ts` applies it after `skyAt` and before anything reads
the state (`castSky`), by how far on the LAMPS are — so a cast belongs to
the dark hours and the morning is untouched. `clear` carries the weight;
`frost` is a hard cold moon; `blood` is wine and never red, because red is
the breach line's and the walkers' eyes'. The ball test measures every cast
like any hour. `?sky=` pins one (`Scenery.cast`).

### A place keeps its hours (2026-09-18)

`SceneDef.bands` says which of the night's three bands a place opens at; the
park's are Night and The small hours. `placeBand` draws the route as it
always has and then FIXES IT UP: a depth the place cannot open at goes to
what was walked before it (the street, if nothing was), and a stretch that
shrank to one board is grown back a board, because a place passed through
in one board is not a stretch. The draw itself is untouched, so every seed
that never crossed into a banded place is the night it was. `bandsOf` lives
with the night in `meta/night.ts`; the profile re-exports it for the
screens.

### A siege: a board that never ends (2026-09-22)

The Illuminati's campaign is `{ kind: 'siege' }`, `siegeNode(place, tier)`
is the one node `nightFor` makes of it (and the instrument and the tests
build on), and the sim learned one thing for it: an `EncounterDef` may carry `feed(k)`, a pure function of
(seed, wave) answering the k-th wave. **THE QUEUE IS A RING** over
`board.maxTotal` slots (`qHead`, `order`, `qWave`, `qSort`): `scheduleHorde`
became `append(waves, wave)`, which lays a wave's bodies in from
`max(tick, lastEnter)` — waves CHAIN end to end in time, never stack — sorted
by entry tick and written at `order[(start + i) % CAP]`; `spawnDue` reads
the head of the ring and, when pending plus queued falls under
`siege.feedAt`, calls `feedNext`, which appends `feed(wave + 1)`. A fed
board never resolves (`resolveOutcome` returns early on `feed`); it ends
when the ledger's lives do. A body carries its `wave`, and the first body of
a later wave to walk on fires `onWave(k)`: the score multiplier becomes
`baseMult × (1 + perWave × k)`, every `rest.every` waves the pips are relit,
and `wave` / `rest` are events like any other (`EVENTS` says what they
play; the HUD's rail cards them). `endless` and `scheduledTo` are getters
the HUD and the harness read; `hashSim` folds `wave`, `waveOn`,
`scheduledTo` and every body's `wave`, so a replay of a fed board is still
a replay. The generator side is `siegeWave` in `meta/board.ts` — the
threat climb, the shape by threat, the budget with the surge, the cap, and
a PACE SOLVED FROM A RATE in bodies a second (`docs/levels.md` has the law
and the three walls the rate replaced). The instrument is `npm run levels
-- --siege`.

**A SIEGE IS A SITTING.** `Run` carries `day` and `wave` and answers
`siege` off the place; its seed is the DAY's (`newNight`, `daySeed`), so
the board is today's for everyone; `restore` refuses a siege place, so
nothing ever writes one to `zb.run`; `suspend` on a siege is `giveUp`, and
`giveUp` hands the sim to `Run.leave(sim)`, which FOLDS the open board —
`Run.fold`, the tally `finish` takes before deciding an outcome — because
one board is the whole run (ended by hand it banked zero for a day; the
note path below was right all along). What survives the
app closing mid-wave is a NOTE (`meta/siege.ts`, `zb.siege`,
`SIEGE_NOTE_VERSION`): the totals, the score, the wave and the day, written
by `persist` on every wave and cleared on the ending, and read at boot into
`runOfNote` — a run that ended where it stood, folded through
`recordNight` like any other, so a closed tab banks its score. The record
is `Profile.siege` for the day and `bests` for ever.

**THE KIT IS THE RUN'S** (`meta/kit.ts`): `dailyKit(dayIndex())` is drawn
from a stream salted off the day's seed, hidden rows and the Relief kept
out of the pool, and `newNight` hands its three rows to the run in place of
the profile's — the run's rows have always been the sim's source, so
nothing downstream learned a thing. `equippedRows` in `between-shell.ts`
is the one place a shelf asks, and it answers the profile's rows while a
siege waits.

## The draft, and how a perk reaches the board (plan §8 P5)

A perk changes how a board plays, and the sim may not know one exists. The
join is a bag of six floats.

```text
CONFIG.perks   a row: a name, a line, a tier, a slot, and what it writes into RunMods
Run.mods()     the perks held, added up — one COMBINE RULE PER FIELD
Ledger.mods    handed to Sim.startBoard with the lives and the score
Sim            paddle.w, maxShield, mods.blast, mods.pierceArmed, dropChance, ball.knock
```

The rules are per field rather than per perk, and that is the whole reason
this stays a table: widths, rates and shoves MULTIPLY, pips and windows take
the BEST, charges ADD. Six lines in `Run.mods()`, and P9 can pour twenty more
rows in without touching code — the way to those rows is small/large/paired
versions of the floats that exist, and a new float only when a new dial is
worth drawing (the VISIBLE-FOOTPRINT RULE in `CONFIG.perks`: every row must
land on something the player watches). A perk whose effect is not a number —
one more life, a handful of scrap — is paid ONCE on taking it
(`PerkDef.once`) rather than pretending to be a per-board value; `mods` and
`once` are separate keys so a row can be both.

A row also names a TIER and a SLOT, and both stop at the meta: the tier is
the draft's odds (`Run.draft` weights the walk by `night.tierWeight`,
6:3:1, still seeded and stable per (run, node)) and the label the screens
hang on the card; the slot is the footprint glyph every surface leads with.
Rarity lives on perks only — a shield or a ball is a sidegrade by law, and
a rarity frame on one would promise power the table does not hold.

The sim's side is six fields it reads like any other tuning: it cannot tell a
wider paddle from a lucky roll of the dice, and `test/perks.test.ts` asserts
exactly that — a bare Sim and a perked one differ only in those numbers.

### A window opens on the first body, not when the board does

`Sim.grantPierce` hands out a pierce window ARMED: the clock starts at the
first body the ball touches (`openPierce`), and the contact that opens it is
the first one it pays for, so `moveBall` re-asks `piercing()` after the
contact rather than reusing the value it read at the top of the pass.

Because the horde walks in from beyond the ceiling, a window that started when
the board did was spent on an empty street. Measured over the three
calibration boards at four seeds, with the ball served at 0.01 s, first
contact lands 8.4 to 14.8 seconds after the board opens — so Lance's six
seconds had ALWAYS expired before a hit was possible, on all twelve. The perk
was worth nothing, not merely short, and the same was true of a pierce drop
CARRIED between boards, because a carry falls over the paddle at the opening
too. With the window armed, it now opens on the first hit to the tick and
lands 2–6 pierced hits a board.

Blast never had this bug, and that is the shape the fix borrows: a charge
waits by nature. This is the one timed modifier learning the same manners.
Nothing changes mid-fight, where the next contact is the very next thing that
happens — and a window granted while one is RUNNING still extends it, which
is what stacking two pierce drops always did.

**A carried drop FALLS, it is not applied.** W8's second half lets you take a
drop into the next board. Applying a multi-ball at serve would launch the
attached ball before the player had touched the screen, so `Ledger.carry`
spawns it over the paddle at the opening instead: it is caught by doing
nothing, which is what carrying it earned. `Run.finish` clears it, because the
board it was carried into is the board it was for.

## The paddle: a table, and the HUD's in-rally half (2026-09-15)

`CONFIG.paddles` is a row per paddle, the shape `balls` and `zombies` already
have. `Sim.startBoard` copies the row's numbers onto `Sim.paddle` — width
(times the perks' multiplier), height, the offset rule's reach and gain, how
fast a held body slides off, what leaning on it costs, whether a catch holds
— and nothing in the sim reads the row by name again. `Run.paddleKind` sits
beside `ballKind`, `Ledger.paddle` hands it over, `Profile.paddle` remembers
the choice between nights and `paddleFor` falls it back to the Cordon if the
save names a row that is not earned. The Cordon IS the paddle the game
shipped with, number for number, so a night on it replays as it always did.

**Every row is a sidegrade.** The night is seeded and scrap never buys power,
so a row changes the skill being tested, never strength — which is the perks'
job, and they multiply whatever row is held. Two bounds hold across the
table (`test/paddles.test.ts`): `slide` is above zero on every row, and no
row times the widest perk stack can seal the lane.

Two rows do something the Cordon does not, and both are one field:

- **`contact`** (The Barrier): damage per second to a body leaning on the
  bar, accumulated per body (`Zombie.contact`) and SPENT a whole point at a
  time through `damage()` inside `blockAtPaddle` — so it staggers, shoves the
  body back up the lane, scores and emits a `hit` like a ball would, and never
  per tick, which would flinch and score a body a hundred and twenty times a
  second.
- **`sticky`** (The Net): `paddleBounce` computes the rebound it would have
  given and then HOLDS the ball instead — `Ball.hold` is the offset it sat
  down at (clamped just inside the ends) and `Ball.holdSpeed` the speed it
  arrived with plus the gain. `stickToPaddle` reads `hold`, so a served ball
  and a held one are the same code; `launch` serves a held ball by the offset
  rule at that speed. The trade is time — the horde walks and a pierce window
  burns while you hold — and never pace: re-serving at launch speed would
  have made every catch a slower ball for ever, which is strength. Tap
  already launched an attached ball, so the row cost no input.

- **`active`** (The Ram): charges a tap spends while a ball is in flight —
  `Sim.step` gives the tap to `launch` first and to `pulse` only when nothing
  was waiting on the bar, so the one gesture never does both. ONE VERB: every
  live body within `radius` of the nearest point of the bar's top edge is
  shoved back up the lane through the same decaying, `knockMax`-bounded
  channel a hit's knockback uses, and staggered; no damage, no score — it buys
  time. `Sim.active` holds the charges and the clock they return on
  (`updateModifiers`), and the rig draws them as the shield's SIDE FRAMES so they
  never collide with the blast canisters on the bearer's back. A verb is the one thing
  here that is a code path rather than a number, which is why there is one.

**How a row is earned** is one of three fields, and `unlockedPaddles` is
DERIVED off the profile the way a contract's progress is: `unlock` names a
counter the profile already keeps (`ContractStat`, so a row can never ask
for something new to be measured), `cost` is a scrap price `spend` takes,
and `find` marks a row the road hands over — `Run.find(owned)` picks one the
player does not own, stable for (run, node) like the draft, and W8 keeps it
through `keepFind`. A row with none of them is open from the start.

**The rig** (`render/paddle.ts`, `render/bearer.ts`, 2026-09-15) draws
every row as a SHIELD-BEARER: a survivor on the horde's bone table
(`compileSkeleton` at 1.72 / 1.05), braced behind a riot shield whose front
face sits on the front edge of the sim's box and whose top leans back toward
the bearer by `shield.tilt`. One InstancedMesh under `makeCelMaterial` holds
the 27 bones, the helmet and pack (`GEAR`), and the shield's panel and dark
frame — so all of it takes the lamp float, the rim and the haze like a prop,
and casts the key's shadow; a second, unlit mesh holds what glows. The
bearer's palette is lit by the hour the way the horde's is (`relight`); the
panel is the row's `body`, the helmet takes it too.

The pose is built the way a puppet's is — base generators that clear, then
overlays that add, eased at 18/s, then FK — with two things a puppet does not
have. The ARMS are SOLVED, not posed: on the way past the chest in the FK
loop, `solveArm` puts each wrist on its handle in the chest's own frame
(closed-form two-bone IK with a pole so the elbows go out and down, the dead
kit's `rig/ik.ts` argument: on a hold the elbow is most of what the pose
says). And the feet are wherever the paddle is: velocity comes off the drawn
position, a side-step (`sideStep`, the lead foot out and the trail foot in,
never crossing) rides distance up to `bearer.cadenceMax`, and above that a
sprung lean (`leanOmega`/`leanZeta`, under-damped so a stop rocks back) and a
skid say the rest. Events become envelopes: a catch is an absorb that rings
down (`ring`) scaled by the ball's pace with the hit end of the shield kicking
back further, a pulse is a bash, a breach a glance over the shoulder it went
past with the rim flashing, a loss a slump; the head watches the nearest ball
in flight, a held one on the shield, or the nearest body. `sim.phase` picks
the stance: braced while ready/playing, standing with the shield grounded on
`cleared` (visible in the 900 ms before the result screen), sunk on `over`.

The readouts: the rim's segments are laid out every frame in TWO SPANS either
side of `rim.headGap` (odd pips left, even right, from the outside in) because
the helmet covers the middle of the rim from this camera and a pip behind it
cannot be counted; a bridge across the gap keeps the strip one strip. The
blast canisters ride the chest bone; the caps are the shield's side frames.
It hides with the chrome (`View.chrome`).

### The survivors: the row the rig wears (2026-09-18)

WHO the bearer is became a row with the Keeper and the Relief
(`CONFIG.survivors`, `SurvivorDef`), and the rig became a thing that is
DRESSED rather than built: `createPaddleRig` allocates its two meshes once at
the widest row's capacity (`N_GEAR` is the longest gear list) and `wear(def)`
recompiles the skeleton at the row's `build` with its `morph` — per-bone
size, offset, pivot, hidden, or a colour of its own, in metres at scale 1,
resolved by `compileSkeleton` — hangs the row's `gear` on named bones, sets
the palette and the per-bone colours (both relit by the hour: a morph's
colour is never a raw paint), and swaps the motion table. Every envelope in
`update` reads that table (`SurvivorMotion`): the base poses take the row's
`stance` and `breathe`; the catch's ring is the row's `ring` at its
`absorb`; a breach is a `glance` or a `snap` (the machine's head is round in
forty milliseconds and holds); a loss slumps or does nothing but blink the
visor; the idle break is a re-`grip` or a stepped `scan` of the street; the
head tracks at the row's `look` rate; the side-step is the row's `stride`
(a servo's is short and quick). The camera sees the bearer from behind and
above, so a row's identity is on its crown, shoulders, arms, legs and hips
— never its back, which is the pack's (2026-09-24): the Keeper's cap is
worn backward, her ponytail hangs down the nape and her number is on her
shorts; the Relief — a humanoid mech in a wide crouch, rams on the
backs of its thighs, calf plates, knee and elbow actuators, a crest in the
shield's colour — carries its visor as two bars, one across the head's face
and one across its BACK, and it is the one lit thing on a body: lit while
the unit drives, dim while the hand does, dark on an overrun
(`PaddleRig.drive`).

THE DIVE is the one event with a choreography of its own
(`render.paddle.bearer.dive`). From the sim's `dive` event the rig takes
the side and where the glove met the ball, and runs four weights off one
clock: the stretch (`easeOut` over `stretch`, explosive — the sim has
already rebounded the ball, so the arm has to be there), the body to the
ground (`land`), the lie (`hold`), the get-up (`up`). The root is thrown
toward the ball by `shift`, lowered to a lying height, rolled onto its side
and twisted a little chest-down; `divePose` drives the far leg straight and
back with the near one tucked, turns the shoulders and bends the trunk to
the ball, and on the ground tips the head along the body toward it; the
near arm leaves its handle for the catch point at the shield's front plane,
then for the ground under the shoulder to push up on, then home; the shield
sags one-handed (a little roll and yaw, a dip). The absorb envelope is
suppressed for the save — the dive has a body of its own. `View.demo('dive',
side)` poses one without the sim, which is how `npm run shots` photographs
its three beats. The Keeper's set position bounces on the toes
(`bouncePose`, `motion.bounce`, at `dive.bounceHz`) while still.

In the sim the dive is three numbers copied at `startBoard`
(`Sim.survivor`) and one tick (`diveUntil`): at the end of `moveBall`, a
ball whose centre crossed the top plane this tick (read off `py`, the tick's
opening position, so a ball put back on the plane cannot dive twice) past an
end of the box by no more than `reach`, with `paddle.vx` toward it at
`speed` or more, is put on the plane and through `paddleBounce` (which
clamps `u` to ±1, so a save leaves at the full angle; a sticky row holds
it), and the bearer is down: `updatePaddle` freezes the box and
`blockAtPaddle` returns early, so the line is open for `down`. `hashSim`
folds `diveUntil`; the board log's ledger carries the survivor row so a
rebuilt board dives like the one that was left.

THE RELIEF never reaches the sim. `reliefHolds(profile, run)`
(`meta/profile.ts`) says whether the unit holds the board a run stands on:
the row is the Relief and the node's LEVEL has been cleared by hand at this
difficulty — `Profile.held`, a bitmask of node ids per place per tier, OR'd
with `Run.held`, the same bitmask for this night, so a level cleared earlier
tonight counts tonight. The unit was an hour BAND until 2026-09-18, which was
right while a place's boards were never the same twice; with a campaign the
level itself repeats, so "you have held this one before" can mean exactly
that — and the same level on Hard is honestly a board you have not held. `main.ts` decides it where a board opens (`watch()`, at
`openSim` and `restoreNight`) onto `Run.watch`, never mid-board; `stepOnce`
hands the autopilot the input while `unitDrives()` — the watch is the
unit's and no hand is on the shield. `Input.driving` is per input kind: a
finger down or a key held, or either within `input.reliefGrace` of lifting;
and a MOUSE that has clicked in steers by hovering, so its hand is on while
it is over the board and has moved within the grace — park it or take it
off the board and the unit has the shield back (the first rule counted only
pointer-down, and a clicked-in mouse never lifted). The controls are still
polled while the unit drives, so a tap made then is spent then; the unit
holds its serve for `input.reliefServe` on a fresh board so the card is
read first. `onHidden` tells a blur from a hidden tab, and a blur does not
pause a board the unit holds — it plays on while you look away, which is
what it is for. Who has the shield is said three ways: the visor, the line
under the hour (`Hud.watch`), and a card on the handover, at most one per
1.5 s. `Run.finish`
STRIKES a board the unit held: no points, no row records, no totals, not a
board survived, no draft or find owed — lives and pips come back as the sim
left them, a shelter's pips still land — and only a board the thumb held
sets its bit in `Run.held`; `recordNight` folds that bitmask into the
profile under the place and difficulty walked. `?survivor=<row>` opens on a
row unearned and `?held` counts every board as held (both `shaped`, so never
written down), which is how the harnesses watch it drive; the
map's preview says who will hold a road (`NightActions.holds`), and the
board's toast says who has the watch.

**The ball test is measured.** `__zb.sample` reads the brightest pixel inside
a sim-space box off the drawing buffer; `npm run shots` photographs every row
at 22:00 and at noon and fails one whose paddle beats its ball. The margin's
fade is time passing and is proved in `scripts/smoke.mjs`, not the stills.

## The stretch of a night that is not a board

`main.ts` owns the policy and the shell owns the stack. A cleared board leads
to what the node OWED — a draft, a find — and only then to the map, so a draft
is answered while the board that earned it is still under the screen. The map
is the only place a road is chosen; nothing else picks one, which is why
`Run.go()`'s no-argument default exists for the autopilot and the dev keys and
for nothing on screen.

Two screens deliberately have no primary button, and the smoke test has to
know it: the map's action is a ROAD, and W7 has no Filled button because a
draft has no default choice. The map's back slot is *Tonight* and KEEPS the
night (below, "A night can be left"); it used to be *Leave* and end it.

Not built, and each for a reason: W4's ball sheet (one ball row — a picker
with one thing in it is a screen that lies; the PADDLE's sheet is built in
W4's shape, off the loadout's paddle slot) and W9's three switches (audio is
the first and there is none). W8's permanent item is built: a find hands over
a paddle row marked `find`, and pays scrap once there is none left to find.

## The URL switches, and which of them shape a run (2026-09-20)

`app/params.ts` reads every switch the game takes off the URL, and each one
says whether it SHAPES the run AS IT IS READ. A shaped run is not written
down, not read back, and BANKS NOTHING — no scrap, no stats, nothing
unlocked — so no dev URL can overwrite the player's waiting night, no
autopilot can play it, and none of them can open a place off one cleared
board.

`shaped()` is the answer to "did any of them fire", not a restatement of the
list. It used to be a hand-written fifteen-term `||` sitting a hundred lines
below the parsing, in a module no test could import because it boots a
renderer at import time. That is the shape the 2026-09-18 hole had: `?node=6`
on the live site plus one cleared board was a dawn, and a dawn opens the next
difficulty, the next place, three contracts and every `deepest` feat. A
switch that is never read cannot be forgotten now, because there is nowhere
else to say it, and `readParams` takes a query string rather than reading
`location`, so `test/params.test.ts` can walk the whole published list.

The switches that shape the PICTURE and not the run are named as such and do
not shape: `?hour=` is the RENDERER's clock and a node's own hour, which
`deepest` is counted off, is untouched by it; `?pitch=`, `?far=` and
`?quality=` are the camera and the tier; `?layout=` has no pinned board to
lay hazards on without `?cal=`, which shapes already.

**And `window.__zb` is the dev server's alone.** Every harness — shots,
smoke, kit, studio, lift — drives `npx vite`, so the handle never needed to
exist in a deploy build, and `import.meta.env.DEV` folds the guard to `if
(false)` so it falls out of the bundle the way `app/unlock.ts` does. It was
shipping, and one method of it was the same hole through a second door:
`__zb.play(place, tier)` opens any campaign at any difficulty and went
nowhere near the registry, so a console call on the live site started an
unearned Park-Hard night that `bankNight` then banked.

## A night can be left, and come back to (2026-09-17)

The design's Leave/Abandon pair and W2's Continue row both waited on one
thing: a run that survives leaving it. This is that run, and the rule it
runs on is that **a night is two things to save, and one of them was
already a replay.**

```text
meta/run.ts      Run.save() → SavedRun · Run.restore(unknown) → { run, board } | null
sim/replay.ts    BoardLog · logOf(sim, opened, frames) · rebuild(seed, board, log) → Sim | null
app/save.ts      zb.run — loadRun / saveRun / clearRun, beside the profile's key
app/params.ts    kept() — is this run written down at all, or is it shaped?
main.ts          the policy: suspended · persist · restoreNight · suspend · resume · giveUp
```

**Two exits, never one.** *Leave for now* keeps the night: the board stops
where it is (the loop already refuses to tick a board under a screen), the
run is written down, and Tonight's deck becomes that night's one card over
*Continue*, saying where it stands. *Give up the night* is the old Leave — scrap kept, score
and perks gone, the attempt spent — moved behind the game's one confirm
sheet (`giveUpSheet`), because on a phone a Destructive button a row under
Resume is a slip away and the thing it spends is the day's only attempt.
The map's back slot says *Tonight* and keeps the night too; ending one from
the map state is Tonight's business. Practice keeps its two buttons: it pays
nothing and has nothing to come back to.

**Between boards the save is the ledger.** `Run.save()` is every decision a
night has made — the node, the road walked and its stars, lives, shield,
score, scrap, perks, the carried drop, the two rows, the totals, what is
owed, whether the board is over — and nothing the night could re-derive: the
route comes back from the seed and the places it was drawn through, the
board from `boardFor`, the draft and the find from the seeds that already
make them stable for (run, node). It is written whenever the ledger changes
hands (a board opened, a board finished, a draft answered, a road taken, a
row equipped) and whenever the player might not come back (pausing, leaving
for now, the tab going hidden, `pagehide`). A finished night, or one not yet
begun — Play makes a run and opens its board under Tonight; "Into the night"
is when it BEGINS — is erased rather than kept.

**Mid-board the save is the ledger the board opened with, plus its input
log.** The sim is deterministic from (seed, input log) and `startBoard`
reseeds every stream per (run seed, encounter seed), so a board in progress
needs no snapshot: `BoardLog` is the tick it opened at (the sim's clock runs
on across a night, and a night's board time is measured off it), the
`Ledger` it opened with, the recorder's sparse frames since, and `hashSim`
of where it stands. `rebuild` opens a fresh Sim at that tick on that ledger,
plays the log into it, and hands the result back only if the hash agrees —
otherwise `null`, and the board restarts as it opened. That refusal is the
whole answer to "what if a deploy changed the sim under a saved night": an
honest restart, never a silently wrong board. Nothing in the sim became
serialisable, and nothing in it has to stay so. The recorder became
per-board for this (`Recorder` takes a log to continue), and it has to be
the board's OWN opening ledger that is saved rather than `run.ledger()`
now, because a shield swapped on a shelf mid-night is the next board's and
the board under way must come back on the row it was playing. A rebuilt
board's corpses arrive settled — the puppets clock a fall off the corpse's
own tick — and its detached parts do not arrive at all, which is the one
visible seam and the right one.

**A run is KEPT — AND BANKS — only when a dev switch has not SHAPED it**
(2026-09-18). The banking half is the important one: `bankNight` returns
early on a shaped run, so no dev URL can write progress into the player's
save. These params are read unconditionally and DO ship, so without that
guard `?node=6` on the live site plus one cleared board was a dawn, and a
dawn opens the next difficulty, the next place, three contracts and every
`deepest` feat. It used to be
kept only when it was the daily (`Run.day > 0`); with the daily gone, every
real night is worth coming back to, so `kept()` is `!shaped()` plus `?keep`
for the harness. `shaped()` is any of `?seed=`, `?cal=`, `?node=`, an
unearned row, `?place=`, `?tier=`, `?special=`, `?sky=`, `?shape=`,
`?unlock`, or the harness's `?play`, `?auto` and `?hold`. So a dev URL can
never overwrite the player's waiting night, no autopilot can play it, and
`restoreNight` never reads one back into a shaped boot. `persist` writes
once per state: the tab going hidden fires blur, visibilitychange and
pagehide in a row, and each lands there. **The saved run is version 3**: v2
carried its PLACE and TIER where v1 carried a day and a list of places, and
v3 is the day the campaigns were RESHAPED (2026-09-20). A v1 night has no
campaign to come back into; a v2 one has something worse — `node` and `path`
are node IDS, the Street went from seven layers to six and the Park to
eight, so an old path still walks a legal route through the new graph and
restores onto entirely different levels at a different depth. Every check
below passes on it. A version is the only thing that catches a number whose
MEANING moved rather than its name, which is what the field is for. Either
way it is dropped rather than migrated — the loss is one unfinished night.

**Read like the profile, refused unlike it.** `Run.restore` takes `unknown`
and checks every field, but where the profile salvages field by field, a run
is refused whole when a field it cannot do without is wrong — lives that are
not a count, a node the route does not have, a path that is not a walk from
Start road by road to where the run stands, stars off their path, an owed
pay on a board still open. A night with an unknown number of lives is not a
night, and the loss is bounded in a way a profile's never is: one
unfinished night, its attempt still open. What is forgiven is what a build
can change under a save: a perk or place this build lacks is dropped, a row
falls back to the one the game shipped with, and a board log that will not
read costs the log, so the board restarts. `RUN_SAVE_VERSION` is dropped, not
migrated — a saved night lives a day or two. `test/run.test.ts` throws the
mangled saves at it; `test/replay.test.ts` proves the rebuild hash for hash
on a board deep into a night whose clock did not start at zero.

**One run at a time.** The app holds one board and one run, and a waiting
night holds both, so Play is not offered while one waits (the hero is
Continue) and practice is shown disabled with the reason — stashing a night
to practise beside it was the alternative, and two runs in flight is the
kind of state that leaks. *Continue* lands on the pause sheet over a board
still in play, never mid-rally; uncovers a board that ENDED before it was
left — the 900 ms before its card, or a log that ran to its ending — so the
ending lands the way it always does (settling it at boot would have banked
a finished night with its dawn never seen, which review caught); and leads
on to the stretch between boards (draft, find, map) for a settled one. The title's one action reads *Back to the night* and goes
to Tonight.

**The loadout on the road.** The map carries a *Loadout* row and the
loadout screen has a `road` mode (backs to The Night, the perk slot names
what is held, *Done*); the collection's shelves already
write onto `run.paddleKind`/`ballKind`, which with a waiting night is the
night itself. The sim copies a row at `startBoard` and never reads it again,
so a swap is the next board's by construction, and every row being a
sidegrade is what makes a mid-night swap a choice of skill against a road
rather than a change of strength.

**What is real-time is the smoke test's to prove**, as ever: a board that
does not tick under the tabs, a reload that brings the board back tick for
tick with the same score and the same bodies standing, Continue landing on
the pause sheet, a night left on the map coming back to the map, and the
confirm ending a night with nothing left on the disk. `scripts/smoke.mjs`
boots with `?seed=7&keep` for exactly this.

## The clear ceremony (2026-09-17)

Winning has a choreography, and every piece of it is presentation — the sim,
the run and the shell never learn it is happening. `CONFIG.render.ceremony`
holds the street's numbers; `CONFIG.score.verdicts` the words.

**The 900 ms first.** On a CLEARED board (never a loss — defeat is quiet),
`main.ts` runs presentation time at `ceremony.slow` through the punch-in, so
the last kill's fall and its thrown parts tumble through the dolly in slow
time. This leaned on a fix: a corpse's fall rode the sim's tick, which STOPS
the moment a board resolves, so the board's final corpse — exactly the one
with its whole fall left to play — froze standing through the ending. The
fall now runs on whichever clock is further along (`Downed.wall`): tick time
while the sim runs and when a harness fast-forwards, drawn time when it has
stopped. In the same window the breach line's red DIES (`ceremony.redOut`,
`Stage.update`'s third argument — the threat is over and the line going out
is the street saying so; at the bottom of the fade the line is hidden
outright, because a black bar is not "no line"), and the ball FLIES HOME to
the bearer's hand (`ceremony.recall`): the serve blend run in reverse, the
paddle rig raising the free hand (`recall` beside `held`), the ball rig
gliding the drawn ball onto it with the trail following. The recall must
finish inside the window — the chrome hides under the screen. The ball's
stretch is gated by the hand blend for this: the sim froze it at speed, and
a ball arriving in a palm pre-stretched read wrong (the gate also fixed a
serve LEAVING the hand pre-stretched). The hazard-sight harness had to learn
one thing: emptying the horde resolves the board and sends the parked ball
home, so `SIGHT` leaves the sim owed one pending body it never spawns.

**Then the tally is PLAYED, not printed** (`ceremony()` in
`ui/screens/run.ts`). The cleared card lands in cues: the name stamps in,
the rally subtotal is on the card at once, the bonus lines land and the
number ROLLS to take them (two gears — an exponential that snaps the last
points, floored so a big bonus arrives rather than crawls), the stars light
one by one, and the VERDICT answers them in the player's voice
(`score.verdicts`: *Still standing.* / *The shield held.* / *Not one
through.* — the sim's own star rule, named). The button is tappable from the
first frame and only REVEALED last; a tap anywhere lands the whole card,
because a ceremony is a reward, never a wait; reduced motion gets the
finished card outright. All wall-clock rAF and CSS on transform/opacity,
released by `Screen.release`.

**And the dawn ending runs the sky.** When the night is won, `main.ts` kicks
`Scenery.sweep` (`ceremony.dawn`): the clock winds to full morning in real
time behind the scrim — lamps dying, the key climbing, the murk lifting —
the whole lighting rig as the fireworks, eased, then handed back to
`sky.rate` at the hour it landed on. The target is `dawn.to` OR `rise` hours
past wherever the clock stands, whichever is later, because the clock runs
during a board and a long seventh board ends past `to` (measured). Setting
the clock, or a new board's `show`, cancels a sweep. Real-time claims are
the smoke harness's to prove: `scripts/smoke.mjs` asserts the rolled score
reaches the sim's total, the stars light, the verdict lands, and the hour
advances behind the dawn screen.

## The profile (plan §8 P6)

**The stats counters (2026-09-17).** `ProfileStats` grew what W17's rebuilt
page shows: kills BY KIND, drops caught BY KIND, perfect boards (three
stars), hits, balls lost, and lifetime board ticks — each fed from
`Sim.stats` through `Run.totals` at `finish`, each salvaged field by field.
The keyed tables extend the band rule sideways: rebuilt from TODAY's keys,
so a kind added later starts at zero, a stranger key is forgotten, and a
poisoned count costs one number. An old save's split can therefore sit
BEHIND its lifetime total, and the page says "counted from your next night
on" rather than drawing a bar that does not add up.

**A RECORD PER PLACE (2026-09-20, `PlaceRecord` in `meta/record.ts`,
`ProfileStats.places`).** Three things were always per place — beaten
(`cleared`), the best (`bests`), the levels held by hand (`held`) — and
nothing else was: nights, dawns, boards, kills, breaches, time and where a
night ended were lifetime counters, so a place's page could say what you had
BEATEN there and nothing about what you had DONE there. The record is the
row records' shape applied to a place — nights, dawns, boards, kills,
breaches, ticks, best — plus the one field that is not a count: `overruns`,
WHERE THE NIGHT ENDED, tallied by the level's node id, so the page's
itinerary can mark the level that keeps ending them (the place's own W17
chart). It is folded in `recordNight` through `addPlaceRecord` rather than
`addRecord`, because `addRecord` adds numbers and handed an array would have
turned the tally into the string "0" without a type error; `copyRecords`
learned to copy an array inside a record for the same reason, or the fold
wrote through to the profile it was folded from. Salvaged like every keyed
table — today's places, today's fields, a poisoned count costing one number
— with `overruns` rebuilt at the length the place has NOW (`levelsOf`).
Keyed by node id, it is the second field after `held` that a reshaped
campaign invalidates; the next reshape zeroes it in its migration the way
v3 emptied `held`. Additive, so no version bump: an older save starts every
place at zero and the page says *Nights here are counted from your next
one* rather than claiming none were walked.

What outlives a night, and the only long-lived state the game has — so it is
the one piece a player would be genuinely upset to lose.

```text
meta/profile.ts   the schema, read(unknown) → Profile, and what a night does
meta/salvage.ts   the checks it reads with — shared with the saved run
app/save.ts       localStorage, and nothing else: the profile, and the night
```

**A SAVE IS NEVER TRUSTED.** It comes back off a player's disk: from an older
build, from a newer one they rolled back, hand-edited, or half-written by a
tab that was killed mid-`setItem`. `read` takes `unknown` and always returns a
valid Profile — it validates and SALVAGES field by field rather than parsing
all-or-nothing, so one corrupt number costs one number and not the collection
behind it. There is no path out of it that throws and none that returns null.

The values worth naming, because they are the ones that get through a naive
check: `NaN` and `Infinity` both satisfy `typeof v === 'number'` and then
poison every sum they reach, so `count()` demands `Number.isFinite` and a
non-negative integer. A list keeps its strings and drops everything else
rather than dropping the list. And the band array is rebuilt at TODAY's length
rather than trusted at yesterday's, because a table in `CONFIG` can grow
between builds and a save cannot know that.

**AND BECAUSE IT IS THE ONLY FILE THAT TOUCHES STORAGE, it is where a dev
session can be sealed off from it** (`?unlock`, `app/unlock.ts`, 2026-09-18).
Every other dev switch shapes the RUN — `?paddle=blade` plays a row whether or
not it is earned — and none of them touches what you OWN, so the half of the
app that is about owning things could only be reached by playing for it or by
editing `zb.profile` by hand. `?unlock` boots on a profile with every row
owned, scrap in the bank, the feats long past, EVERY PLACE BEATEN AT EVERY
DIFFICULTY with a best on each and every level held by hand, and every
contract done but UNCLAIMED, because claiming is the thing there is to look
at. `sandbox()` then makes every WRITE stop at this file — the
profile, the night under way and the settings alike — so a dev session cannot
change the player's save. Reads split on purpose: the profile and the run
answer from memory, because they are progress and an unlocked session must
neither inherit a real night nor delete one (which is why `clearRun` is
guarded and not only `saveRun` — a normal boot really does remove a run it
cannot read, and that is correct); the settings are read LIVE, because they
are preferences, so a dev session runs at the quality and drag feel you use. That is the
rule `shaped()` keeps for runs, applied to the other half of the save, and
`?unlock` joins `shaped()` too so an unlocked session's night is never
written down over the player's own.

It is the one dev switch genuinely absent from the live game: it sits behind
`import.meta.env.DEV`, so `unlock.ts` tree-shakes out of the bundle entirely —
where the run-shaping params are read unconditionally and do ship, harmless
since a shaped run is never written down, but present. What does stay in a deploy
build is the sink itself: four `if (sandboxed)` checks in `save.ts` that are
always false, 114 bytes of the bundle, which is the price of the guarantee
being enforced in the one place storage is touched rather than asserted from
the outside. `test/unlock.test.ts` asks the app's own lookups
whether everything is open, so the day a row lands with a feat steeper than the
numbers here, the switch fails loudly instead of quietly leaving one row shut.

**The version is for RENAMES, not for validation.** A field that simply
appeared gets its default from the salvage pass and needs no migration; a
field that changed meaning needs a row in `MIGRATIONS`, because no amount of
type checking can tell you `best` used to mean something else. They run in
order, so a save three versions old walks forward a step at a time rather than
every migration knowing every past. v0 is real: before there was a profile the
game kept one number under `zb.best`, and a player who has been here since
then keeps their best score.

A save from the FUTURE gets no migrations and falls through to the salvage
pass, which is the right answer — keep what this build understands and quietly
forget the rest, rather than refusing to read it and wiping a collection.

**Contract progress is DERIVED, never incremented.** Each row names a counter
the profile already keeps (`ContractStat`), so a contract added in a later
build is already as far along as the player's history says it should be, and a
contract can never introduce something new to measure. `claimed` is what makes
a pay-out happen once.

**A place unlocks by a FEAT, never by scrap** — which keeps scrap meaning "a
choice" and makes the map the record of how deep you have got. The facts the
feats key off are `deepest` (hours past dusk, one number that only grows where
the clock itself wraps at midnight), `nests` and `dawns`. `CONFIG.unlocks` is
a CHAIN since 2026-09-18 (`{ after }`): a place with no row is open from the
start, which is Halloway Street, and every other opens by beating the one
before it on Easy.

**A night is a place at a difficulty.** `newNight(place, tier)` reads the
campaign table; the pair is remembered on the profile the way the paddle's
row is, and checked against what is open where the night is made rather than
where it is stored. It was the DATE's until 2026-09-18 — `dailySeed()` seeded
a route and there was one scored attempt a day — and `docs/levels.md` is why
that went. What stops the easiest place being a scrap farm now is a RATE
rather than an attempt limit: `night.pay.repeat` on a campaign already
beaten. `recordNight` answers WHAT A DAWN OPENED (`Opened[]`) as well as
folding the night in, because opening something is the whole shape of
progress and the Dawn screen has to name it.

**THE FREE GAME AND THE FULL ONE (2026-09-22).** The game is free to play
with ONE purchase for the rest, and the purchase is not built — what is
built is the SEAM it will land behind, so that nothing has to move when it
does. `CONFIG.economy.free` names the free places (the Illuminati, and the
first of them is `homePlace()`, where every new player lands and where
Start over lands them again). `Profile.full` is the cached receipt,
salvaged as a strict `true`. `app/store.ts` is the adapter — `status`,
`price`, `purchase`, `restore` — and `webStore` is the one implementation:
*full* on the web (`WEB_FULL`), where the whole game stays open, *free*
under the dev `?free`, which is how the other side is looked at without a
phone. `main.ts`'s `grant(status)` is the only writer of `full`, and under
`?free` the profile is SEALED first (`sandbox(load())`, the `?unlock`
shape the other way round), so the dev switch writes nothing to the disk.
FOUR GATES, all in `meta/`: `placeOpen` (entitled, then the chain),
`tierOpen` (Easy alone on a siege), `contractShown` (nothing without
`full`) and `dailiesReady` (none without `full`); `placeAllowed(p, asked,
dev)` is the place a night may be made on (asked for and entitled, or
anything on the dev server, else the remembered choice), and
`chooseNight` in `main.ts` refuses a place that is not open. The screens read
the same four: `ui/screens/fullgame.ts` is the unlock sheet, the gate card
and the two LOCKED tabs — the Collection's real shelves with nothing
equipped and the Contracts' chain heads dimmed, each under the gate — and
`tabScreen` routes a free profile to them; the nav bar's scrap action, the
Stocktake and the picker's shut rungs all ask `full`. Scrap keeps counting
on the free side and comes with the player. What a store SDK adds is one
more `Store`, and a phone build picks it where `webStore` is made.

### The settings (2026-09-18)

`meta/settings.ts` is the profile's shape for the player's switches: a
small record (`pauseOnLeave`, `shake`, `drag`, `frameRate`, `quality`) with
`readSettings(unknown)` salvaging it field by field — a boolean that is not
one, a choice that is not one of the table's keys, costs that field alone.
It lives under `zb.settings` (`app/save.ts`, `loadSettings`/`saveSettings`)
beside the profile and the run, never inside them. `main.ts` holds the live
record and `applySettings()` pushes it where it is read: `Stage.allowShake`
gates the frame's kick under the OS's reduced-motion wish, `Stage.retier`
rebuilds the key's shadow map at the tier's size and recaps the pixel ratio
(the URL's `?quality=` outranks the setting, for the harnesses), the frame
loop's cap is `render.perf.fps` or none, `onHidden` asks `pauseOnLeave`
before pausing (the Relief's blur rule sits inside it), and the input takes
the drag's feel as a multiplier on `input.dragGain` (`CONFIG.input.drag`).
A setting never carries a number the player tunes — it names a choice, and
`CONFIG` holds the numbers behind it. The tab (`between.ts`, W21) hands a
new record back through `Between.onSettings`, which saves, applies and
redraws.

## The standings (2026-09-23)

The Last Lodge's daily standings, in four places:

```text
api/                 the Worker and its D1 database (`wrangler.api.jsonc`)
  worker.ts          the routes
  players.ts         who is asking: made, named, reported, banned, gone
  lodge.ts           a run sent, replayed and ranked; a day read out
  http.ts env.ts     the plumbing, and what the Worker is given
  crypto.ts          ids, keys, the draw, the one hash
  migrations/        the schema, applied by `npm run api:dev` / `api:deploy`
src/meta/            the rules both ends share, headless and tested
  lodge.ts           the day's siege (`siegeOpts`), the window a day is
                     open, and the replay that is the only check
  names.ts           the name rules, the filter, the generated names
  protocol.ts        every request and answer's shape, and a run's wire form
  podium.ts          which three places Tonight's Lodge card shows (the
                     game's alone — the server never asks)
src/app/standings.ts the game's side, behind an interface like the store's
src/ui/screens/standings.ts   the Lodge's day on its page, Tonight's Lodge
                     card and yesterday under it, and the sheets
```

It is the one backend for the web and the future apps; Game Center and Play
Games may mirror it, never replace it. A shape the two ends exchange is
written ONCE (`protocol.ts`): the server types its answers with it, the game
reads them into it defensively, the smoke script speaks it.

**A score is only what its replay reached.** The game sends a run's INPUT
LOG (`encodeFrames`, about two bytes a frame), the tick its board opened on
and ended on, and the hash its own sim reached there. `verifyLodge` rebuilds
the day's run — off `siegeOpts`, the options `newNight` makes every siege
night from (its dev switches laid over them), so the two cannot drift — and
hands it to `rebuild`, the same replay a saved night comes back through; the
score ranked is the replay's. Two refusals: `log` — bytes that are not a log
(the format itself holds a log's ticks to strictly increasing, since the
recorder logs at most a frame a tick, so a decoded log is never longer than
its run), or frames outside the run they claim — and `replay` — a length no
board could have, or a hash the replay does not reach, which is also what a
client on another build looks like. A fifteen-minute siege replays in about
0.8 s of V8, which is
why the server needs the Workers Paid plan (the Free plan allows 10 ms a
request). It rests on the sim computing alike on every engine
(`sim/exact.ts`, the Determinism section above).

**A run says which sim played it** (`sim/version.ts`). A replay lands on
the player's hash only on the sim that played it, so a run carries
`SIM_VERSION` and the server refuses another version's as `version` — the
game says to update, where it would otherwise say the run did not check: a
tab left open across a deploy, and an app store build a few weeks behind the
server, are the everyday cases. The number is bumped by hand, and
`test/version.test.ts` makes it: it plays the Lodge on every ball, shield and
survivor with the scripted player (`follow` in `test/helpers.ts`, the one
`npm run engines` plays) and holds the fingerprint to the one recorded
against the number — a tuning change counts.

**What the database keeps** (`api/migrations/`; the second migration was
laid before a single player had written anything, which is the cheapest a
schema will ever be to change):

```text
players  id, key_hash, name, name_key (unique), named, hidden, banned,
         created, seen — no email, no address, nothing a person is
runs     EVERY run the server accepted: player, board, period, score, wave,
         ticks, the state hash, the sim version that replayed it, the
         platform that sent it, when — unique by (player, board, period,
         hash), so a resend is one run
bests    each player's best on a BOARD in a PERIOD — board 'lodge' and the
         local day now; a place's all-time board or a season later is rows,
         never a table — pointing at its run
reports  a name reported, once per reporter
```

A board ranks off `bests` (indexed by board, period, score and when), and
`runs` is the history everything else will be drawn from — the counts, the
retention, a player's own record — which is the one thing that could never
be recovered after the fact. A run sent again because the answer to it was
lost is answered from the first, without a replay; two copies of one arriving
at once meet the unique index and the second is answered the same way.

**The day is the player's local date** (`dayIndex`), as every daily in the
game is, so a date is "today" somewhere for about fifty hours; `openDays`
takes a run for any date that is today in some zone, plus two hours' grace
for a run begun before a midnight. A Lodge run made on Tonight and left
there past midnight is made again for the new day before a tick is played
(the loadout's `onStart`). **Each player's best run of the day stands** (an
upsert that keeps the higher score, `RETURNING` what now stands; an equal
score ranks by who set it first); a run that scored nothing is refused
(`empty`). The table keeps what is shown and nothing more — a best score,
its wave, when it was set — and is indexed by player as well as by rank, so
a player leaving is not a scan of every day there has been.

**A player is made silently, on first need** — a run to send, a name to
choose — as a public id and a secret key the device keeps (`zb.player`),
stored on the server only as its SHA-256; the key rides in an
`Authorization` header, never a cookie, which is why CORS here only keeps
other sites off the server rather than guarding anyone's runs (and admits
the apps' web views, `capacitor://localhost` and `https://localhost`). No
password and no email: a login attached later will be a proof checked on
the server and tied to the same player. A player may leave (the row and
every run of theirs deleted — the stores will require it). *Start over*
keeps the player, as it keeps the settings: a name is not progress.

**Names**: generated until chosen (two words and a number from lists that
avoid every word the game already means something by — every one of the
518,400 is held to the rules by a test). A chosen one is read AS THE ASCII
IT LOOKS LIKE (`ascii`: accents off, compatibility forms unfolded, the
handful of Latin letters with no decomposition spelled out — `ß` is `ss`,
`ø` an `o`, a dotless `ı` an `i`), and a name holding anything that does not
read so — a small capital, another script — is refused: before that, "Shıt"
passed on a dotless i and small capitals and fullwidth letters folded to an
empty key. As read it is 3–16 characters of letters, digits, spaces and
`. _ - '` with at least three letters or digits, filtered (words stored
ROT13, matched after undoing stand-ins like `1` for `i`, short words only
as whole words so "Assassin" and "Torpedo" pass, and only a TRAILING number
left out — "717" at the end of a generated name spells a word with the
stand-ins undone, and "S.h.1.t" does not get the same pass), the reserved
words refused as a word or as how a name begins ("Admin1"), and unique by
`nameKey`. Three distinct players WITH A RUN ON THE STANDINGS reporting a
name hide it (*Name hidden*) until its player chooses another — the same
name in another case or spelling is not another, so it stays hidden.

**The server's first line** is per-address and per-player limits
(`ratelimits` in `wrangler.api.jsonc`: making a player, runs sent, days
read; everything a player writes — in namespaces this project alone uses,
since a namespace's counters are the account's) before a replay is spent on
anything, and a replay that cannot be asked to run for ever (`rebuild`
refuses a tick a double cannot count past). A key never travels in the
clear: a request the edge says came over plain http (`X-Forwarded-Proto`)
is refused, not redirected. A body is read a chunk at a time and abandoned
past 512 KB. The Worker has one address — no `workers.dev` twin, no preview
URLs — keeps its logs (`observability`), and runs beside its database
(Smart Placement), because a day read is several queries in a row.

**Moderation** is SQL for now, run with `npx wrangler d1 execute
dead-runner --remote -c wrangler.api.jsonc --command "…"`: a BAN is
`UPDATE players SET banned = 1 WHERE id = '<id>'; DELETE FROM bests WHERE
player = '<id>';` (every write of theirs refused, and off every board; their
runs stay, as the record); a name is released by deleting its player. The
reports are `SELECT player, COUNT(*) FROM reports GROUP BY player`. D1's Time
Travel keeps thirty days of the database restorable to the minute.

**The game's side**: off when the build names no server (`VITE_STANDINGS`
unset), so the game ships before the server does and every harness
photographs the same game; SEALED in a sandboxed session (`?unlock`,
`?free`): it reads and never writes (`Standings.writes`). A run is sent at
the end of `bankNight`, after the night is banked and written down and
guarded so a standings that cannot take it costs the run its place and
nothing else — never a shaped run, whose board is not the day's, and never
one that scored nothing. One that cannot be sent waits in `zb.outbox` (six
at most) and goes when it can: the game starting, the connection coming
back, the app coming back to the front, another run going through; one the
server refuses is dropped. The outbox is read and written at the moment it
changes and never across an await, a player is made once however many
things need one at the same moment, a 401 forgets only the key it was sent
with, and no call waits more than ten seconds. Every read is asynchronous
and a screen never waits on it: the ending's *Your place today* reads
*Checking your run…* until the replay answers, the Lodge's page draws
*Reading the standings…* and fills, and Tonight's Lodge card rewrites its
foot in place (`Poster.update`) when the day arrives. **THE LODGE'S CARD IS
A PODIUM** (2026-09-24): once the player has run the Lodge, the card's
sentence gives way to THREE PLACES ON THE DAY (`meta/podium.ts`, pure and
tested) — the top three before you are on it; on it, the leader, the place
just above yours and you ("You", lifted in the tint) — over one line that
leads with the NEWS: places lost since your run (`Standings.placedAt`, the
rank the server gave your last run, kept in `zb.placed` for its day and
cleared by leaving), then the gap to the one above or the lead over the one
below, and before you are on today's, yesterday's result or how many are on
it and how long the day has left. A player who has never run it keeps the
sentence, which says what the place is. Tonight reads today's and
yesterday's days when the Lodge's card can be chosen, and two asks for one
day in flight share one request (Tonight's card and the section under it
both want yesterday). UNDER THE DOCK, while the Lodge is the card in the
middle, *Yesterday's standings* — final, the top three and your place —
stand where the dailies do under every other card (half the daily pool is
nothing a siege can move), and the space never gets shorter as the deck is
swiped, or a page scrolled down would clamp and jump the deck. The day
is read at TWO DEPTHS: the Lodge's page shows the top five and your place
(`GET /v1/lodge/:day`, ten deep), and *See all* opens the whole day, today
or yesterday, a hundred deep (`?top=100`, `TOP_MAX`, clamped by the
server), your place over it as two tiles that also take you to your row.
The ending says how far a run MOVED you (`Placed.was`, the place the day
last said you held). POSTING IS THE PLAYER'S (`Settings.standings`, on by
default): off, no run is sent and none that waited goes, and the standings
are still read; LEAVING turns it off, or the next Lodge run would silently
make the player again. Account carries the name, the switch, a line saying
what the standings keep (a name and Lodge runs, nothing else) and *Leave
the standings*; a name kept for the game is refused as `reserved`, not as a
rude word, because being called rude for "Admin" reads as the filter
being wrong. The keys
the game listens for (`input.ts`, the dev keys) ignore a key typed into a
field (`app/dom.ts` `typing`) — Space and Enter were cancelled on the whole
window, so a name with a space in it could not be typed.

**Known, and not yet answered**:
- The reference player ships in the bundle, and a run it plays verifies —
  the replay stops a FORGED score, not a bot-played one.
- A key kept in `localStorage` can be evicted (Safari's storage limits), and
  with it the player; a chosen name then stays held by nobody. Logins are
  the answer; the native builds should keep the key in the Keychain and the
  Keystore until then.
- There is no way yet to act on reports beyond the automatic hide and the
  SQL above, and no way for a player to block another (the App Store's
  guideline 1.2 asks for both). A ban on a player with no login is only as
  strong as making a new player is hard.
- The run's LOG is replayed and dropped: without it no run can be watched
  back, and none re-checked if a sim bug is ever found. Keeping it wants an
  R2 bucket, which the account's wrangler token cannot make yet.
- A day read is not cached at the edge, and a rank is a count of the rows
  above it — both fine to many thousands a day, and the levers when a day
  outgrows that (a cached public top, a rank kept in a Durable Object).

`npm run api:smoke` walks every call against a local server;
`test/lodge.test.ts`, `test/names.test.ts` and `test/version.test.ts` hold
the replay, the names and the version; `npm run engines` holds the engines.

## The between-night screens, and what the stack had to learn (plan §8 P7)

**Visible chrome is tappable chrome** (2026-09-17). A page pushed over a
tab keeps the tab bar live (`PageOpts.tab`): the covered layer's bar showed
through the scrim as dead buttons. A tab tapped from a pushed page unwinds
the stack before switching (`showTab` pops to depth 1 — `Shell.depth` exists
for exactly this), and a sheet risen over a tabbed page pads its foot clear
of the bar (`sh-layer--overtabs` in `shell.ts`'s sync pass).

**The tab bar floats** (2026-09-23, `kit/tabbar.ts`). It was the stock bar —
a full-width material slab of 49 over the home indicator's strip, the chosen
tab told apart by colour alone and the others at 32 % white. It is a capsule
of glass now (`--bg-glass`, a light top edge, a hairline rim, a shadow),
336 × 58 at most, lifted `--tabbar-lift` over the screen's foot: the strip
less 12 where there is one, which puts it over the strip as the platform's
own does, and never nearer than 12 where there is none. It is OUT OF FLOW
(`position: absolute` on the panel), so the scroller runs to the panel's
foot and lost its negative margin; a page pads by `--tabbar-clear` (the
capsule and its lift), and so do a sheet over it and the Tonight card's
height. Two boxes, because the capsule floats over content: `.k-tabs` is a
full-bleed band at the foot carrying a dark fade and never hit-tested, and
`.k-tabs__bar` inside it is the capsule, the one thing that takes a tap.
The chosen tab sits in a LENS of lighter glass that SLIDES to the next tab:
each screen declares its own bar and the shell draws it afresh, so there is
no element to move, and a view transition (`document.startViewTransition`
around `onPick`) captures the lens before and after and animates the one
between — named `k-tab-lens`, and `none` on an `[inert]` layer, since a
covered layer keeps its bar and two elements of one name cancel the whole
transition. The root's own cross-fade is switched off, so the pages swap as
they always have (a tab is a place you are already in). Where there are no
view transitions, or motion is reduced, the lens lands. Items are the
capsule's only children, so `.k-tabs__item:nth-child(N)` in the harnesses
still names the Nth tab. The blur is on the capsule alone — about two
thirds of the slab's area — which is the cheaper side of the note the bar
has carried since 2026-09-15 about blur on a phone already drawing a horde.

**Settings is the fourth tab** (W21, 2026-09-17; Stats was). A hub the way
the collection is: Stats and How to play live behind navigation rows, and
the day a real switch arrives (audio is still first in that queue) this is
its home — no dead toggles in the meantime. W17 Stats, now a page off it,
was rebuilt around the HORDE LEDGER: the lifetime count over one
proportional bar split by kind in the kinds' ring colours (`render.colors`
— the legend wears the same colour as its bar segment on purpose), the
drops caught drawn as themselves (`dropArt`), the overrun chart, the
long-haul list and the hours played.

Four tabs — Tonight, Collection, Contracts, Stats — and the screens off them.
They share one context and ONE PAGE SHAPE (`between-shell.ts`) rather than a
pile of arguments, because they are a STACK: the collection presents Places,
Places presents a place, and a screen handed six things would end up with five
of them optional. `betweenPage` is the shape — a large title, and then either
the tab bar (a tab) or a back chevron naming where you came from (a page over
one). It lives in its own file for a plain reason: when either screen file
owned it, the two imported each other in a circle. Nothing holds state; a tab
is rebuilt from the profile each time it is drawn, which is why claiming a
contract is `onProfile(claim(...))` and a redraw.

Three things the shell had to learn, all found by a screen rather than a test:

- **A LAYER CONTAINS ITS OWN PAINT ORDER** (`.sh-layer`'s `isolation:
  isolate`, 2026-09-18). A rank stated inside a screen has to stop at that
  screen. `.k-tabs` states `z-index: 1` so content scrolls under the bar, but
  a layer is `position: absolute; z-index: auto` and a panel `position:
  relative; z-index: auto` — neither makes a stacking context, so that 1
  resolved all the way up in `.sh-root` and the bar painted above every
  SIBLING layer, the ones pushed on top of it included. The loadout pushed
  over Tonight had Tonight's tab bar drawn across *Into the night* wherever
  the button reached the foot (375 × 667). The covered layer is inert, so the
  tap still landed: a paint bug, not a z-order one, and the inverse of
  *visible chrome is tappable chrome* — a bar you can see and cannot press.
- **A COVERED LAYER GOES INERT.** The stack keeps what is underneath in the
  DOM on purpose — that is what lets the map sit behind its own sheet — but a
  button under another screen is still focusable, still in the accessibility
  tree, and still the first thing a selector finds. Two screens in a row with
  a primary action called "Into the night" is all it takes, and the loadout
  over Tonight was exactly that.
- **A SCRIM IS STATED AGAINST THE BOARD.** Over the diorama a translucent page
  is atmospheric and the game is never gone; over ANOTHER page the same scrim
  shows that page's text through the gaps between its groups, which reads as a
  rendering fault rather than as depth. So `announce()` puts the base black
  behind any layer that is not the bottom one and the scrim composites over
  that. A screen still declares one number; the shell decides what it is
  stated against.

And one that was CSS: a flex column shrinks its children, so every page taller
than the screen compressed into itself instead of scrolling, and the
compressed rows sat on top of the button underneath them. `.sh-body` is the
scroller; a screen's own children keep their height.

**THE ROUTE IS DRAWN ONCE, AND A PLACE HAS A PAGE OF ITS OWN (2026-09-20,
`ui/screens/route.ts`, `level.ts`, `place.ts`).** The map's drawing — the
361-wide field, the lanes at 0.27 and 0.73, a road stopping at the edge of
the circle it runs to, the caption out of flow so the centring means what it
says — moved out of `night.ts` into `routeField(night, opts)`, and the map
hands it STATE through three small functions (`spot`, `road`, `label`)
rather than owning the geometry. The place's page draws the same route as
an ITINERARY: a tighter pitch (72 against the map's 84, nodes at 0.8,
because this drawing scrolls with a page rather than fitting a stage and
every node carries a caption), no "here", the hours down one side and the
nights that ended down the other, both columns placing their captions at
the y the drawing places its layers — one arithmetic, so a caption sits on
its layer at whatever width the field has. `routeMark` is the same lanes at
a twelfth of the size, a place's silhouette for a row's leading slot and
Tonight's cards; no two places may share a shape, which makes the shape a
mark. `level.ts` is what a LEVEL is, said the same way twice: the rows W6's
preview and the page's level sheet both build (the hard road's price, the
special, the threat pips, what walks in, the lane, what it pays), read off
the generated board, and the sheet's one layout (`.lv-*`) — the map adds
who holds it tonight and the road not taken; the page adds your record on
it. The page is pushed from two tabs (`PlacePageOpts.back/tab/from`) and
keeps the tab it came from live; from Tonight its button is *Play* and goes
into the loadout, remaking the run first if the difficulty shown is not the
run's; from the collection it is *Play here* and lands on Tonight as before.
Its difficulty picker rebuilds the itinerary IN PLACE (`fill`) rather than
replacing the screen, so the page does not jump to its top under the thumb.
What was considered and not built: a live WINDOW onto the place. The board
under the tabs is dressed for the chosen run, so the Park's page over a
Street run would show the street; making it honest means a preview dress in
the app and a pushed layer allowed to carry a window (`.sh-layer--over`
paints the base black behind every pushed page, which would fill the hole).
It is a step of its own, not part of this one.

**Practice is gone (2026-09-18).** It paid zero, and the rule lived in
`recordNight` rather than in whoever started one — which was the right place
for it, and is worth remembering as a shape: a rule about what a run EARNS
belongs where earning happens, not at every door that can start one. The
screen itself existed because the route was drawn from the date and choosing
a level had to be unscored or the daily was not a contest. Tonight is the
level select now.

W16 is not built and now cannot be: the daily's histogram needs everybody
else's score for the same seeded night, which means both a server this game
does not have and a seeded night it no longer has.

## A shield is an object (2026-09-22)

`PaddleDef.build`, `render/paddle.ts`, `PaddleDef.voice`, `PaddleDef.fx`.

Five shield rows shipped as one riot shield in five paints — the Figma's
"Paddle — colour & finish" treatments, each given one trade. From this camera,
which looks down on the BACK of the shield from behind the bearer, five backs
with the same dark rib, handles, struts and foot were one shield; three rims
read white at night, and the Cordon and the Ram carried the same pale blue on
the loudest strip a shield has. The balls, by then, each had a wake, a note, a
kill signature and a portrait.

**A row carries a build.** `ShieldBuild` is the survivors' `gear` rule applied
to the object: a kit of boxes (`ShieldPart`) stated in the shield's own frame —
x across from the middle, y up from the road, z back from the face toward the
bearer — at the row's own width. The rig lays them out every frame: every x
rides the live width over the row's (so a perk that widens the shield widens
the whole object and keeps its proportions, and a gate's bars spread as it
opens), a part that `span`s is drawn as the live width less its margin, a part
may be turned about its own centre (a hazard stripe) and a part marked `lit`
goes into the lights draw (a shelter's tube). The cel mesh is sized at the
biggest build's part count and the lights mesh at the biggest lit count, so the
draw count never changes with the row. The rim is still the pips — two spans
clear of the helmet — but a build says whether they are a strip or a row of
lamps; the caps stand the object's full height (a door's window pillars, a
barrier's posts) and a build may have none (a mattress). The face — z 0 — is
the sim's front edge, and `test/paddles.test.ts` holds that no part stands in
front of it by more than a hair, none reaches past the ends, none sits below
the road, the hands land on the object, and no two rows share a rim colour.

**A row carries a material and a catch.** `voice` names a row of the audio
table for the catch (and one for a held catch on a sticky row); the planner
reads it off `paddleKind` and lays the ball row's note over it as over every
contact. Plywood knocks, a rail clangs, a net thuds, a car door bongs, a front
door is solid timber (`oak`, a material added for it), a mattress is a thud and
nothing else. `fx` names what the catch throws over the ring every row draws:
sparks off steel, dust off wood and cloth, splinters off a frame.

**The sim's box is untouched.** The ball still meets a box `w` wide at the
front edge; the build is presentation. The five verbs added the same day are
numbers the sim copies at a board's opening like every other: `unfold` (the
width follows `Sim.streak`, eased at a rate, in the hash), `hole` (the middle
of the bar is open — the ball is swept against two panels and ejected from
whichever it clipped; bodies lean on the whole bar), `lure` (added to every
body's `track` in `decide`), `english` (a catch on the move bends the return
by the bar's own `vx`, never over `PADDLE.maxReturn`) and `ceiling` (the ball
never comes off the bar over a share of the ball row's cap). The Beacon's
light is the view's: after the balls have filled `SceneLight.glows` (they
reset it), the view appends the shield's entry and lays a pool on the road,
both fading with the lamps.

**A row has a weight** (`PaddleDef.weight`, `PADDLE.lag`, `PADDLE.heaviest`,
the second pass the same day). One number with three effects, all in how the
bar answers the thumb. At 1 the bar moves exactly as the Cordon always did:
onto the target at up to `maxSpeed` a tick, no lag. Above 1 it is HEAVY: its
top speed is `maxSpeed` over the weight, and it takes `lag` × (weight − 1)
seconds to get up to pace on every reversal — and BRAKES at the same rate,
early, wanting no more pace than it can shed before the target (the
discrete-time rule, v²/2a plus half a tick of v; the continuous one overshot
the thumb by a tenth), so it eases onto the thumb and never past it. A bar
that overshoots is imprecise; a bar a beat behind is a character, and the
bearer leans harder on a heavy row so the beat reads as the object. Below 1
it is LIGHT: no lag, a higher cap, and the touch drag carries it further than
the thumb moved (`main.ts` folds the gain over the weight into the drag's
feel; a mouse tracks absolutely and feels weight through the sim alone). The
carried pace is replay state (`hashSim`). `heaviest` is 1.4 — 80 ms of lag,
held by a test — because a phone reads more as the app.

**A door swings, an object gives, and the Frame's opening is a pane wide**
(`ShieldBuild.swing`, `ShieldBuild.give`). The Door yaws about its hinge on
the bearer's own sprung lean, the free edge trailing the move and rocking back
through neutral as he stops — the english drawn; the sim's box does not turn,
and `max` keeps the free end within a ball's radius of the face. `give` scales
the absorb on a catch (the shield's kick into the bearer and his flinch), so a
mattress sinks under the ball, a net gives, a rail barely moves. The Frame's
opening went from 0.6 to a pane's width (0.85), because from this camera the
bearer covers the middle of every shield and at 0.6 the whole opening sat
behind him; the top and bottom rails run across it, so he carries it by the
rails from the middle as he would and the opening shows past his shoulders.
(A build that stood him behind one pane was tried the same afternoon and
taken out: the rails are there, and a bearer off the middle of his own bar
reads as wrong before it reads as clever.)

**The reference knows every verb** (`sim/autopilot.ts`): it serves a held ball
at once, taps an active when a body is about to lean on the bar, treats a body
inside the Frame's dead cone as out of reach the way it treats one past the
open wall, and when the wall clamps the bar it lands the ball further along the
panel rather than back in the gap. `scripts/levels.ts --paddle <row>` is the
instrument, and its TOTALS line is what a row is read by. What it cannot feel
is width and pace-as-ease, because it never misses a ball: the Blade measures
easier than the Cordon and the Frame harder for that one reason, and the
Mattress could not be a ball that loses pace at all (60 lives against 35 even
at gain zero) because a shield's whole worth to the crowd is contacts a second.

**The shields are photographed now.** `studio.frame.shield` is a box of their
own, wide enough at the lens's yaw for the widest row the perk stack allows
and for a thick one (the yaw turns depth into width); the bearer is off
(`PaddleRig.alone`) and the rig is turned to face the lens, because the lens
stands where the horde does and unturned it would take the side with the
handles on it. `docs/ui.md` has why CSS stopped being the honest answer.

## The studio: how a row gets its picture (2026-09-18)

`src/studio/`, `npm run studio`, `CONFIG.studio`.

The bestiary drew a body as six CSS boxes. That was a fair shield while a
shield was a panel and a rim (it is an object now, and photographed — the
section above) — and a poor body: a walker is a rot palette on a posed skeleton with its
eyes lit and a shamble, and rectangles cannot say which of three you are
looking at. So a row's art is a PHOTOGRAPH of the row, taken in the game's own
renderer, and the studio is the room it is taken in.

**It is the game, not a second renderer.** `createStage` + `createView` + a
headless `Sim`, so every rig poses itself off the sim exactly as it does in the
street, under the shipped cel material, tone map and key shadow. A
purpose-built portrait rig would have been fewer moving parts and would have
drifted from the game's look by the second change to either of them. What the
studio owns is only what a studio owns: the frame, the camera and the light.

**One frame per FAMILY, never fitted per row.** Scale is information — the
brute's page says it is a head taller than a walker and its portrait has to
agree — so every sitter in a family is shot in the same world box
(`studio.frame`), which is why the walker stands at 63 % of its frame and the
brute at 85 %. There are two boxes, not one for everything: a ball is 0.34
across and a brute 2.2 tall, and the rule is about comparing a row with its own
TABLE. Nobody needs to see that a ball is a tenth of a brute; everybody needs
to see that the Blade is narrower than the Cordon. `body` holds the horde and
the survivors; `energy` holds the balls and the drops, which share on purpose —
they share a material, and `dropFx.halo` is authored under the balls' (a pickup
glows, the ball SHINES), so one box is what lets the two shelves say it. What
does NOT vary is the lens: one yaw, one pitch, one distance, one light, so a
picture never says "this was taken somewhere else".

One box per family means it moves for the whole family. When the survivors
joined, `body`'s `h` and `floor` each grew by 0.09 — the same amount on
purpose, so the top stays exactly where it was above the floor and all the new
room is under the feet, where a brace puts them — and everything in it was
re-shot.

**It is the stage's OWN camera, re-aimed** — not a second one beside it.
Everything that reads the camera reads it live: the ball's halo turns to face
it, the ball's lift and the drops' ride the ray to it. A studio camera the rigs
had never heard of would have drawn every halo edge-on and every lift down the
wrong ray, and the render would still have come out — just wrong, in a way only
a picture shows.

**The background is nothing.** The stage takes a transparent clear and a
preserved drawing buffer (`StageOpts.studio`, the game's only use of either),
so the picture carries alpha and the plate behind it is the UI's, drawn from
tokens (`.ld-portrait`). Bake a background in and the collection's card colour
would be living inside every picture.

**WebP, lossy, and the canvas writes it** (2026-09-18) — `studio.quality`. The
three bodies are 26 kB where the same frames as PNG were 188 kB. Lossy is safe
for a silhouette because WEBP KEEPS ALPHA LOSSLESS at every quality: measured,
alpha RMSE exactly 0, against a colour error of 0.0045 RMSE — 0.04 % of pixels
off by more than 1 %, on an image the app downscales between 2.6× and 12×. Two
things that measurement settled and reasoning would not have: quality 1 is NOT
lossless (the canvas encoder is lossy at every setting, and 1 spends 50 kB to
be not-lossless where a real lossless encoder does it in 25), and true lossless
would need an encoder added to the repo to produce a file three times the size
of the one we ship — for a master whose record of truth is the command, not the
file. The files carry an sRGB ICC profile and no other metadata; `ASSETS.md`
has the rest.

**What is in the shot is stated by MESH NAME.** Everything in the scene is
hidden and the sitter's own meshes are shown, which is why `render/puppet.ts`
names its eyes mesh as well as its boxes and `render/paddle.ts` and
`render/view.ts` name theirs. A name the scene does not have throws: the silent
version of that failure is a portrait with something else's shadow in it. And
`only` walks UP to the scene, because visibility is inherited — the horde's two
meshes hang straight off the scene and the bearer's off the rig's own group, so
showing a mesh whose group had just been hidden showed nothing, and the first
survivor portrait came back at 0.0 % ink.

**The sitters are a table** (`studio/subjects.ts`), and every family's rows are
derived off its own config table rather than written down — the horde, the
survivors, the balls and the drops each off theirs — so a new row is a new
portrait for the price of the command. A row owes four things: where its file
goes, which world box it is shot in, which meshes are in the shot, and how to
stand the thing up. Nothing in it touches the lens, which is what makes a
portrait taken next year match the ones taken today.

### What each family taught

**The horde, three things found by taking the pictures rather than by reasoning
about them:**

- **A body is walked, not posed.** The gait rides DISTANCE (see The puppets),
  so the only way to a stride from out here is to cover the ground for it:
  `studio.walk` walks the sitter at its own pace onto its mark. At the first
  guess it arrived with its legs together, which from a three-quarter camera
  reads as one thick leg and not as a body mid-step.
- **The grounding is off in here** — the one call that does not take the
  scenery's number. It darkens everything cel-lit toward the shade hue over its
  last half-unit above the ROAD, and there is no road: at the set's value it
  came out as blue paint up a body's shins, which on an icon reads as wet
  trousers rather than as contact.
- **The camera does not aim at the sitter's own axis** (`frame.aim`). The
  undead carriage holds the arms out FRONT, and under a three-quarter camera
  "out front" is off to one side of the frame: the silhouette sat at 41 % of
  the width until the aim was nudged across.

**Which slot a body stands in is not 0.** Every block takes its own tone,
warmth and height off its slot id so that a crowd is not clones; slot 0 draws
14 % dark and 7 % short. Slot 6 is the one whose tone and jitter both land
within half a percent of 1 over the whole pool — the row as authored, rather
than one body's variation on it.

**And the first thing the studio found was a bug in the game.** It parks a body
and aims its head at a mark, which is a thing nothing else in the repo does —
and the head turned the wrong way. That is the horde's own head-watch, inverted
since it was written (see The puppets); a portrait would have shipped with
every face turned off the lens and the tool would have been blamed.

**The survivors came second, and the camera did not move for them.** The lens
stands at the near end, the side the game's own camera is on. A body walks
TOWARD that end, so it is met face-on; the bearer stands braced AGAINST it, so
the same lens takes his back — which is the only side of a survivor a player
has ever seen, and the side every row's identity was authored onto (the
Keeper's backward cap, her ponytail and her number; the Relief's crest, rams
and lit visor). Three things were theirs alone:

- **The shield is not in the picture.** It is 2.2 wide against a frame 1.84
  across, so it cannot fit the box the horde is shot in without shrinking every
  body in the collection — and it is the same Cordon on all three rows, which
  is noise in a picture whose job is telling three survivors apart. A survivor
  row is the PERSON; the shield is `CONFIG.paddles`, a row with art of its own.
  `PaddleRig.bare` is the switch, and nothing in the game turns it on: the
  shield's cel boxes are the last block so the draw count says it, and its lit
  parts (the rim, its bridge, the caps) are zeroed the way an unheld pip is,
  while the canisters on the bearer's back and a machine's visor stay.
- **A sitter is posed, not walked** — the opposite of a body. The bearer's
  side-step rides distance too, but a brace with its feet under it is what the
  row is known by, so it is stood on the mark with no drag behind it and given
  `studio.settle` frames to arrive: the lean is sprung and both arms are SOLVED
  onto handles that are no longer drawn.
- **A rig's clock had to be reset** — `PaddleRig.reset`, and `View.reset` when
  the drops arrived. The breath, the idle sway, the re-grip and a drop's bob
  all ride those clocks, which neither `reset` cleared, so a portrait's phase
  depended on how many sitters had been shot before it and `--only relief` was
  a different picture from the same row in a full run. Nothing in a rally could
  tell; the studio could.

**The balls and the drops came third, and they are what the CSS was actually
lying about.** A shield's CSS draws every part the rig draws in the row's own
colours — the studio's own header calls that a fair shield — but a ball drew
one radial gradient, and the ball rows differ in exactly what a gradient
cannot carry: the FINISH (the Frost is `cut`, flat-shaded and faceted where the
rest are smooth; the seam band about the roll's equator runs 0 to 0.55) and the
GLOW (a halo 2.0 across on a Bowling, 3.4 on a Lantern, which is that row's
whole claim). Four of the five were one orb in four hues. The drops' CSS had
their SILHOUETTE right, which is the information — colour alone fails small,
fogged and colourblind — so what their pictures add is only the finish; they
went with the balls because the two tables make one claim together and
photographed balls beside drawn drops would have broken it. Two notes, both
measured:

- **A ball is photographed at a CRAWL, not at a stop** (`studio.crawl`). Its
  stretch and its roll both ride speed, and a portrait wants the object rather
  than a moment of travel — but at a dead stop the stretch has no direction to
  be aimed along and the matrix is built from a zero vector. 0.01 u/s leaves
  the stretch at 1.000 and the roll at nothing.
- **The frame is sized by its outliers, and both are in the drops.** The pierce
  lance stands 72 % of the energy box's height and the Lantern's halo reaches
  very nearly its width: the first attempt cropped the lance, the second cropped it at the
  other end, and a third left the Lantern's glow cut at 13 % alpha along the
  bottom edge — invisible to the harness, which measures the box at alpha 128,
  and visible in the file. The box is the union of the two, with margin.

**The frame is measured.** Every shot reports the ink it carries and the
bounding box of it, read straight off the drawing buffer, and `npm run studio`
fails a sitter that draws nothing or that the frame crops — which is how the
brute's shoulder was caught on the first run, and the pierce lance on the
balls' first frame. The numbers are also the tuning
loop: `--q "yaw=34&frames=150" --dry` sweeps the framing without an edit, the
way `?pitch=` and `?far=` re-aim the game's camera, and what it settles on goes
into `CONFIG.studio`.

**Which slot a body stands in is not 0.** Every block takes its own tone,
warmth and height off its slot id so that a crowd is not clones; slot 0 draws
14 % dark and 7 % short. Slot 6 is the one whose tone and jitter both land
within half a percent of 1 over the whole pool — the row as authored, rather
than one body's variation on it.

**The first thing it found was a bug in the game.** The studio parks a body and
aims its head at a mark, which is a thing nothing else in the repo does — and
the head turned the wrong way. That is the horde's own head-watch, inverted
since it was written (see The puppets); a portrait would have shipped with
every face turned off the lens and the tool would have been blamed.

**Two things the harness itself had to learn** when the table went from six
sitters to fourteen, both of them about a run that simply takes longer.

A freshly spawned Vite finishes optimising its dependencies a second or two in
and RELOADS the page, destroying the execution context mid-shoot: with six
sitters that always landed before the first shot, with fourteen it landed in
the middle, at a different sitter each run. The harness waits for the page to
go quiet and treats a lost context as a reload rather than a failure — every
shot is self-contained, so taking it again gives the same picture.

And the CONTACT SHEET could not be captured over a live WebGL context. The
screenshot hung, intermittently and for as long as it was given, three minutes
included. `StudioRig.close()` drops the context and the canvas once every shot
is taken, and the capture is an ordinary one rather than `fullPage` — the
viewport is grown to the page instead of Chromium stitching it beyond the
viewport. Which is also why the sheet is a GRID: columns keep it about one
screen tall however many sitters there are, so an ordinary screenshot fits.

The pictures are the only binaries in the repo and `ASSETS.md` carries their
row. They are regenerated, never copied: the command that made them is in the
repo, the app finds them through one glob, and `test/studio.test.ts` fails a
row with no picture and a picture with no row, once per table.

### A place's poster (2026-09-23)

Tonight's deck (above, "Tonight is a deck") shows every place at once, and a
place cannot be photographed in the studio's room: it is the whole dressed
board — the scenery, the sky, the fire, the stars and the void. So the places
are the one family `npm run studio` shoots in the GAME, on the same dev
server, after the studio page has gone quiet and before any file is written
(a write under `src/` reloads that page too).

Each place's board is the row in `CONFIG.studio.place.shots` — a difficulty,
a level and a seed — opened with `?play&hold` on the BASELINE rows (the
Sentry, the Cordon, the Standard; a siege would otherwise be shot with the
day's kit and come out a different picture every morning), held from the
first frame (without `hold` the board ran in real time until the harness
held it, and every run started a different board). The reference plays it;
every `every` seconds the photographer scores the frame off the sim
(`frameScore` in `scripts/studio.mjs`: the crowd in the middle distance, a
ball in flight out in front of the bearer, bodies down, a cost for a body
at his reach) and shoots only a frame that beats the best so far, through
`__zb.photo`: the stage's own camera re-aimed on the studio's one LENS
(behind and above the bearer, lower and nearer than play's, leaning half
way toward him), the breach line's red out, the tone map's exposure lifted
by a POSTER GRADE, rendered and read back in one task with its mean luma.
The best frame is kept. A poster with no crowd or no ball, or a luma
outside 0.035–0.45, fails the run. 900 × 1200, lossy WebP at 0.86, no
alpha: a poster is the whole picture, and a squatter card crops it
(`object-position` holds the crowd and the bearer).

What it took to get there, by looking: the game's own camera shows the lane
honestly and the crowd as figures a card cannot read; a low camera behind
the bearer is BACKLIT (the moon sits up the lane since the night pass) and
puts the horde at the far end; a lens between the two, with the frame FOUND
rather than posed, is the one that puts the crowd in the upper middle, the
ball out in front and the bearer at 70 % down, above the card's foot type.


## The roguelike's stash, and the one moment it is touched (2026-09-24)

A ball is a thing SPENT: every row but the Standard is a count in
`Profile.stock`, a night reserves a pack of them, and each board spends one
by being played on it. Three rules keep that count honest, and each is where
it is for a reason the code review found before it could bite.

**The stash is settled only when a night is banked** (`recordNight`). The
run holds `reserved` (taken from the stash, for the whole walk) and
`carried` (what is in the pack now — a board played on a ball takes one, a
cache or a trader adds some), and the fold does the arithmetic once: at dawn
`stock += carried − reserved`, ending early `stock −= reserved` and the
fallen takes `carried`. Debiting at the moment a board opened would have
leaked in three ways: the profile and the run save are two keys written at
different times, so a tab killed between them lost or doubled a ball; a run
save refused after a version bump would have taken its pack with it; and a
shaped (dev) run, which banks nothing, would have spent the player's balls.
Settled at bank, all three are refunds by construction.

**A spend is derived off the sim's own row, at the fold** (`Run.spendBoard`).
A board is opened more than once in the app's life — under Tonight, again at
*Into the night* when the loadout changed a row, and REBUILT from its log on
a reload — so a count taken at an opening counted twice; the fold runs once
per board and reads `sim.ballKind`, which is what the board was actually
played on. A Relief board is played on the Standard (`Run.ledger(relief)`,
the watch decided before the ledger is written) and spends nothing.

**One tab at a time** (`app/save.ts` `claimTab`). Two tabs of one origin
share one disk and the last writer wins, which was harmless while scrap was
all a night changed and became a way to spend a pack twice. The newest tab
says so on a `BroadcastChannel`; any other stops writing on the spot and
puts up a card over everything, whose one button reloads it and takes the
save back. A sealed session (`?unlock`, `?free`) neither claims nor yields.
Cloud save, when it comes, is this rule across devices: a revision the
server checks, never a merge by the larger number.

**The fallen is sim state, and the only part of the loop that is.** One
more walker appended LAST to the board of the layer where a lost night's
bearer fell (`Run.board`, `WaveDef.fallen`), so every other body keeps the
stream `Sim.append` seeded it with and the board is the board it was, plus
one; tougher (`stash.fallen.hp`); its ending said as a `fallen` event and
kept in `Stats.fallen`, which `hashSim` folds with `Zombie.fallen`. Nothing
else about the stash reaches the sim: a ball is still a row copied at the
opening, and the pack is the meta's.

**A mark is a share of the bag, and the sim never learns it exists**
(`config/marks.ts`, `Profile.marks`, `Run.mods`). A row's two upgrades are
`Partial<RunMods>` — the same dials a night's perks turn — folded into the
bag for boards played on that row and no other, so `startBoard` reads one
`RunMods` whatever wrote it. `run.marks` is copied off the profile by the
app wherever the profile changes and is never saved with the run: a run
save carries the ledger the board OPENED with, and a mark bought mid-night
is the next board's, like a shield swapped. The measurement is
`npm run counters -- --marks` — every row at every mark against ITSELF on
the same boards, on the reference that can miss — and what it found decided
the table: a ball's own verb registers when it is the verb that is turned
(chill, burn, pull, `vs`, charge, a hop, and `drops`), `knock` registers on
nothing, and a shield's width and pips barely register for a reference
that cannot feel width — so a shield's ladder is held to the ceiling (under
a third stronger at mark III) and to costing nothing, and a ball's to a
floor as well. `test/marks.test.ts` holds every dial to the largest the
instrument measured under the ceiling, in a second; a probe of two dozen
human-played boards was tried and read the Rift 62 % stronger against the
instrument's 13 %.

**The pack is a row the bearer wears** (`CONFIG.stash.packs`,
`Profile.packKind`, `Run.slots`, `View.pack`). Three tiers earned like any
row (the satchel every player has, the backpack for boards survived, the
rucksack for a price), a page in the collection under the survivor, and the
run keeps the slot count it was packed with — a bigger pack bought mid-walk
does not grow a pack already on the road. The rig draws the worn tier as a
kit of boxes on the bearer's back (`render.paddle.packs`, one build a tier),
and the blast canisters ride whichever pack is worn; a survivor row's own
box on the chest's back was the pack's place and is gone from the table.

**The packs are objects, built for this camera, and photographed** (the
second pass, 2026-09-24). The camera looks down on the bearer's back, so a
pack is read by its top and its outward face: the satchel is a messenger
bag behind the right hip (a tapered body, the flap with two brass buckles,
a pocket under it, a bottle pocket on its end, and the wide strap crossing
the back to the left shoulder in two pieces — the waist and the chest are
two bones, and one bar across both clips as the chest breathes); the
backpack is the school bag (a bevelled body, the zipped lid, a grab handle,
a front pocket with its zip, and two shoulder straps over the shoulder tops
on the chest inside the shoulder caps, each in two pieces since a bar
cannot bend); the rucksack is a frame pack (a tall sack under a roll top
and a lid, two alloy rails joined by a bar over the top, bottle pockets,
lid straps, the bedroll strapped under it, the straps, and a hip belt that
is two side pads and a strip behind, because a box round the whole waist
was a slab from above). A box may hang on a bone of its own
(`PackBox.bone`). The consequence for the survivors is that THE BACK IS
THE PACK'S: the satchel hung over the right half of the Keeper's number
and of the Sentry's reflective band, so the number is on her shorts (low,
left of centre) and the band is a duty belt at his hips — the pelvis being
the one stretch of the trunk no pack reaches — and his radio hangs at his
ribs rather than off the pack's corner. The packs are shot in the studio
alone (`PaddleRig.packOnly`: the body, gear, shield, canisters and shadow
off, the pack's boxes left on the bones a posed bearer would hang them
from), unturned because the lens at the near end already sees a pack's
back, in a frame of their own (`studio.frame.pack`, sized to the rucksack
and aimed past the bearer's own since a pack hangs behind his axis) —
`portrait('packs', k)`; and a survivor is shot with `pack(null)`, which
draws no pack and no canisters, so the portrait is the person.

**Every survivor holds their own kit, and the roster is the picker of
pickers** (`Profile.kits`, `SurvivorKit`, `Run.takeKit`, `picker.ts`,
`collection.ts`, 2026-09-24). The profile's one shield, pack tier and packed
set became a kit per survivor (`kitOf`, `withKit` the one writer; v4 → v5
hands the old kit to every survivor). Every accessor a night is made from —
`paddleFor`, `packKindFor`, `packSlots`, `packFor`, `kitForRun` — takes a
survivor and defaults to the one equipped, and `Run.takeKit` is how a
survivor picked before a night carries their kit into it (under `repack`'s
guard, since a night under way keeps what it went out with). The stash is
shared: a count is a count, and only the survivor who goes out draws on it;
a shield may be named by several kits and a loss (`lost`) takes it out of
every hand. One PICKER (a sheet of the rows as tiles, the pack's with its
slots across the top) is every choice, and a SLOT is every affordance: on
the loadout (the run's survivor's kit), on a survivor's page and on the
roster's dock (that survivor's), the same sheet with the same rule — a tap
on a picture picks it.

**Bare hands hold the ball** (`paddles.hands.sticky`, 2026-09-24). A bare
catch is the Net's rule in the sim — the ball sits where it was caught and a
tap throws it at the speed it arrived with — so a throw is aimed and the
price is the time the horde keeps walking. The rig brings a held ball up
over the head in both hands (`render.paddle.shield.hands.hold`, the
throw-in), where this camera sees it clear of the helmet; a shield row's
held ball stays beside the helmet in one hand. `SIM_VERSION` 5: the
fingerprint plays every shield row, hands included.

**The live hero is the one renderer in the shell** (`render/hero.ts`,
`Between.onHero`, `View.hero`, 2026-09-24). A survivor's page hands the app
the canvas its plate is, and every frame the rig — wearing that row, with
the pack and the shield equipped and the waiting ball held up — is rendered
through the studio's body lens on a camera that sees one layer
(`HERO_LAYER`: the rig, the balls, the lights) into a scissored corner of
the game's canvas, and copied onto the page's canvas in the same task,
before the frame's own render paints the corner over. Under a pushed page
the scene is not otherwise rendered, so the pass is the frame's whole cost.
Three rules keep it honest: the key's shadow fit runs for the game camera
alone (a box fitted to the hero's frustum would be wrong for the next
frame); the rig is shown for the pass and hidden again, since the chrome is
off under a screen; and the plate is registered before the page is mounted,
so the hero ends when a plate that HAS been in the document leaves it
(`seen`), never on the frame before it arrives. The board under the page
wears the page's row meanwhile and goes back to the run's after. A portrait
sits under the canvas for the frames before the first lands, and for a
stage that cannot draw.
