---
kind: system
title: The standings
status: current
updated: 2026-10-06
verified: 33b281fc24
source:
  - src/meta/lodge.ts
  - src/meta/protocol.ts
  - src/meta/names.ts
  - src/meta/podium.ts
  - src/app/standings.ts
  - api/worker.ts
  - api/players.ts
  - api/lodge.ts
  - api/http.ts
---

# The standings

The Last Lodge's daily standings: a Worker with a D1 database (`api/`) is
the one backend for the web and the apps, and A SCORE IS ONLY WHAT ITS
REPLAY REACHED — the game sends a run's input log, the server replays it on
the game's own sim, and the replay's score is the one ranked. Every shape
the two ends exchange is `meta/protocol.ts`, written once. Off entirely
when the build names no server (`VITE_STANDINGS`, set in `.env.production`
alone), so no harness sees a network.

## The shape

- **The rules both ends share** (`meta/lodge.ts`): `siegeOpts` is what the
  game makes every siege from and what `verifyLodge` replays on, so the two
  cannot drift; `openDays` takes a run for any date that is today in some
  zone, plus two hours' grace; `verifyLodge` decodes the log, rebuilds
  through the same `rebuild` a saved night uses, and answers the score the
  replay reached or `replay` when the hash is not reached.
- **A run says which sim played it** (`SIM_VERSION`): the server refuses
  another version's, and `/v1/health` answers the version it replays on,
  which CI holds to the game it just shipped ([deploy](deploy.md)).
- **The server** (`api/worker.ts`): players, runs, a day, reports, health.
  Plain http is refused, a body is abandoned past 512 KB, and the rate
  limits run before a replay is spent. A resend is answered from the first
  without a replay; a run is written in ONE transaction; a rank is counted
  as the bests above it, an equal score ranked by who set it first. Every
  answer carries `CORP` for a host's isolated frame, and `ORIGINS` takes a
  starred hostname for the host's build frames ([the host](host-wavedash.md)).
- **What the database keeps** (`api/migrations/`): `players` (nothing a
  person is), `runs` (every accepted run), `bests` (each player's best on a
  BOARD in a PERIOD — a place's all-time board later is rows, not a table)
  and `reports`. Moderation is SQL.
- **A player** (`api/players.ts`): made silently on first need — a public
  id and a secret key the device keeps, compared in constant time against
  its hash; named from two generated words until they choose; a chosen name
  checked on both ends (`checkName`: read as the ASCII it looks like, the
  filter, the reserved words), unique by `nameKey`. Three players with a
  run reporting a name hide it.
- **The game's side** (`app/standings.ts`): sealed sessions read and never
  write; a player made once however many things need one; no call past ten
  seconds; a 401 forgets only the key it was sent with. An unsent run waits
  in the outbox (`zb.outbox`) and goes when it can. `bankNight` sends a
  Lodge run — never a shaped run, never a score of nothing, only with
  `Settings.standings` on, which LEAVING turns off, or the next run would
  silently make the player again.
- **The podium** (`meta/podium.ts`): three places for the player looking,
  with the places lost since your run (`zb.placed`) — what Tonight's Lodge
  card draws.

## The rules it keeps

- A genuine run replays to the score the player saw; a hash not reached,
  another day's seed, a log that is not one are refused; a minute replays
  well under a second (`test/lodge.test.ts`).
- Every generated name passes the rules; a look-alike is read as its letter
  or refused (`test/names.test.ts`); the podium (`test/podium.test.ts`).
- Two versions never share a fingerprint (`test/version.test.ts`); every
  engine computes alike (`npm run engines`); the calls end to end are
  `npm run api:smoke` ([api smoke](../instruments/api-smoke.md)).

Not yet answered: the reference player ships in the bundle, so a replay
stops a forged score and not a bot; a key in `localStorage` can be evicted;
the log is replayed and dropped; a day read is not cached at the edge.

## See also

- Decisions: [a score is what its replay reached](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md) ·
  [the board is the day's](../decisions/2026-09-22-a-siege-is-a-sitting.md) ·
  rejected: [a leaderboard per level](../decisions/2026-09-23-a-leaderboard-per-level.md)
- Systems: [the host](host-wavedash.md) · [deploy](deploy.md)
- Log: [standings](../log/2026-09-23-standings.md)
- Screens: [standings](../screens/standings.md) · [account](../screens/account.md) · [tonight](../screens/tonight.md)
