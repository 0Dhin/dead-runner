---
kind: decision
title: A shield's marks are the thumb's
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/config/marks.ts
  - src/config/perks.ts
  - test/marks.test.ts
---

# A shield's marks are the thumb's

**Decision.** A shield's two marks are a tenth of width and a pip — plus
the verb's own dial where a row has one (`contact`, `charges`,
`paddleGain`) — held to the CEILING (a row at its last mark under a third
stronger) and to costing nothing on the instrument; what they are worth is
a player's to feel. A ball's marks deepen its verb and must be FELT: mark
III at least 8 % cheaper beyond two standard errors, mark II at least 5 %.

**Why.** Measured on `npm run counters -- --marks` (every row at every mark
against itself as written, 342 boards, six seeds, the reference that can
miss): the reference cannot feel width (×1.32 read −9 % on the Blade and
−12 % on the Door) and rarely spends a pip (a fourth and fifth on the
Frame, −3 %); the Ram's charges and the Blade's gain it never runs out of.
Only the Cordon and the Barrier registered. So a shield's ladder is held
to what the instrument CAN hold — the ceiling — and a thumb feels the
rest, where a ball's ladder is held to a floor as well.

**Not taken.** [Knock as a mark](2026-09-24-knock-is-no-mark.md);
[the Ember's `vs` as a mark](2026-09-24-the-embers-vs-as-a-mark-not-taken.md);
a mark that turns a dial the instrument has not measured (`test/marks.test.ts`
refuses one).

**Consequences.** `RunMods` carries `contact`, `charges` and `paddleGain`,
read only by a row with the verb; `test/marks.test.ts` holds every dial to
the largest measured under the ceiling ([measurement](../measurements/marks.md)).
Lives in [shields](../systems/shields.md) and [balls](../systems/balls.md).
