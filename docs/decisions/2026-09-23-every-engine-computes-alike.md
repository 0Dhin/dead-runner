---
kind: decision
title: Every engine computes the sim alike
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/sim/exact.ts
  - src/sim/replay.ts
  - scripts/engines.mjs
---

# Every engine computes the sim alike

**Decision.** No `Math.sin`, `cos`, `hypot`, `pow` or any other
implementation-approximated function in `src/sim/`. The sim computes them
as `dsin`, `dcos`, `dhypot` and `powi` (`sim/exact.ts`), built of
`+ − × ÷` and `sqrt` alone. The drag reaches the sim on a grid
(`snapTarget`) and a log travels as bytes (`encodeFrames`). The autopilot
may still use `Math`: it makes inputs, and the log holds what it made.

**Why.** A leaderboard trusts a score only once a server has replayed the
phone's input log and landed on the same state, and ECMAScript leaves those
functions implementation-approximated: V8 (Chrome, Android, a Worker) and
JavaScriptCore (every browser on an iPhone) answer a last bit apart —
measured over the same 20,000 inputs. The sim is chaotic, so one bit at a
serve is a different rebound a thousand ticks on and a different score by
the end. IEEE 754 rounds the four basic operations and `sqrt` exactly on
every chip; fdlibm's kernels give sin and cos to a unit or two in the last
place on the reduced range, and sameness is the point, not accuracy.

**Not taken.** Trusting the phone's score (nothing to trust); a fixed-point
sim (a rewrite for the same guarantee); Playwright's WebKit as the second
engine (it will not start on the dev box — a `jsc` shell does).

**Consequences.** `test/exact.test.ts` holds the maths to `Math`'s answers;
`npm run engines` plays the Lodge on every row in V8 and JavaScriptCore and
fails on any disagreement, to be run whenever the sim changes how it
computes anything; a log's targets are small whole numbers. Lives in
[the sim](../systems/sim.md); the pass is the
[log](../log/2026-09-23-every-engine-alike-and-the-version.md).
