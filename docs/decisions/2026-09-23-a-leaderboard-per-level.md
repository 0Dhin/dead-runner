---
kind: decision
title: A leaderboard per level
status: rejected
updated: 2026-09-24
decided: 2026-09-23
source:
  - api/migrations/0002_runs_and_boards.sql
---

# A leaderboard per level

**Decision.** Rejected: there is no standings board per level, per place
or per difficulty. The Lodge's DAY is the one board there is.

**Why.** A leaderboard per level would be dozens of empty ones; only a
siege is a fair contest today, since only its board and kit are the same
for everyone, and only a single board can be replayed on the server yet.
The Street's and the Park's boards will be ALL-TIME, one per place per
difficulty, once a whole night can be replayed.

**Taken instead.** `bests` keyed by BOARD and PERIOD — `'lodge'` and the
local day now — so a place's all-time board or a season later is rows,
never a table and never a migration of live data.

**Consequences.** `runs` keeps every accepted run as the history a future
board is drawn from; the podium and *See all* read one day at two
depths. Lives in [standings](../systems/standings.md).
