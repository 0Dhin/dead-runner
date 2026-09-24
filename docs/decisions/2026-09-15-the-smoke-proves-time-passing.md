---
kind: decision
title: Anything about time passing is the smoke's to prove, never the stills'
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes: 
superseded-by: 
source:
  - scripts/smoke.mjs
  - scripts/shots.mjs
---

# Anything about time passing is the smoke's to prove

**Decision.** A claim about TIME — a board not ticking under a screen, a
save coming back across a reload, a screen replacing another without a
flash, the Relief driving in real time, the score playing on a live
board, a lost WebGL context pausing the board — is proved by
[the smoke](../instruments/smoke.md), which runs the app in real time
through the real screens. [The stills](../instruments/shots.md) never
claim it.

**Why.** The stills hold the frame clock and step the sim by hand, so
they are blind to time by construction. On 2026-09-15 the night's first
board ran under Tonight for as long as the player read — thirty-five
seconds in the menus and it opened with every body already walking, a
minute and a life was gone — and every still of it was correct. The same
blindness hid the whole-screen flash of a replaced layer (measured off the
compositor, 2026-09-20). A still is the right instrument for a picture
and the wrong one for a duration.

**Not taken.** A stills case with a wait in it (a wait is a still that
took longer; it still cannot see the frames between); asserting time
claims in the vitest suite (the sim has no clock, on purpose).

**Consequences.** `scripts/smoke.mjs` grows a stretch for every
real-time claim `CLAUDE.md` makes, and boots shaped (`place=street`,
`?keep` where a shaped run must be written). Its counterpart rule: a
reaction that lasts a tenth of a second is proved by a cropped frame
sequence, never a still.
