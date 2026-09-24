---
kind: decision
title: Dread is the ladder past Hard
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/config/dread.ts
  - src/meta/profile.ts
  - test/marks.test.ts
---

# Dread is the ladder past Hard

**Decision.** A place beaten on Hard opens rung one of DREAD, and a dawn
at a rung opens the next — five in all, CUMULATIVE, each ONE NUMBER of
the horde (a budget, a pace, a threat) and each paying 0.25 more of the
night's own rate and 0.15 more on every point. Chosen by the player,
remembered as `Profile.dreadPick`, carried on a walk as far as the next
place has it open, never on a siege, and the Relief never holds a board
with it on.

**Why.** The roguelike's Heat: a ladder with no top the player is made to
climb, only one they choose to, so a place's best is set high on it. The
specials' rule applied to a ladder keeps it zombies, and the sim never
learns a rung exists.

**Not taken.** A rung that touches the player (a wider shield, a life); a
flat half of levels as the top's claim (a wall on a place — the Park —
whose Hard is already its own floor); the first table (×1.2, ×0.85, +0.8,
+0.6, ×1.1, ×0.85, ×1.15), which climbed cleanly and walled the Park's
top at 16 of 66 — a ladder players climb for pay has to leave the last
rung a road.

**Consequences.** The ladder is measured over six campaign seeds and both
places summed, because one seed cannot read a rung
([dread](../measurements/dread.md)); `test/marks.test.ts` holds every rung
at least as heavy as the last and the top still clearable; a stepper under
Hard on Tonight's dock. Lives in
[difficulty-and-dread](../systems/difficulty-and-dread.md).
