---
kind: system
title: The standings
status: current
updated: 2026-09-24
source:
  - src/meta/lodge.ts
  - src/meta/protocol.ts
  - src/meta/names.ts
  - src/meta/podium.ts
  - src/app/standings.ts
  - src/sim/version.ts
  - api/worker.ts
  - api/players.ts
  - api/lodge.ts
  - api/http.ts
  - api/migrations/0002_runs_and_boards.sql
  - wrangler.api.jsonc
  - test/lodge.test.ts
  - test/names.test.ts
  - test/podium.test.ts
---

# The standings

The Last Lodge's daily standings: a Worker with a D1 database (`api/`) is
the one backend for the web and the apps, and A SCORE IS ONLY WHAT ITS
REPLAY REACHED — the game sends a run's INPUT LOG, the server replays it
on the game's own sim, and the replay's score is the one ranked. Every
shape the two ends exchange is `meta/protocol.ts`, written once. Off
entirely when the build names no server (`VITE_STANDINGS`, set in
`.env.production` and nowhere else), so every harness sees no network.

## The shape

**The rules both ends share** (`meta/lodge.ts`): `siegeOpts(place, day)`
— the day's seed, the day's kit, Easy — is what `newNight` makes every
siege night from and what `verifyLodge` replays on, so the two cannot
drift; `openDays`/`dayOpen` take a run for any date that is today in some
zone (UTC+14 to UTC−12) plus two hours' grace; `verifyLodge(run)` decodes
the log (refused as `log` when it is not one or its frames fall outside
`startedAt..ticks`), rebuilds the day's run through `rebuild` — the same
replay a saved night comes back through — and answers the score and wave
the replay reached, or `replay` when the hash is not reached, which is
also what another build's run looks like.

**A run says which sim played it** (`sim/version.ts`, `SIM_VERSION` 5):
carried on the wire; the server refuses another version's as `version`,
and the game says to update. `test/version.test.ts` holds a fingerprint
to the number, so a change that plays differently fails until it is
bumped — and `/v1/health` answers the version the server replays on,
which CI holds to the game it just shipped ([deploy](deploy.md)).

**The wire** (`LodgeWire`, `toWire`, `fromWire`): `sim`, `platform` (web ·
ios · android), `day`, `startedAt`, `ticks`, `hash`, the log in base64;
read back with every field checked. Answers: `PlayerKey` (once, at
making), `PlayerCard`, `NameAnswer`, `Placement` (your best's rank, the
day's total, `improved`), `DayStandings` (the `top`, `around` you when you
are below it, `you`, `me`); `TOP` 10, `TOP_MAX` 100; every refusal a
`Refusal` word.

**The server** (`api/worker.ts`): `POST /v1/players` (a player made,
per-address limit), `GET /v1/players/me`, `PUT /v1/players/me/name`,
`DELETE /v1/players/me` (the player and every run, `ON DELETE CASCADE`; a
banned player may still leave), `POST /v1/lodge/runs`, `GET /v1/lodge/:day`
(`?top=`, clamped), `POST /v1/reports`, `GET /v1/health`. Plain http
(`X-Forwarded-Proto`) is refused, not redirected; a body is read a chunk
at a time and abandoned past 512 KB; CORS admits the site, any local port
and the apps' web views, and guards nothing but the server's use. The
limits (`wrangler.api.jsonc`, namespaces 70501–70504 of the account) run
before a replay is spent: 5 joins, 30 runs, 120 reads a minute per
address, 20 writes a minute per player.

**A run sent** (`api/lodge.ts` `send`): a resend (same player, board,
period, hash) is answered from the first without a replay; else the
replay, `empty` for a score of nothing, then ONE transaction — the run
into `runs`, the day's best raised if it beat it (`ON CONFLICT DO UPDATE`,
a worse score leaving the row), the player `seen` — and the placement: a
rank counted as the bests above it, an equal score ranked by who set it
first. `standings` reads the top, the total, your row and, below the top,
two either side.

