---
kind: log
title: Bare hands, sticky hands, and the marks measured (2026-09-24)
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/config/paddles.ts
  - src/config/marks.ts
  - src/config/perks.ts
  - src/config/stash.ts
  - src/sim/sim.ts
  - src/sim/version.ts
  - test/marks.test.ts
---

# Bare hands, sticky hands, and the marks measured (2026-09-24)

**Every player begins bare-handed.** `hands` joined `CONFIG.paddles` as a
row with an EMPTY build and `pips` 0 — a cap the sim reads before the
bag's `shield`, so every body through costs a life. The Cordon became a
FIND handed to a bare bearer at the first shelter (the Street's second
board), and a night that ends early loses the shield to the fallen; a
lost row is bought back at `stash.replace` of its band, measured down from
0.4 (the nightly player bought shields back eighteen times in nine weeks
for 6,000 scrap and never finished the shelf) to 0.25. The width was
MEASURED on the reference that can miss: at 0.9 it lost two of three lives
on the Street's first board; at 1.1, half the Cordon, it clears the two
bare boards with nothing lost and every board after still costs it what a
shield would not. SIM_VERSION 4 (the row, and the marks' three shield
dials). The [measurement](../measurements/hands.md).

**Then the hands became sticky**, the user's call the same day —
"catching the ball similar to how the net does": a pair of hands HOLDS
what it catches and throws it again on a tap, the Net's rule, so the catch
costs time and a throw is aimed. Re-measured on the same walk: 1.1 still
clears the two bare boards with nothing lost (13 over the night, against
19 at 1.0 and 11 at 0.9); the reference taps a held ball at once, so the
hold is a thumb's gain the instrument cannot feel, and the width stayed.
SIM_VERSION 5.

**The marks were measured.** `npm run counters -- --marks` was owed and
was built: every row at every mark against ITSELF as written, on the same
342 boards over six seeds, on the reference that can miss. The CEILING
held — a row at its last mark under a third stronger — and the FLOOR for a
ball (mark III felt, beyond two standard errors and at least 8 % cheaper)
was met on every ball with the verb that was turned. What did NOT register
and is not a mark: knock on any ball (the Bowling at ×2.1 read 0 %), and
the Ember's `vs` (a brute is already down in one). A SHIELD'S MARKS ARE
THE THUMB'S: this reference cannot feel width (×1.32 read −9 % on the
Blade, −12 % on the Door) and rarely spends a pip (a fourth and fifth on
the Frame, −3 %), the Ram's charges and the Blade's gain it never runs out
of — so a shield's ladder is a tenth of width and a pip, held to the
ceiling and to costing nothing, except the Cordon and the Barrier, which
registered. `RunMods` gained `contact`, `charges` and `paddleGain`, read
only by a row with the verb; `test/marks.test.ts` holds every dial to the
largest measured under the ceiling, so a mark turned past what was
measured fails without a board played. A probe of two dozen human-played
boards was tried first and read the Rift 62 % stronger against the
instrument's 13 %. The [measurement](../measurements/marks.md).

**And every survivor took their own kit** (profile v5): a shield, a pack
and its balls per survivor, `paddleFor` falling to hands when the kit's
shield is not held — the [profile's](../systems/profile-and-save.md).

Decisions: [hands are the floor](../decisions/2026-09-24-hands-are-the-floor.md),
[hands are sticky](../decisions/2026-09-24-hands-are-sticky.md),
[a shield's marks are the thumb's](../decisions/2026-09-24-a-shields-marks-are-the-thumbs.md),
[knock is no mark](../decisions/2026-09-24-knock-is-no-mark.md),
[the Ember's vs is no mark](../decisions/2026-09-24-the-embers-vs-as-a-mark-not-taken.md).
Systems: [shields](../systems/shields.md), [balls](../systems/balls.md),
[stash and fallen](../systems/stash-and-fallen.md).
