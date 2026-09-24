---
kind: system
title: The horde
status: current
updated: 2026-09-24
source:
  - src/sim/sim.ts
  - src/sim/types.ts
  - src/config/zombies.ts
  - src/config/board.ts
  - src/config/stash.ts
---

# The horde

The horde is bodies, each walking its own walk. There is no formation and
no advance beat: every body owns its position, pace, drift target, hold
line and breach commit, and carries its own `Prng`. Bodies are solid to
each other and to the paddle and the board's hazards, and to nothing else
— a crowd queues and parts without ever touching the ball's rebound. A
body's life on the board is four silhouettes: WALK IN from beyond the
ceiling, HOLD and mill in the crowd, PRESS for the line, COMMIT and drive
across it.

## The shape

**Three kinds, one table** (`CONFIG.zombies`, `ZombieDef`): the walker
(the mass), the runner (fast, arcs in, flinches), the brute (heavy, holds
near the front, the crowd parts round it). A row is the sim's numbers —
`r`, `hp`, `speed`, `drift`, `idleFrac`, `decideMin/Max`, `spread`,
`track`, `mass`, `orbit`, `orbitFlip`, `holdNear/Far`, `pressChance`,
`holdSeconds`, `paceVary`, `stagger`, `knock`, `score` — plus the
bestiary's words, and the body plan and outfits the
[renderer](render-bodies.md) reads. `ZOMBIE_TYPES` is its key. A new body
is a new row.

**One body** (`Zombie` in `types.ts`): `pending` (scheduled, not yet on),
`alive`, `breached`, `fallen`; position and the tick's opening copy; `hp`;
forward `vy` and lateral `vx`; `tx` (the x it drifts to) and `lane` (the
lane it walked in through); `pace` (its own multiplier); `paused`,
`holdY`, `holdUntil`, `pressing`; `orbitSign`; `commitAt`; the shove
`kx/ky` and `staggerUntil`; `chillUntil`; the fire (`burnUntil`,
`burnAcc`, `burnGen`, `burnNext`); the pierce guard; `contact` owed to a
shield that hurts; `wave`; and its `rng`.

**The schedule is a queue.** `scheduleHorde` turns the encounter's
`waves` into entries — type, index in schedule order (`qN`), entry tick,
band across the width in golden-ratio order so neighbours in time are
never neighbours in space, wave, fallen — sorted by the tick they walk on
(`append`). The first pool's worth (`pools.zombies`) are ARMED into slots;
the rest wait behind them (`queued()`), and a slot whose body died,
breached or fell is re-armed with the next in line no sooner than
`rearmTicks` after it freed, so the corpse is drawn once before the block
is a new body. The live pool caps the CROWD, never the board:
`board.maxTotal` caps the ring. `total`, `queued()` and the last entry
tick are in the hash. A body's stream is seeded off the board and its
`qN`, so a board that fits the pool is byte for byte the board it was
before the queue, and a fed wave's bodies are new bodies with new streams.

