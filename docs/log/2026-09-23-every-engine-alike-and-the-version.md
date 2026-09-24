---
kind: log
title: Every engine computes alike, and the sim gets a version (2026-09-23)
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/sim/exact.ts
  - src/sim/replay.ts
  - src/sim/version.ts
  - scripts/engines.mjs
  - test/version.test.ts
---

# Every engine computes alike, and the sim gets a version (2026-09-23)

The leaderboard's first step: a server replays a phone's input log and
ranks what the replay reached, so the sim has to land on the same state on
an iPhone (JavaScriptCore) and on a Worker (V8).

**The maths.** ECMAScript leaves `Math.sin`, `cos`, `hypot` and `pow`
implementation-approximated, and the sim used all four — the serve and the
return angles, a split, the arc's and the burn's reach, the pull, a ball's
charge, a burn's decay. Measured: over the same 20,000 inputs V8 and
JavaScriptCore disagreed in the last bit, and the sim is chaotic, so one
bit at a serve is a different rebound a thousand ticks on. `sim/exact.ts`
took fdlibm's kernels for sin and cos (a Cody–Waite reduction, then the
polynomials), `sqrt(x² + y²)` for hypot and repeated multiplication for a
whole power: `+ − × ÷` and `sqrt`, which IEEE 754 rounds exactly on every
chip. `test/exact.test.ts` holds them to `Math`'s answers within 1e-15;
`npm run engines` plays the Lodge on every ball, shield and survivor row
with a scripted player in node, Bun and WebKitGTK's `jsc` — 19 runs of
150 s land on the same hashes, and on the old maths the engines disagreed
on every run. The autopilot keeps `Math`: it makes inputs and the log
holds them. The change was chaos, not tuning: over 30 siege seeds the
reference's mean wave went 31.7 → 31.1, over 60 street nights 60 dawns →
59, and over all 57 levels 38 lives and 199 through → 37 and 202, the
Park's Medium band flipping on three edge boards.

**The drag on a grid, the log in bytes.** `snapTarget` holds a pointer
target to 1/256 of a unit (about a sixth of a CSS pixel on a phone) and
the recorder logs the snapped value; `encodeFrames` writes a byte of flags
with the tick gap folded in and a zigzag varint for the target's move. A
fifteen-minute siege by the reference: 17,257 frames, 37.8 KB (12.6 KB
deflated) against about 1 MB of JSON, replayed in 0.76 s of V8.
`decodeFrames` answers null for anything that is not a log, and `rebuild`
refuses a log claiming more than an hour of ticks before playing one.

**The version.** `SIM_VERSION` 1 was recorded (0x7c028378) by
`test/version.test.ts`, which plays the Lodge on every row and folds the
hashes into one fingerprint; the standings' server refuses a run from
another version and CI fails a main whose game plays another. It has been
bumped four times since, all on 2026-09-24 ([the counters pass](2026-09-24-the-counters-pass.md),
[bare hands and the marks](2026-09-24-bare-hands-sticky-and-the-marks.md)).

Decisions: [every engine computes alike](../decisions/2026-09-23-every-engine-computes-alike.md),
[the sim has a version](../decisions/2026-09-23-the-sim-has-a-version.md).
Systems: [the sim](../systems/sim.md), [standings](../systems/standings.md).
Instrument: [engines](../instruments/engines.md).
