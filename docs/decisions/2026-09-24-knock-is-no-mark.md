---
kind: decision
title: Knock is no mark
status: rejected
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/config/marks.ts
  - test/marks.test.ts
---

# Knock is no mark

**What it was.** A mark that multiplied a ball's `knock` — a harder shove
on every hit — as the Bowling's or the Ember's upgrade.

**Why not.** Measured on `npm run counters -- --marks` on the reference
that can miss, knock registered on NOTHING: the Bowling at ×2.1 read 0 %,
the Ember at ×2 −8 %, and the Mattress at ×1.2 +8 %. A dial that a player
cannot feel working is a number they forget they took, which is the
visible-footprint rule the perks already keep; a shove is bounded by
`knockMax` besides.

**Taken instead.** The Bowling's marks turn `vs` (every blow lands
harder), the Ember's turn `drops`; `test/marks.test.ts` still lists knock
among the dials it caps (×2.1) so a future mark cannot turn it past what
was measured. See [a shield's marks are the thumb's](2026-09-24-a-shields-marks-are-the-thumbs.md).