**Arming** (`arm`): the row is copied, hp (the fallen's × `stash.fallen.hp`),
the lane jittered inside its band, a start `spawn.at` above the ceiling
with jitter, its own pace, a hold line drawn in the type's band, an orbit
sign, and a first decision `spawn.grace` after it enters.

## How a body moves

- **`decide`** on its own clock: stand or walk (`idleFrac`), the next
  decision in `decideMin..Max`, a drift target near its lane pulled a
  little toward the paddle by `track` — plus the Beacon's `lure` — a
  possible flip of its arc, and, while holding, a `pressChance` to give up
  holding. Intent, never pathfinding.
- **Hold.** Reaching its own `holdY` starts a clock of `holdSeconds`; it
  presses when it rolls to or when the clock runs out — the guarantee a
  board cannot stall. A body alight never holds.
- **Commit.** Within `breach.commitAt` of the line it commits: a
  `commitWindup` gather, then `commitSpeed` across. The telegraph is per
  body; `threat` pins to 1 the moment anything commits.
- **Forward** eases toward what it wants (`horde.speedEase`): nothing
  while stunned, holding or paused; the row's speed × its pace ×
  `pressBoost` while pressing; the commit speed after the windup; all of
  it × the chill's pace and the burn's panic.
- **Lateral** steers at `tx` plus its own `orbit`, clamped by the row's
  `drift`, scaled down while idle or committed, eased at `latEase`; the
  shove `kx/ky` is added and decays at `knockDecay`.
- **`separate`** resolves each overlapping pair along the line between
  them, a fraction per tick (`horde.separate`), split by the inverse of
  their masses — a brute is a moving wall. Pairs in id order, so it is
  deterministic though it reads what it moved.
- **`clampX`** holds a body at the wall — unless the side is open to it
  (an open gap, or a trip: `bodyOpen`), where a centre over the edge FALLS
  (`fall`: out of the fight, a corpse past the wall, `fallScore` of the
  points, `stats.falls`). A shove near an open edge falls too
  (`hazard.tripReach`, in `damage`).
- **Minds moved by the board.** The Void's `pull` draws a body toward a
  ball in flight, to its surface and no further, and sets `tx` to the
  ball's line; the wreck's `alarmPull` draws uncommitted bodies to the
  car and `stand`s them off it; a hazard bar moves `tx` and `lane` past
  its open end. None spends a stream.
- **`startle`**: a ball passing within `horde.nearRadius` gives a small
  cower through the knock channel, on a per-body cooldown; the ball never
  learns.
- **Damage and states** are the [sim's](sim.md): a hit staggers and shoves
  (never past `knockMax`), a chill slows every forward want and lengthens
  the stagger, a fire takes hp a whole point at a time on the burning
  body's own stream and panics it, an arc's hop jolts across the lane and
  never stops it.

## The fallen

A lost night leaves its bearer on the board where it fell, and the
[run](stash-and-fallen.md) appends them to that board's waves as ONE
walker, LAST (`WaveDef.fallen`, at `stash.fallen.at` across the middle of
the lane), so every other body keeps its stream. In the sim they are
`Zombie.fallen`: tougher by `stash.fallen.hp`, and their ending is
`stats.fallen` — 1 put down or over the edge (`fallenDown`: the fallen's
score on top of the walker's, the `fallen` event), 2 through the line
(the pack gone). Both are in the hash; the run reads the number.

## The siege

A board with a `feed` never resolves: `feedNext` asks the feed for the
next wave whenever fewer than `siege.feedAt` bodies are pending or
queued, chaining it after the last entry tick so waves never stack;
`onWave` says a wave when its first body walks on, climbs `scoreMult` and
relights the pips every `rest.every`. The waves themselves, the rate and
the climb are [lodge and siege](lodge-and-siege.md).

## The rules it keeps

- No formation; every body its own stream — `test/horde.test.ts` ("two
  bodies of one wave are never in the same place doing the same thing").
- Every body that holds gives up within its own clock; a horde left alone
  ends the board — `test/horde.test.ts`.
- No live body below the line, none inside the paddle; a blocked body
  works round; no row under the widest perk stack seals the lane, even in
  a corner — `test/horde.test.ts`.
- A streaming shape exceeds the pool (a siege that fits the pool is a big
  board) — `test/park.test.ts`.
- The lane is never sealed for the widest body, and a hazard board always
  ends — `test/hazard.test.ts`.
- A place's drop and trip: a ball down the steps costs the rally, a body
  over the edge is a kill — `test/park.test.ts`.
- What a difficulty is: zombies only (threat, budget, cap, streams, pace) —
  [difficulty and dread](difficulty-and-dread.md).

## See also

- Decisions: [solid to the horde](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md) ·
  [hp is the difficulty, pace is the length](../decisions/2026-09-19-hp-is-the-difficulty-pace-is-the-length.md) ·
  [the box rule is written once](../decisions/2026-09-20-the-box-rule-is-written-once.md)
- Measurements: [levels bands](../measurements/levels-bands.md)
- Log: [2026-09-13](../log/2026-09-13-the-paddle-goes-solid.md) ·
  [2026-09-19](../log/2026-09-19-the-hordes-hp-and-pace.md)
- Neighbours: [the sim](sim.md) · [night and board](night-and-board.md) ·
  [stash and fallen](stash-and-fallen.md) · [render bodies](render-bodies.md)
