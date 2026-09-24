---
kind: instrument
title: api:smoke — the standings' server, end to end, against a local database
status: current
updated: 2026-09-24
command: npm run api:smoke
source:
  - scripts/api-smoke.ts
  - api/worker.ts
  - wrangler.api.jsonc
  - package.json
---

# api:smoke — the standings' server walked

**What it measures.** Everything a player can do to [the standings'
server](../systems/standings.md), against `npm run api:dev` — a local
Worker on :8787 over a LOCAL D1 database; nothing on the account is
touched. The npm script first empties that database's players (`DELETE
FROM players`), then the script plays a genuine Last Lodge run with the
game's own code and sends it, and walks: a player made silently, named,
refused a bad name; a run sent and RANKED BY THE SERVER'S REPLAY; a
forged run refused, a run from another `SIM_VERSION` refused, a run of
nothing refused, a day that is shut refused; the day read; a name
reported until it hides — by players with runs of their own — kept hidden
through a "rename" to itself and renamed out of it; a player banned the
way a moderator bans (`BAN`, the SQL the script runs) and deleted with
every run of theirs; a run sent twice is one run. CORS and the limit on
making players are checked as a browser would meet them.

**How to run it.** In one terminal `npm run api:dev`; in another
`npm run api:smoke`. It exits without a server ("run `npm run api:dev`
first"). `API=http://…` points it elsewhere — NEVER at the live server,
which it would fill with test players. The JOIN limit (five players a
minute per IP, `wrangler.api.jsonc`) means a second run wants a minute's
gap.

**What it claims.** PASS is every call answered as `meta/protocol.ts`
says it is, and every refusal refused. It does not say the live server
replays the game's sim — that is CI's health check ([deploy](../systems/deploy.md)).

**What it cannot feel.** The live plan and its CPU (a replay is seconds
on the Paid plan; a local Worker has no such limit), Smart Placement, the
edge, a real phone's clock, and how the day boundary lands for a player
in another time zone.
