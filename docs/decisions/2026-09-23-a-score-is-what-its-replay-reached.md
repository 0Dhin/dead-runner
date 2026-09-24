---
kind: decision
title: A score is only what its replay reached
status: accepted
updated: 2026-09-24
decided: 2026-09-23
source:
  - src/meta/lodge.ts
  - src/meta/protocol.ts
  - src/sim/version.ts
  - api/lodge.ts
---

# A score is only what its replay reached

**Decision.** The game sends a Lodge run's INPUT LOG, the tick its board
opened and ended on, and the hash its own sim reached; the server
rebuilds the day's run on `siegeOpts` through `rebuild` — the same
replay a saved night comes back through — and ranks the REPLAY's score.
A hash the replay does not reach is refused, a run from another
`SIM_VERSION` is refused as `version`, a score of nothing as `empty`.
One backend, our own Worker and D1, for the web and the apps.

**Why.** A board of scores a browser can post to is a board of forged
scores within days; a replay is the only check a web game can make, and
the sim was nearly deterministic already — it stopped using `Math.sin`,
`cos`, `hypot` and `pow` so an iPhone's run replays to the same hash on a
Worker (`sim/exact.ts`, `npm run engines`). A fifteen-minute siege
replays in about 0.8 s of V8, which is why the server needs the Paid
plan.

**Not taken.** Trusting a posted score; Game Center or Play Games as the
backend (they may mirror it, never replace it); a login before posting
(a player is made silently on first need — a device key, no password).

**Consequences.** `SIM_VERSION` is bumped by hand whenever the sim or a
table it reads plays differently, `test/version.test.ts` fails until it
is, and `/v1/health` is held to the game by CI; the run's log is
replayed and dropped (keeping it wants an R2 bucket); the replay stops a
forged score, not a bot-played one. Lives in [standings](../systems/standings.md).
