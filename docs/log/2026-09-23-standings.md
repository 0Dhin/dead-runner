---
kind: log
title: The standings — the Lodge's day on our own server
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/meta/lodge.ts
  - src/meta/protocol.ts
  - src/meta/names.ts
  - src/meta/podium.ts
  - src/app/standings.ts
  - src/sim/version.ts
  - api/worker.ts
  - api/migrations/0001_standings.sql
  - api/migrations/0002_runs_and_boards.sql
---

# The standings — the Lodge's day on our own server

The siege had no field to rank against; its daily record was local. This
pass built the one backend the web and the apps will share, on the rule
that a score is only what its replay reached
([decision](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md)).

**The sim first.** A replay on a server is only a check if an iPhone's
run replays to the same hash on a Worker, and JavaScriptCore's and V8's
own `sin`, `cos` and `hypot` DIFFER (measured, `npm run engines`, which
plays the Lodge on every row in node, Bun and WebKit's `jsc` shell). So
the sim stopped using them (`sim/exact.ts`), the drag reached the sim on
a grid so a log is small whole numbers, a log learned to travel as bytes
(`encodeFrames`, about two bytes a frame), and the sim took a VERSION
(`sim/version.ts`) with a fingerprint test that fails until it is bumped.

**The rules both ends share** (`meta/lodge.ts`, `meta/protocol.ts`,
`meta/names.ts`): `siegeOpts` — the very options `newNight` makes a
siege from — so the server replays what the game played; `verifyLodge`
through the same `rebuild` a saved night uses; `openDays` taking a run
for any date that is today somewhere plus two hours' grace; every wire
shape written once; the name rules (3–16 characters read as the ASCII
they look like, a ROT13 filter, the reserved words) and a generated name
from lists avoiding every word the game means something by, all 518,400
held to the rules by a test. "Shıt" had passed on a dotless i before
`ascii` folded look-alikes and refused what would not fold.

**The Worker** (`api/`, `wrangler.api.jsonc`): players made silently on
first need (a public id, a secret key kept only as its SHA-256, no
password), runs sent and replayed inside one transaction with a resend
answered from the first, a day read out at two depths, reports hiding a
name after three from players with a run, a player able to leave. Plain
http refused, bodies bounded at 512 KB, per-address and per-player
limits before any replay, one address, Smart Placement beside the
database, the Paid plan for the CPU a replay takes. The SECOND migration
was laid before a single player had written anything: every run KEPT
(`runs`), each player's best per BOARD and PERIOD (`bests`) so a place's
all-time board later is rows and never a table
([a leaderboard per level, rejected](../decisions/2026-09-23-a-leaderboard-per-level.md)),
players `seen` and `banned`. Live at `breakout-api.dhin.dev` the same
day; `npm run api:smoke` walks every call against a local server.

**The game's side** (`app/standings.ts`): off when the build names no
server, sealed in a sandboxed session, a player made once however many
things need one, an outbox of six that goes when it can, no call past
ten seconds, a 401 forgetting only the key it was sent with. A run is
sent at the end of `bankNight` — never a shaped run, never a score of
nothing — and posting became a setting that leaving turns off, or the
next Lodge run would silently make the player again. Space and Enter had
been cancelled on the whole window, so a name with a space in it could
not be typed until the keys ignored a field.

**The next day (2026-09-24)**: Tonight's Lodge card became a PODIUM
(`meta/podium.ts`) — the top three before you are on the day; on it, the
leader, the one to pass and you — over a line leading with the places
lost since your run (`zb.placed`), and yesterday's standings stood under
the dock where the dailies do.

**Known and not yet answered**: the reference player ships in the
bundle, so a replay stops a forged score and not a bot-played one; a key
in `localStorage` can be evicted; moderation past the automatic hide is
SQL; the log is replayed and dropped (an R2 bucket is the answer); a day
read is not cached at the edge.

What it became: [standings](../systems/standings.md).
