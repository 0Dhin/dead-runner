---
kind: decision
title: A siege is a sitting, never a night
status: accepted
updated: 2026-09-24
decided: 2026-09-22
source:
  - src/meta/run.ts
  - src/meta/siege.ts
  - src/main.ts
---

# A siege is a sitting, never a night

**Decision.** A siege is never written to `zb.run` and `Run.restore`
refuses a siege place; *Leave for now* is giving up, and `Run.leave(sim)`
FOLDS the open board before the pay because one board is the whole run.
What survives the app closing mid-wave is a NOTE (`meta/siege.ts`,
`zb.siege`): the score, the wave and the tally as they stand, written
whenever the player might not come back and folded at the next boot as a
run that ended where it stood. The record is `Profile.siege` for the day
and `bests` for ever; no perks, no draft, no dawn, one difficulty.

**Why.** A board that never ends has an hour-long log the replay refuses
past an hour anyway, and nothing about it is worth coming back to: the
board and the kit are the day's, and tomorrow's are tomorrow's. The only
way a siege ends is by losing, so the score as it stands is already a
fair ending — and a closed tab must be a score, never a lost one. Ended
by hand without the fold it banked ZERO for a day while the note the
phone wrote was right all along (found in review, held by a test).

**Not taken.** Saving a siege as a night (an hour of inputs for nothing);
settling the note as a loss with no pay (a run the phone killed is a run
the player walked away from, and its waves are paid).

**Consequences.** `persist` writes the note and clears the run key on a
siege; `recordNight` skips the bands, the deepest hour and the overrun
chart for it; `tierOpen` answers Easy alone and `beatable()` leaves it
out; `walkTo` never leads to or from it and no fallen is left there.
Lives in [lodge-and-siege](../systems/lodge-and-siege.md).