**What the database keeps** (`api/migrations/`): `players` (id, the key's
SHA-256, name, `name_key` unique, named, hidden, banned, created, seen —
nothing a person is); `runs` (every accepted run: player, board, period,
score, wave, ticks, hash, sim, platform, at; unique by player, board,
period, hash); `bests` (each player's best on a BOARD in a PERIOD —
`'lodge'` and the local day; a place's all-time board later is rows, not
a table — pointing at its run); `reports` (once per reporter). Moderation
is SQL: a ban plus deleting the player's bests; a name released by
deleting its player.

**A player** (`api/players.ts`): made silently on first need — a public id
and a secret key the device keeps (`zb.player`), sent as `Authorization:
Bearer id.key`, compared in constant time against its hash; named until
chosen from two words and a number that avoid every word the game means
something by (`generatedName`); a chosen name checked on both ends
(`checkName`: 3–16 characters as the ASCII they look like, letters,
digits, space and `. _ - '`, three letters or digits at least, the filter
(ROT13 lists, stand-ins undone, short words whole only, a trailing number
ignored), the reserved words refused as `reserved`), unique by `nameKey`;
the same name respelled stays hidden. Three distinct players WITH A RUN
reporting a name hide it (`HIDE_AFTER`); a new name starts clean.

**The game's side** (`app/standings.ts` `createStandings(base, sealed,
posting)`): `on` when a server is named; `writes` when not sealed
(`?unlock`, `?free` read and never write); a player made ONCE however many
things need one at the same moment; no call waits past ten seconds; a
401 forgets only the key it was sent with. `send` posts the run, or puts
it in the OUTBOX (`zb.outbox`, six at most, read and written at the moment
it changes) and answers `waiting`; `flush` sends what waits when the game
starts, the connection comes back, the app comes to the front or another
run goes through, and only while the setting says so; a run the server
refuses is dropped, `version` answered as `stale`. A day read is remembered
for five minutes (`cached`), two asks for one day share a request, and the
server's word on your name is written back. `placedAt(day)` (`zb.placed`)
is the rank your last run went in at, cleared by leaving. `bankNight`
sends a Lodge run after the night is banked — never a shaped run, never a
score of nothing, only with `Settings.standings` on, which LEAVING turns
off. `rename`, `report`, `leave` are the Account page's.

**The podium** (`meta/podium.ts`): three places on the day for the player
looking — the top three before you are on it; on it, the leader, the one
to pass and you — with the places lost since your run, the one above and
the one you lead; what Tonight's Lodge card draws.

## The rules it keeps

- The day's run is the Lodge on the day's waves and kit at its one
  difficulty; a date is open for as long as it is that date somewhere; a
  genuine run replays to the score the player saw whatever tick it opened
  on; a hash not reached, another day's seed, a log that is not one are
  refused; a minute replays well under a second (`test/lodge.test.ts`).
- Every generated name passes the rules; a chosen one is one name
  whatever its case, accents or dots; a look-alike is read as its letter
  or refused (`test/names.test.ts`).
- The three places, the one to pass, the places lost (`test/podium.test.ts`).
- Two versions never share a fingerprint (`test/version.test.ts`); every
  engine computes alike (`npm run engines`); the calls end to end are
  `npm run api:smoke` against a local server ([instrument](../instruments/api-smoke.md)).

Not yet answered: the reference player ships in the bundle, so a replay
stops a forged score, not a bot-played one; a key in `localStorage` can
be evicted; reports beyond the automatic hide are SQL; the log is
replayed and dropped; a day read is not cached at the edge.

## See also

- Decisions: [a score is what its replay reached](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md) ·
  [the board is the day's](../decisions/2026-09-22-the-board-is-the-days.md) ·
  rejected: [a leaderboard per level](../decisions/2026-09-23-a-leaderboard-per-level.md)
- Log: [standings](../log/2026-09-23-standings.md)
- Screens: [standings](../screens/standings.md) · [account](../screens/account.md) · [tonight](../screens/tonight.md)
- Elsewhere: [the sim's determinism](sim.md) · [deploy](deploy.md)
