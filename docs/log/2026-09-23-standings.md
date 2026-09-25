---
kind: log
title: The standings — every engine alike, the sim's version, and the Lodge's day on our own server
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/sim/exact.ts
  - src/sim/replay.ts
  - src/sim/version.ts
  - src/meta/lodge.ts
  - src/meta/protocol.ts
  - src/meta/names.ts
  - src/app/standings.ts
  - api/worker.ts
  - scripts/engines.mjs
---

# The standings (2026-09-23)

The siege had no field to rank against. This pass built the one backend
the web and the apps will share, on the rule that a score is only what its
replay reached ([decision](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md)):
`f4f1654` (the game and the Worker), `2c0b732` (live), `4f75e46` (every run
kept), `783575d` (on screen), and the podium the next day (`5af5539`).

**Every engine alike** ([decision](../decisions/2026-09-13-the-sim-never-imports-three.md)).
Over the same 20,000 inputs V8 and JavaScriptCore disagreed in the last
bit of `sin`, `cos`, `hypot` and `pow`, and the sim is chaotic, so one bit
at a serve is a different rebound a thousand ticks on. `sim/exact.ts`
took fdlibm's kernels and `+ − × ÷` and `sqrt`; `npm run engines` plays
the Lodge on every row in node, Bun and `jsc` — 19 runs of 150 s on the
same hashes, where on the old maths the engines disagreed on every run.
The change was chaos, not tuning: `npm run levels` moved inside its noise.

**The log in bytes.** `snapTarget` holds a pointer target to 1/256 of a
unit and `encodeFrames` writes about two bytes a frame: a fifteen-minute
siege is 37.8 KB against about 1 MB of JSON, replayed in 0.76 s.

**The version** ([decision](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md)):
`SIM_VERSION` 1 recorded by a fingerprint test; bumped four times on
2026-09-24 ([the counters pass](2026-09-24-the-counters-pass.md),
[bare hands](2026-09-24-bare-hands-the-marks-and-the-packs.md)).

**The shared rules** (`meta/lodge.ts`, `protocol.ts`, `names.ts`): the
server replays through the same `siegeOpts` and `rebuild` the game uses.
"Shıt" passed on a dotless i before `ascii` folded look-alikes and refused
what would not fold.

**The Worker** (`api/`): players made silently, runs replayed inside one
transaction, the Paid plan for the CPU a replay takes. The second migration
was laid before a single player had written anything: every run kept, each
player's best per board and period, so a place's all-time board later is
rows and never a table ([a leaderboard per level, rejected](../decisions/2026-09-23-a-leaderboard-per-level.md)).
Live at `breakout-api.dhin.dev` the same day.

**The game's side**: posting became a setting that leaving turns off, or
the next Lodge run would silently make the player again. Space and Enter
had been cancelled on the whole window, so a name with a space in it could
not be typed. On screen (`783575d`): the Lodge's top five and you, the
whole day on a page of its own, *Your place today*, Account's section, and
the kit's Field ([standings](../screens/standings.md); not built:
[the histogram](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md)).

**The next day** (`5af5539`): Tonight's Lodge card became a podium, with
yesterday's standings under the dock.

**Known and not yet answered**: the reference player ships in the bundle,
so a replay stops a forged score and not a bot; a key in `localStorage` can
be evicted; moderation past the automatic hide is SQL; the log is replayed
and dropped; a day read is not cached at the edge.

Systems: [standings](../systems/standings.md), [the sim](../systems/sim.md).
Instrument: [engines](../instruments/engines.md).
