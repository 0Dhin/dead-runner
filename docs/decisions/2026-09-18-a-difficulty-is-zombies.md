---
kind: decision
title: A difficulty is zombies
status: accepted
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/config/night.ts
  - src/meta/board.ts
---

# A difficulty is zombies

**Decision.** A difficulty is three rows of numbers on the HORDE — a
threat offset, a budget multiplier, a cap on the crowd at once, whether
the board streams, a multiplier on every arrival gap, and a pay rate —
never a wider shield, a faster ball or another life. Easy is the identity.

**Why.** Difficulty is the board's, as threat is: the same place is played
at three tiers and it is the BOARD that changes, so the sim never learns
the tier's name and every number the calibration boards were tuned
against still means what it meant. The live pool is 96 and posing them is
CPU, so "a crazy amount of zombies" can only mean more in TOTAL arriving
closer together — Hard streams up to `board.maxTotal`.

**Not taken.** A difficulty on the player's side (a shield, a ball, a
life: strength, and the calibration would stop meaning anything); the
cap as a dial (measured 2026-09-19: moving the Park's between 56 and 90
barely moved a tier's verdict, where its budget and pace moved it every
time).

**Consequences.** Every tier is held to a band by `npm run levels`
([levels-bands](../measurements/levels-bands.md)); the budgets came down
when the horde's hp went up (a budget is WORK, not head count: ×1.8 and
×4.5 → ×1.4 and ×2.0 on 2026-09-19, Medium to ×1.3 on 2026-09-24); a
harder night pays more, a reason to climb and never an advantage. Lives
in [difficulty-and-dread](../systems/difficulty-and-dread.md).
