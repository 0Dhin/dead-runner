---
kind: log
title: The horde's hp and pace (2026-09-19)
status: current
updated: 2026-09-24
date: 2026-09-19
source:
  - src/config/zombies.ts
  - src/config/drops.ts
  - src/sim/sim.ts
---

# The horde's hp and pace (2026-09-19)

"The game is too easy", in a number: Street Hard cleared all ten levels
for three lives across the night, and the Park cleared all ten for none.

**HP is the difficulty.** The walker went to 2 hits and the brute to 4
(the runner stayed at 1). Measured with the reference over every level of
both places, Street Hard went from clearing all ten at 0.3 lives to losing
three of them at 1.0.

**Pace is the length, and it gives difficulty back.** The breach line is
where lives go, so a slower body arrives later and breaches less: at −40 %
the same boards ran 62 → 73 s and every one of those three losses turned
back into a clear. The walker and the brute came down 25 %, the most that
leaves the board's opening alone (first contact 6–16 s → 7–18 s; the wait
while the horde walks in is dead air), and the RUNNER was untouched — a
slow mass with fast things in it is the read, and the runner is what the
lives are spent on now. `drift` and `orbit` came down with the pace, for
the reason of 2026-09-13: a walker whose sideways travel keeps its old cap
against a slower forward one slides left and right.

**What moved with it.** A blast does 4, because the brute's page lists it
as an answer and one that leaves it standing on one hp is not one. The
difficulty budgets, which had been buying half again as much work, came
down ([difficulty](../systems/difficulty-and-dread.md)). Drops gained a
FLOOR of six seconds between two (`drops.floor`), checked before the roll
so a refused kill spends no number: the roll is per kill and a board's
length is not, so the Park on Hard had been dropping 31 a board, fifteen
of them multi-balls, and spending its whole length at the ball cap —
more bodies buying more balls to kill them with. A flat cut starved the
street and a per-board normalisation was worse; the floor halves what a
board gives up at the shipped tuning and the budgets carry the other half.

**A latent deadlock surfaced.** With the paddle's end against a wall, a
body pinned in that corner was pushed to `x0 − r`, outside the arena, and
`clampX` put it straight back inside the bar — drawn through it, alive and
stuck until it died. Latent since the paddle became solid; surfaced now
because a body that used to die on contact lives long enough to be
pinned. `fitsX` asks whether the push-out would survive `clampX` and
`offPaddleAlongLane` sends the body up or down the lane instead, written
as the exact inverse of `clampX`'s branches so an open wall stays honest.

Decision: [hp is the difficulty, pace is the length](../decisions/2026-09-19-hp-is-the-difficulty-pace-is-the-length.md).
System: [the horde](../systems/horde.md).
