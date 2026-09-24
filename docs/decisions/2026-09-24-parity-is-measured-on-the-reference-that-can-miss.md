---
kind: decision
title: A ball's parity is measured on the reference that can miss, and pace is strength
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/sim/human.ts
  - scripts/counters.ts
  - src/config/balls.ts
---

# A ball's parity is measured on the reference that can miss, and pace is strength

**Decision.** A ball row is priced on `npm run counters`, played by
`sim/human.ts` — the autopilot's catches under a person's limits —
against the Standard on the same boards, and held to a band: within about
15 % overall, at least 25 % better on some kind of board and worse on
another, beyond two standard errors. What a row is good for is written in
`BallDef.good` only when it was measured. For this reference PACE IS
STRENGTH (more contacts a second) and never a price; a row pays in
`drops`, in a lighter shove, or inside its verb.

**Why.** The autopilot never misses, so it is blind to pace, width and the
dark, and half the rows were priced in exactly those: the Ember at four
damage for everything had read as parity for a week and measured 65 %
strong. The stash's whole claim — a ball is the right tool for some boards
and the wrong one for others — needs an instrument that feels what a
person pays for, and boards that are what they are called
([a board is what it is called](2026-09-24-a-board-is-what-it-is-called.md)).

**Not taken.** A human probe of a few dozen boards (it read the Rift 62 %
strong against the instrument's 13 %); pricing pace by slowing a row (a
slowed Ember lost its brute edge); forcing every row onto a "worse on"
(the Wildfire is worse on nothing a preview can say, and is said so).

**Consequences.** Three verbs joined the table for it — `vs`, the Frost's
shatter, `arc.vs` — and every row moved
([measurement](../measurements/balls.md)); `test/counters.test.ts` holds
`good` on a fast probe; the autopilot stays the tests' reference for
clearability. Lives in [balls](../systems/balls.md); the reference itself
is [a reference that can miss](2026-09-24-a-reference-that-can-miss.md).
