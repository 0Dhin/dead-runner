---
kind: decision
title: The stash is settled only when a night is banked
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/meta/profile.ts
  - src/meta/run.ts
  - test/stash.test.ts
---

# The stash is settled only when a night is banked

**Decision.** The run holds `reserved` (taken from the stash for the
whole walk) and `carried` (in the pack now), and `recordNight` does the
arithmetic once: at dawn `stock += carried − reserved`; ending early
`stock −= reserved` and the fallen takes `carried`. A spend is derived at
the FOLD off `sim.ballKind` (`Run.spendBoard`), never at an opening.

**Why.** Debiting at the moment a board opened would have leaked three
ways: the profile and the run save are two keys written at different
times, so a tab killed between them lost or doubled a ball; a run save
refused after a version bump would have taken its pack with it; and a
shaped run, which banks nothing, would have spent the player's balls.
Settled at bank, all three are refunds by construction. And a board is
opened more than once in the app's life — under Tonight, again at *Into
the night* when the loadout changed a row, and REBUILT from its log on a
reload — so a count taken at an opening counted twice.

**Not taken.** Debiting the stash at the opening (above); a transaction
across the two keys (still two writes).

**Consequences.** A board the Relief holds is played on the Standard and
spends nothing; a dev switch's ball is never spent; a give-up mid-board
spends the ball in play (`Run.leave(sim)`); and because two tabs sharing
one disk could still spend a pack twice, one tab at a time
([decision](2026-09-24-one-tab-at-a-time.md)). Lives in
[stash-and-fallen](../systems/stash-and-fallen.md).
