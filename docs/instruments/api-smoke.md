---
kind: instrument
title: api:smoke — the standings' server, end to end, against a local database
status: current
updated: 2026-10-09
verified: 7c7a69ebe2
command: npm run api:smoke
source:
  - scripts/api-smoke.ts
  - api/worker.ts
---

# api:smoke — the standings' server walked

**What it measures.** Everything a player can do to [the standings'
server](../systems/standings.md), against `npm run api:dev` — a local Worker
on :8787 over a LOCAL D1 database; nothing on the account is touched. The
npm script empties that database's players first, then plays a genuine
Lodge run with the game's own code and walks: a player made, named and
refused a bad name; a run ranked by the server's replay; a forged run, a
run from another `SIM_VERSION`, a run of nothing and a shut day refused;
the day read; a name reported until it hides and kept hidden through a
rename to itself; a ban; a player deleted with every run; a run sent twice
is one run; CORS and the limit on making players as a browser meets them;
an anonymous event taken from the game's origin and refused with no Origin,
from another site, or as a kind the game would not send
([analytics](../systems/analytics.md)) — whether it reached Analytics
Engine is the live dataset's to say, since a local one keeps nothing.
The day among friends is walked for its refusals and for an empty list
only: a friend is a host's subject, and a host's token is the host's to
sign ([the host](../systems/host-wavedash.md)).

**How to run it.** `npm run api:dev` in one terminal, `npm run api:smoke`
in another. `API=http://…` points it elsewhere — NEVER at the live server,
which it would fill with test players. The join limit means a second run
wants a minute's gap.

**What it claims.** Every call answered as `meta/protocol.ts` says, every
refusal refused. That the live server replays the game's sim is CI's
health check ([deploy](../systems/deploy.md)).

**What it cannot feel.** The live plan's CPU, Smart Placement, the edge, a
real phone's clock, and the day boundary in another time zone.
