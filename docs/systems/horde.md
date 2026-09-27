---
kind: system
title: The horde
status: current
updated: 2026-09-26
verified: d19aaf45d5
source:
  - src/config/zombies.ts#ZOMBIES
  - src/config/zombies.ts#HORDE
  - src/sim/sim.ts#Sim.decide
  - src/sim/sim.ts#Sim.moveZombies
  - src/sim/sim.ts#Sim.separate
  - src/sim/sim.ts#Sim.breachCheck
  - src/sim/sim.ts#Sim.scheduleHorde
  - src/sim/sim.ts#Sim.spawnDue
---

# The horde

The horde is bodies, each walking its own walk. There is no formation:
every body owns its position, pace, drift target, hold line and breach
commit, and carries its own `Prng`. Bodies are solid to each other, the
paddle and the board's hazards, and to nothing else. A body's life is four
silhouettes: WALK IN from beyond the ceiling, HOLD and mill, PRESS for the
line, COMMIT and drive across it.

## The shape

- **Four kinds, one table** (`CONFIG.zombies`, `ZombieDef`, keyed by
  `ZOMBIE_TYPES`): the walker (the mass), the runner (fast, arcs in,
  flinches), the brute (heavy, holds near the front, the crowd parts round
  it), the warden (comes on behind a shield; a blow on its face rings off).
  A row is the sim's numbers plus the bestiary's words and the look —
  plan, skin, outfits and wear — the [renderer](render-bodies.md) reads; the
  sim never reads the look. A new body is a new row.
- **One body** (`Zombie` in `types.ts`): `pending`, `alive`, `breached`,
  `fallen`; position, `hp`, forward `vy` and lateral `vx`; `tx` (the x it
  drifts to) and `lane`; its own `pace`; the hold state; the shove `kx/ky`
  and the stagger; the chill and the fire; `wave`; its `rng`.
- **The schedule is a queue.** `scheduleHorde` turns the encounter's
  waves into entries sorted by the tick they walk on, bands across the
  width in golden-ratio order so neighbours in time are never neighbours
  in space. The first `pools.zombies` are armed into slots and the rest
  wait; a freed slot is re-armed no sooner than `rearmTicks` later, so the
  corpse is drawn once before the block is a new body. The live pool caps
  the crowd, never the board (`board.maxTotal` caps the ring). A body's
  stream is seeded off its index in schedule order, so a board that fits
  the pool is byte for byte the board it was before the queue.

## How a body moves

- **`decide`** on its own clock: stand or walk, a drift target near its
  lane pulled toward the paddle by `track` (plus the Beacon's `lure`), a
  possible flip of its arc, and while holding a chance to give up. Intent,
  never pathfinding.
- **Hold → press → commit.** Reaching its `holdY` starts a clock; it
  presses when it rolls to or when the clock runs out — the guarantee a
  board cannot stall. A body alight never holds. Within `breach.commitAt`
  of the line it gathers (`commitWindup`) and crosses at `commitSpeed`;
  `threat` pins to 1 the moment anything commits.
- **Forward** eases toward what it wants; **lateral** steers at `tx` plus
  its own `orbit`, clamped by `drift`; the shove is added and decays.
- **`separate`** resolves overlapping pairs in id order, split by the
  inverse of their masses — a brute is a moving wall.
- **`clampX`** holds a body at the wall unless the side is open to it (a
  gap or a trip, `bodyOpen`), where a centre over the edge FALLS (`fall`:
  a kill for `fallScore` of the points). A shove near an open edge falls
  too.
- **Minds moved by the board**: the Void's `pull` (to the ball's surface
  and no further), the wreck's `alarmPull` (uncommitted bodies drawn to
  the car), a hazard bar's open end. None spends a stream.
- **The guard** (`ZombieDef.guard`, `Zombie.guard`): a warden's shield. A
  ball whose contact normal points down the lane by at least the row's
  `cone` lands on it, and `Sim.chip` spends the hit's damage from the
  guard, staggers and shoves the body as a hit would, pays a hit's points
  and says `guard` with what is left — 0 is the shield gone. The cold and
  the fire still touch; a blast, an arc, a fire and a bar that hurts go
  through `damage` and never ask. From the flank or behind, a full hit.
  Hashed, since it is replay state
  ([decision](../decisions/2026-09-26-the-warden-is-a-kind-of-direction.md)).
- **`startle`**: a ball passing near gives a small cower; the ball never
  learns.

## The fallen

A TURNED fallen — a lost night's bearer whose nights holding out have run
out, never one still holding out and never a machine, which never turns —
is appended to their layer's board as ONE walker, LAST (`WaveDef.fallen`,
`Run.board`), so every other body keeps its stream: tougher by
`stash.fallen.hp`, and its ending is `stats.fallen` — 1 put down or over
the edge, 2 through the line. Both are in the hash; the rest is
[stash and fallen](stash-and-fallen.md).

## The siege

A fed board never resolves: `feedNext` asks for the next wave whenever
fewer than `siege.feedAt` bodies are pending or queued, chained after the
last entry tick so waves never stack; `onWave` climbs `scoreMult` and
relights the pips every `rest.every` ([lodge and siege](lodge-and-siege.md)).

## The rules it keeps

- No formation; every body its own stream — `test/horde.test.ts`.
- Every holding body gives up within its own clock; a horde left alone
  ends the board — `test/horde.test.ts`.
- No live body below the line or inside the paddle; no row under the
  widest perk stack seals the lane, even in a corner — `test/horde.test.ts`.
- A streaming shape exceeds the pool — `test/park.test.ts`.
- The lane is never sealed for the widest body, and a hazard board always
  ends — `test/hazard.test.ts`.
- A difficulty is zombies only — [difficulty and dread](difficulty-and-dread.md).
- A blow on the face of a guarded body spends the guard and hurts nothing;
  from the flank or behind it lands; a hit for the whole guard breaks it in
  one; a blast passes; the guard hashes — `test/guard.test.ts`.

## See also

- Decisions: [solid to the horde](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md) ·
  [hp is the difficulty, pace is the length](../decisions/2026-09-18-a-difficulty-is-zombies.md) ·
  [the fourth kind is defined by the ball's direction](../decisions/2026-09-26-the-warden-is-a-kind-of-direction.md) ·
  [the box rule is written once](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md)
- Measurements: [levels bands](../measurements/levels-bands.md)
- Log: [2026-09-13](../log/2026-09-13-the-paddle-goes-solid.md) ·
  [2026-09-19](../log/2026-09-19-the-hordes-hp-and-pace.md)
- Neighbours: [the sim](sim.md) · [night and board](night-and-board.md) ·
  [render bodies](render-bodies.md)
