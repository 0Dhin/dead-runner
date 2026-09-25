---
kind: decision
title: A leaderboard per level
status: rejected
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - api/migrations/0002_runs_and_boards.sql
---

# A leaderboard per level

**Decision.** Not taken: a standings board per level, place or difficulty. The
Lodge's DAY is the one board there is. Lives in
[standings](../systems/standings.md).

**Why.** Dozens of boards would be dozens of empty ones. Only a siege is a
fair contest today — the same board and kit for everyone — and only a single
board can be replayed on the server yet.

**Consequences.** `bests` is keyed by BOARD and PERIOD (`'lodge'` and the
local day), so a place's all-time board later is rows, never a table or a
migration; `runs` keeps every accepted run to draw it from.
