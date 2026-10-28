---
kind: system
title: The sim
status: current
updated: 2026-10-27
verified: d3ffe3e1f2
source:
  - src/sim/sim.ts
  - src/sim/types.ts
  - src/sim/exact.ts
  - src/sim/prng.ts
  - src/sim/grid.ts
  - src/sim/collision.ts
  - src/sim/throw.ts
  - src/sim/aim.ts
  - src/sim/replay.ts
  - src/sim/version.ts
  - src/sim/autopilot.ts
  - src/sim/human.ts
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
| `sim.ts` | `Sim`: the tick, the paddle box, the balls, the horde, drops, corpses, events, `stats`; `nextInBag` |
| `types.ts` | `Ledger`, `SimInput`, `Ball`, `Zombie`, `Drop`, `Corpse`, `SimEvent`, `Phase` |
| `exact.ts` | `dsin`, `dcos`, `dhypot`, `powi`, `snapTarget` — the maths every engine agrees on |
| `prng.ts` | `Prng` (mulberry32; `pick` is one of a list): a stream per board, a stream per body |
| `grid.ts` | the uniform grid over the arena and its corridor |
| `collision.ts` | swept circle against circle, segment, box and the walls; a gap in a wall |
| `throw.ts` | the throw and the rebound as pure functions: `seatX`/`seatY`, `launchVelocity`, `reflect`, `floorVertical`, `NUDGE` |
| `aim.ts` | `tracePath`: a waiting ball's throw traced through the sim's own sweeps, for the guide; reads, never writes |
| `replay.ts` | `Recorder`, `Player`, `encodeFrames`/`decodeFrames`, `BoardLog`, `rebuild`, `hashSim` |
| `version.ts` | `SIM_VERSION` |
| `autopilot.ts`, `human.ts` | the two reference players; not sim code |

- **One owner at a time.** `Ledger` (lives, score, pips, the rows,
  `RunMods`, a carried drop, the bag) is the run's between boards and the sim's
  while one is played: `startBoard(enc, ledger)` takes it, the run reads it
  back at the end. `Sim.stats` is this board's tally, and `stats.byBall`
  the same tally by the ball it fell to: the ball in play, or for a fire's
  kill the ball whose fire it is (`fireKind`), with `played` set once that
  ball is served; `award(points, kind)` credits both. `Phase` is a
  board's (`ready`, `playing`, `cleared`, `over`); dawn is the run's.
