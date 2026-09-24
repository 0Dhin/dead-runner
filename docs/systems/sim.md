---
kind: system
title: The sim
status: current
updated: 2026-09-24
source:
  - src/sim/sim.ts
  - src/sim/types.ts
  - src/sim/exact.ts
  - src/sim/prng.ts
  - src/sim/grid.ts
  - src/sim/collision.ts
  - src/sim/replay.ts
  - src/sim/version.ts
  - src/sim/autopilot.ts
  - src/sim/human.ts
  - src/config/board.ts
---

# The sim

`src/sim/` is the game: one board at a time, headless, fixed-step at
`sim.hz`, allocation-free after construction, and deterministic from
(seed, input log) on every JavaScript engine. It never imports three and
never reads a clock. Render and audio read its fields and its event ring;
nothing writes back. The night, the run and the profile are the
[meta's](run.md) — the sim has no idea a night exists.

## The shape

| Module | Owns |
|---|---|
| `sim.ts` | `Sim`: the tick, the paddle box, the balls, the horde, drops, corpses, events, `stats` |
| `types.ts` | `Ledger`, `SimInput`, `Ball`, `Zombie`, `Drop`, `Corpse`, `SimEvent`, `Phase` |
| `exact.ts` | `dsin`, `dcos`, `dhypot`, `powi`, `snapTarget` — the maths every engine agrees on |
| `prng.ts` | `Prng` (mulberry32): a stream per board, a stream per body |
| `grid.ts` | the uniform grid over the arena and its corridor, for candidate bodies |
| `collision.ts` | swept circle against circle, segment, box and the walls; a gap in a wall |
| `replay.ts` | `Recorder`, `Player`, `replay`, `encodeFrames`/`decodeFrames`, `BoardLog`, `rebuild`, `hashSim` |
| `version.ts` | `SIM_VERSION` |
| `autopilot.ts`, `human.ts` | the two reference players; not sim code |

**One owner at a time.** `Ledger` (lives, score, pips, the ball, shield and
survivor rows, `RunMods`, a carried drop) is the [run's](run.md) between
boards and the sim's while one is played: `startBoard(enc, ledger)` takes
it, the run reads it back at the end, and neither reaches into the other
meanwhile. `Sim.stats` is THIS board's tally, cleared at every opening.
`Phase` is a board's (`ready`, `playing`, `cleared`, `over`); dawn is the
run's outcome, not a phase.

**A row is copied, never named.** `startBoard` copies the ball row onto
`Sim.ball`, the shield row onto `Sim.paddle` and `Sim.active`, the
survivor's verb onto `Sim.survivor`, and the run's bag (`RunMods`) into each
as multipliers — see [balls](balls.md), [shields](shields.md),
[survivors](survivors.md). From then on a contact reads numbers.

**Events are a pooled ring** (`events[0..eventCount)`, `EVENT_POOL` deep),
valid until the next `step`; a flood drops the tail. `SimEvent.value` is
per kind (`types.ts` says which).

## The tick

`step(input)`, in this order:

1. `begin` — every position copied to `px/py` (the renderer interpolates).
   A finished board only counts ticks.
2. The Gate's width follows `streak` (`unfold`), eased at its rate.
3. `updatePaddle` — the pointer target snapped to the drag's grid, or the
   key direction; clamped to the walls; the row's `top` and, on a heavy
   row, its `lag` with early braking (`v²/2a` plus half a tick). Frozen
   while the bearer is down after a dive. `syncBox` once, so the ball's
   sweep, the horde's blocking and the drop catch see ONE box.
4. A tap goes to `launch` first; with nothing waiting it is the active's
   `pulse`. A respawn that is due serves.
5. `spawnDue` — a siege's `feedNext`, freed slots re-armed from the queue,
   bodies whose tick has come walk on ([horde](horde.md)).
6. `moveZombies`, the grid, `pull` (the Void), `alarmPull` (the wreck),
   `separate`, `blockAtHazards`, `blockAtPaddle`, `breachCheck`, the grid
   again.
7. `updateBalls` — the attached ball glued, every other swept (below).
8. `startle`, `burn`, `updateDrops`, `updateModifiers` (pierce expiry, an
   active's recharge), `updateThreat`, `resolveOutcome`.

`resolveOutcome` clears a board when `remaining()` is zero — nothing alive,
pending or queued — and never on a fed board; stars are 3 with nothing
through, 2 with no life lost, else 1, and the clear bonus lands through
`award`. Every point goes through `award`, which applies the board's
`scoreMult` and rounds.

## The paddle box and the horde

The paddle is SOLID to the horde and the breach line is below it: a body
is blocked, slides along, and leaves only by crossing `breach.y`. The push
is one-way; the paddle never yields.

- `outOfBox(z, box, keepClear)` is the ONE rule a body leaves a box by:
  a broad reject; a centre inside leaves by the nearest face; a centre
  outside is pushed out along the line from the nearest point (which
  rounds the corners as the ball's sweep does). `keepClear` is the paddle's
  alone: a body it shoves must never be parked where `clampX` would put it
  straight back (`fitsX`), so it goes up or down the lane instead
  (`offPaddleAlongLane`). A hazard bar calls it with `false`.
- `blockAtPaddle` runs after `separate` (which can shove a body through the
  bar) and before `breachCheck` (a body held this tick cannot also cross).
  A held body slides at the row's `slide` toward the end WITH ROOM, never
  into a corner, and a row with `contact` owes it damage per second, spent
  a whole point at a time through `damage()`. Skipped while the bearer is
  down after a dive.
- `blockAtHazards`: a block pushes radially by a fraction of the overlap;
  a bar is `outOfBox` plus the slide, and it also moves the body's `tx`
  AND `lane` past the open end — rubble changes a walker's mind.
- `breach` costs a pip, or at zero pips a life and the pips refill; the
  fallen through the line is `stats.fallen` 2.

## The ball

- **Attached.** `stickToPaddle` is the only place a waiting ball is
  positioned: at `hold` of the half-width, a `NUDGE` clear of the top
  (tangent was a coin toss in doubles and flung the launch sideways).
  `serve` takes the first free slot with `ballKind`; `launch` glues the ball
  to this tick's paddle first, then a fresh serve leaves at the row's
  `speed` within `ball.launchSpread`, and a HELD ball (`holdSpeed` > 0)
  leaves by the offset rule at the speed it arrived with.
- **`moveBall`.** First the overlaps a sweep cannot see: the paddle slid into
  the ball (`ejectFromPaddle`, per panel when the row has a `hole`), a
  hazard a split bore a child inside. Then up to `sim.maxContactsPerStep`
  swept contacts in time order: the walls (an open gap reports no hit),
  the paddle (only a descending ball above `paddle.y`; two panels on a
  Frame), the blocks and bars, and the grid's candidate bodies — a body hit
  this step is skipped, and a piercing ball skips one it hurt within the
  guard. A wall reflects (or a Rift's side wall is a door), and a hit on a
  boarded gap knocks a plank off `gapHp`; a hazard reflects and says which
  (`hazard`, an alarmed wreck wails); the paddle's top is `paddleBounce`
  and its sides reflect; a body is `zombieContact`, then a reflect unless
  piercing or a plough through a kill. `charge` counts distance flown.
- **`paddleBounce`** is the rule that makes it breakout: the offset −1..1
  is the angle at the row's `maxAngle`, bent by `english` on a moving bar
  (never over `paddle.maxReturn`); the speed gains `gain` × the ball row's
  `gain`, under the row's `cap` × the shield's `ceiling`; `streak` grows
  and `flightKills` resets. A sticky row holds it instead.
- **`reflect`** mirrors about the normal, nudges, then `minVertical` keeps
  `|vy|` above `ball.minVertical` of the speed — every path that sets a
  velocity goes through it, a multi-ball split included.
- **The dive** is checked last: a ball whose centre crossed the top plane
  this tick (read off `py`) past an end by at most `survivor.reach`, the
  bar moving toward it at `survivor.speed`, is put on the plane and caught
  at the edge; the bearer is down for `downTicks`.
- **Lost** below `ball.loseY` or out through an open gap: the rally ends;
  with no ball left, a life (or `overEdge` on a place's open drop — the
  rally, not a life) and a respawn after `ball.respawn`.

## Damage, kills and the corpse ring

`zombieContact` opens an armed pierce window, spends a blast if one is
held (area damage, and it returns), else lands the row's hit by kind
(`vs`) plus a Comet's charge, with the row's chill and fire, through
`damage()`; a kill releases an Arc and a Frost's shatter. `damage()` takes
hp, staggers (not on an arc's hop; longer on a chilled body), shoves
through the decaying `kx/ky` channel bounded by `horde.knockMax`, scores a
hit, and near an open edge turns the shove into a `fall`. `kill()` lays a
`Corpse` in the ring (`pools.corpses`, `corpseHead` wraps, `gen` bumps so
the renderer sees a new body), marks it `burned` or `taken`, counts
`flightKills`, pays the row's score and rolls a drop — never for a fire's
kill. `fall()` is a kill with `fallScore` of the points and a corpse past
the wall. A corpse is the sim's truth about where a body fell and nothing
more: it never changes a rebound.

**Drops.** `rollDrop` checks `dropReadyAt` BEFORE spending a number, so a
refused roll shifts nothing; `dropAt` puts a kind in the air at the
ceiling at most; `updateDrops` catches on the box. Pierce is granted ARMED
and opens at the first body (`grantPierce`/`openPierce`); blast is a
charge to `drops.blastMax`; multi splits every ball in flight from a
snapshot of slots (`splitSrc`), never a child it just made.

## Determinism

- **Streams.** The board's `rng` is seeded from the run seed and the
  encounter seed; every body carries its own `Prng`, seeded off the board
  and its index in schedule order (`qN`), so a body's decisions never
  depend on how many were alive — see [horde](horde.md).
- **Every engine computes alike.** No `Math.sin/cos/hypot/pow` in the sim:
  `dsin`, `dcos`, `dhypot`, `powi` are `+ − × ÷` and `sqrt` (fdlibm's
  kernels). The autopilot may use `Math`; it makes inputs and the log holds
  them. `npm run engines` proves V8 and JavaScriptCore agree
  ([instrument](../instruments/engines.md)).
- **The drag is on a grid.** `snapTarget` holds a pointer target to
  `TARGET_STEPS` a unit; `Recorder` logs the snapped value and only ticks
  where the input changed; `encodeFrames` writes a log as bytes
  (`LOG_FORMAT`, a flag byte with the tick gap folded in, a zigzag varint
  for the target), `decodeFrames` answers null for anything else.
- **`hashSim`** is FNV-1a over float BITS: tick, score, lives, pips, phase,
  the board's seed, the stream, the paddle's x, width and carried pace,
  every live ball, the queue and the waves, every live body's fields and
  stream, drops, threat, the rally, the pierce and blast state, the drop
  floor, the dive, the alarm, the fallen's fate.
- **A board in progress is a `BoardLog`** (the tick it opened at, the
  ledger it opened with, the frames, its tick and hash); `rebuild` sets the
  clock BEFORE opening (the horde is scheduled off it), plays the log and
  refuses a hash that disagrees. A log past `MAX_BOARD_TICKS` is refused
  unplayed — a server reads logs from anyone.
- **`SIM_VERSION`** is bumped by hand whenever the sim or a table it reads
  plays differently; `test/version.test.ts` fingerprints the Lodge on every
  ball, shield and survivor row and fails until the new number is recorded.
  The [standings](standings.md) refuse another version's run.

## The reference players

- **`autopilot`** never misses. It predicts the landing with the wall
  bounces folded (the wrap on a Rift), aims the catch at the MOST ADVANCED
  body it can reach within the row's angle — never through an open wall,
  never into a Frame's dead cone, and along the panel when the wall clamps
  the bar — serves a held ball at once and taps an active when a body is
  about to lean on the bar. Tests prove boards clearable with it and
  `scripts/smoke.mjs` plays nights on it; a test may never lean on it
  playing badly.
- **`createHuman`** is the reference that CAN miss: the autopilot's catches
  under `HUMAN`'s limits — a reaction after every change of course, a
  landing misjudged by speed and distance and re-planned on a clock, a
  thumb with a top speed, a little aim error, and every error larger in
  the dark by the ball's `light`. Seeded, so an instrument run repeats.
  It is what prices a row ([counters](../instruments/counters.md)).

## The rules it keeps

- The sim never imports three, and `test/*` imports only the sim and meta.
- Deterministic from (seed, log): `test/replay.test.ts`, `test/exact.test.ts`,
  `npm run engines`.
- The paddle is solid, never yields, and no board deadlocks: every row's
  `slide` > 0 and no width stack seals the lane — `test/horde.test.ts`,
  `test/paddles.test.ts`.
- The ball collides only with live, arcade-owned hitboxes; corpses and
  effects never change a rebound; `ball.r` is the hit shape for every row.
- No physics from render dt; the loop accumulates and steps `sim.dt`.
- A timed window opens on the first body, never at the opening.
- The version moves with the play: `test/version.test.ts`.

## See also

- Decisions: [never imports three](../decisions/2026-09-13-the-sim-never-imports-three.md) ·
  [solid to the horde](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md) ·
  [a window opens on the first body](../decisions/2026-09-15-a-timed-window-opens-on-the-first-body.md) ·
  [the autopilot defends the line](../decisions/2026-09-16-the-autopilot-defends-the-line.md) ·
  [the box rule is written once](../decisions/2026-09-20-the-box-rule-is-written-once.md) ·
  [every engine computes alike](../decisions/2026-09-23-every-engine-computes-alike.md) ·
  [the sim has a version](../decisions/2026-09-23-the-sim-has-a-version.md) ·
  [parity on the reference that can miss](../decisions/2026-09-24-parity-is-measured-on-the-reference-that-can-miss.md)
- Instruments: [levels](../instruments/levels.md) · [counters](../instruments/counters.md) ·
  [engines](../instruments/engines.md) · [smoke](../instruments/smoke.md)
- Log: [2026-09-13](../log/2026-09-13-the-paddle-goes-solid.md) ·
  [2026-09-20](../log/2026-09-20-burn-and-the-sims-housekeeping.md) ·
  [2026-09-23](../log/2026-09-23-every-engine-alike-and-the-version.md) ·
  [2026-09-24](../log/2026-09-24-the-counters-pass.md)
- Neighbours: [horde](horde.md) · [balls](balls.md) · [shields](shields.md) ·
  [survivors](survivors.md) · [night and board](night-and-board.md) ·
  [lodge and siege](lodge-and-siege.md) · [stash and fallen](stash-and-fallen.md)