- **A row is copied, never named.** `startBoard` copies the ball row in
  play onto `Sim.ball` (`useBall`, which a loss or a switch calls again for
  another of the bag's), the shield row onto `Sim.paddle` and `Sim.active`, the
  numbers of the role's verb, when it is a sim's, onto `Sim.verb`
  (`Ledger.role`, never a person), and `RunMods` — the role's, the perks',
  the marks' and the traits' — into each as multipliers ([balls](balls.md), [shields](shields.md),
  [survivors](survivors.md)). A ball from a bag plays under its own kind's
  mods (`bag.mods[kind]`), the opening ball among them.
- **Events are a pooled ring** (`EVENT_POOL` deep), valid until the next
  `step`; a flood drops the tail. `SimEvent.value` is per kind.

## The tick

`step(input)`, in this order:

1. `begin` — positions copied to `px/py` for the renderer.
2. The Gate's width follows `streak` (`unfold`).
3. `updatePaddle` — the target snapped to the drag's grid, clamped, the
   row's `top` and `lag` (early braking, `v²/2a` plus half a tick); frozen
   while the bearer is down. `swingOn` reads the swing, the bar's travel
   over its trail of `paddle.swing.ticks` places. `syncBox` once, so the
   ball, the horde and the drop catch see ONE box.
4. The switch (`SimInput.swap`: the HUD's ball, or S / ↓) puts in the next
   ball the bag holds (`swapBall`, on the press and not while held), only
   while the ball waits to be served (`waits`): a sticky catch
   (`holdSpeed` > 0) is the rally, not a serve. Then a tap goes to `launch`
   first, and with nothing waiting it is the active's `pulse`.
5. `spawnDue` — a siege's feed, freed slots re-armed, bodies walking on.
6. `moveZombies`, `pull`, `alarmPull`, `separate`, `blockAtHazards`,
   `blockAtPaddle`, `breachCheck` ([horde](horde.md)).
7. `updateBalls`.
8. `startle`, `burn`, `updateDrops`, `updateModifiers`, `updateThreat`,
   `resolveOutcome`.

`resolveOutcome` clears a board when `remaining()` is zero — nothing
alive, pending or queued — and never on a fed board. Stars are 3 with
nothing through, 2 with no life lost, else 1. Every point goes through
`award`, which applies the board's `scoreMult`.

## The paddle box

The paddle is solid to the horde and the breach line is below it; the push
is one-way and the paddle never yields.

- `outOfBox(z, box, keepClear)` is the one rule a body leaves a box by: a
  broad reject, the nearest face for a centre inside, the line from the
  nearest point for one outside. `keepClear` is the paddle's alone: a body
  it shoves is never parked where `clampX` would put it back (`fitsX`), so
  it goes along the lane instead (`offPaddleAlongLane`).
- `blockAtPaddle` runs after `separate` (which can shove a body through the
  bar) and before `breachCheck`. A held body slides at the row's `slide`
  toward the end WITH ROOM; a row with `contact` spends it a whole point at
  a time through `damage()`; the Brawler's bash, when ready, shoves every
  body held that tick ([survivors](survivors.md)). The bash and the Ram's
  pulse share one `shove`: the knockback channel bounded by `knockMax`, a
  stagger and a hit's event, nothing hurt.
- A hazard bar is `outOfBox` plus the slide, and also moves the body's `tx`
  and `lane` past its open end.
- `breach` costs a pip, or at zero pips a life and the pips refill.

## The ball

- **Attached.** `stickToPaddle` is the only place a waiting ball is
  positioned, by the seat rule (`seatX`, `seatY`), a `NUDGE` clear of the
  top (tangent flings the launch sideways). `launch` glues the ball to this
  tick's paddle first, and its velocity is `launchVelocity`: a HELD ball
  (`holdSpeed` > 0) leaves by the offset rule at the speed it arrived and
  draws nothing; a fresh serve draws its spread from the stream.
- **`throws`** is what a tap would throw now, without throwing: every
  waiting ball in `launch`'s order and by its rule, a serve's spread drawn
  from a copy of the stream (`peek`), so nothing is spent and nothing is
  hashed. The guide reads it ([ball and vfx](render-ball-and-vfx.md)), and
  `tracePath` (`aim.ts`) traces it through the same sweeps `moveBall` runs,
  to the first body standing in it.
- **`moveBall`.** First the overlaps a sweep cannot see (`ejectFromPaddle`,
  per panel on a Frame; a hazard a split bore a child inside), then up to
  `sim.maxContactsPerStep` swept contacts in time order: walls
  (`wallHit`: an open gap reports no hit, a boarded one, `boardedAt`, loses
  a plank; the Rift's door is `riftAt`, `riftX`), the paddle (`paddleHit`:
  a descending ball above `paddle.y` only), blocks and bars (`solidHit`,
  `hazard`), and the grid's bodies — one hit a body a step, and a piercing
  ball skips one it hurt within the guard. Those sweeps are public and read
  only, so the guide's trace meets the walls the ball meets.
- **`paddleBounce`** is the rule that makes it breakout: the offset is the
  angle at the row's `maxAngle`, bent by the swing over `still` at the
  row's english (never over `paddle.maxReturn`) with a `cut` event after
  the `paddle` one; the speed gains under the cap × the shield's `ceiling`;
  `streak` grows and `flightKills` resets. A sticky row holds it, and a held
  serve takes no english ([shields](shields.md)).
- **`reflect`** (`throw.ts`) keeps `|vy|` above `ball.minVertical` of the
  speed (`floorVertical`), and every path that sets a velocity goes
  through it.
- **The dive** is checked last ([survivors](survivors.md)).
- **Lost** below `ball.loseY` or through an open gap: the rally ends; with
  no ball left, the ball in play is spent from the bag (`spendBall`; the
  next is `nextInBag`, [stash](stash-and-fallen.md)) and a life lost — or
  `overEdge` on a place's open drop, the rally and the ball and not a life.
- **What the HUD reads**: `switchable` (a bag, the ball waiting, another to
  switch to) and `holdsOwn` (the bag holds a ball of its own, in play or
  carried; with only the Standard there is nothing to show).

## Damage, kills and corpses

`zombieContact` opens an armed pierce window, spends a blast if one is
held, else lands the row's hit through `damage()` with its verbs
([balls](balls.md)) — unless the body's GUARD takes it: a contact normal
pointing down the lane by the row's cone is a blow on a warden's shield,
and `chip` spends the guard, rocks the body and hurts nothing
([horde](horde.md)). `damage()` takes hp, staggers, shoves through the
decaying `kx/ky` bounded by `horde.knockMax`, and near an open edge turns
the shove into a `fall`. `kill()` lays a `Corpse` in the ring (`gen` bumps
so the renderer sees a new body), pays the row's score and rolls a drop —
never for a fire's kill. On a pull row the Void takes what it puts down
(`Corpse.taken`, the kill event's value 3), but a kill by a fire still
burning after a switch to the Void is the fire's. A corpse never changes a
rebound.

**Drops.** `rollDrop` checks the floor BEFORE spending a number, so a
refused roll shifts nothing. Pierce is granted armed and opens at the
first body; blast is a charge; multi splits every ball in flight from a
snapshot of slots (`splitSrc`), never a child it just made.

## Determinism

- **Streams.** Every body carries its own `Prng`, seeded off the board and
  its index in schedule order (`qN`), so its decisions never depend on how
  many were alive.
- **Every engine computes alike.** No `Math.sin/cos/hypot/pow` in the sim;
  the autopilot may use `Math`, since the log holds what it made
  ([engines](../instruments/engines.md)).
- **The drag is on a grid** (`snapTarget`, `TARGET_STEPS` a unit), and a
  log travels as bytes (`encodeFrames`, `LOG_FORMAT`: a frame with the
  switch held carries its move in a byte of its own); `decodeFrames`
  answers null for anything else.
- **`hashSim`** is FNV-1a over float bits of every piece of replay state:
  the ledger, the paddle, its carried pace and its trail, the balls, the queue and the
  waves, every live body and its stream, drops, threat, the rally, the
  modifiers, the dive, the bash, the bag and the ball in play, the fire's
  and the chill's numbers (which outlive a switch), the alarm, the fallen's
  fate, every body's guard.
- **A board in progress is a `BoardLog`**; `rebuild` sets the clock BEFORE
  opening (the horde is scheduled off it), plays the log and refuses a
  hash that disagrees, and refuses unplayed a log past `MAX_BOARD_TICKS` —
  a server reads logs from anyone.
- **`SIM_VERSION`** is bumped by hand whenever the sim or a table it reads
  plays differently; `test/version.test.ts` folds every ball, shield and
  role, each row at its last mark and a bag spent into one fingerprint and
  fails until the new one is recorded, and the [standings](standings.md)
  refuse another version's run.

## The reference players

- **`autopilot`** never misses. It aims the catch at the MOST ADVANCED
  body it can reach — never through an open wall, never into a Frame's dead
  cone — serves a held ball at once and taps an active when a body is about
  to lean on the bar. Asked to (`swings`), it swings for what the offset
  cannot reach: a `Plan` of where the bar meets the ball and at what pace,
  waited for under the ball, then a run-up of the swing's window and a heavy
  row's lag led by what that row trails (`trailOf`) — kept once under way.
  Never by default: swinging makes it chaotic
  ([english](../measurements/english.md)). A test may never lean on it
  playing badly.
- **`createHuman`** is the reference that CAN miss: the autopilot's
  catches under `HUMAN`'s limits (reaction, a misjudged landing, a thumb's
  top speed, aim, the dark, and asked to swing, a swing's pace and timing),
  seeded. It is what prices a row ([counters](../instruments/counters.md)).

## The rules it keeps

- The sim never imports three; tests import only the sim and the meta.
- Deterministic from (seed, log): `test/replay.test.ts`,
  `test/exact.test.ts`, `npm run engines`.
- No board deadlocks: every row's `slide` > 0, no width stack seals the
  lane — `test/horde.test.ts`, `test/paddles.test.ts`.
- The ball collides only with live, arcade-owned hitboxes; `ball.r` is the
  hit shape for every row.
- No physics from render dt.
- A timed window opens on the first body.
- What a waiting ball's guide reads is the launch a tap makes, bit for bit,
  and its trace is the flight — `test/aim.test.ts`.

## See also

- Decisions: [never imports three](../decisions/2026-09-13-the-sim-never-imports-three.md) ·
  [solid to the horde](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md) ·
  [a window opens on the first body](../decisions/2026-09-15-a-timed-window-opens-on-the-first-body.md) ·
  [the autopilot defends the line](../decisions/2026-09-16-the-autopilot-defends-the-line.md) ·
  [the box rule is written once](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md) ·
  [every engine computes alike](../decisions/2026-09-13-the-sim-never-imports-three.md) ·
  [the sim has a version](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md) ·
  [parity on the reference that can miss](../decisions/2026-09-24-a-reference-that-can-miss.md) ·
  [every catch can be swung](../decisions/2026-09-26-every-catch-can-be-swung.md)
- Instruments: [levels](../instruments/levels.md) · [counters](../instruments/counters.md) ·
  [engines](../instruments/engines.md) · [smoke](../instruments/smoke.md)
- Log: [2026-09-13](../log/2026-09-13-the-paddle-goes-solid.md) ·
  [2026-09-20](../log/2026-09-20-burn-and-the-sims-housekeeping.md) ·
  [2026-09-23](../log/2026-09-23-standings.md) ·
  [2026-09-24](../log/2026-09-24-the-counters-pass.md) ·
  [2026-09-26](../log/2026-09-26-the-swing.md)
