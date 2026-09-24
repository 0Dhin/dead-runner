---
kind: decision
title: S3 — the title where the paddle serves
status: rejected
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/screens/start.ts
---

# S3 — the title where the paddle serves

**Decision.** Not built: the diegetic title with no button, where the
paddle sits at the thumb line with a ball on it and dragging starts the
game.

**Why.** It is the most characterful of the three start screens and the
only one that can leave a player on a screen with nothing to press. It is
kept for a playtest, and goes in when one asks for it. The title also has
to carry the gesture a browser wants before sound and fullscreen, which a
button does plainly.

**Consequences.** S1 and S2 are one screen with two amounts of earned
state ([the title](../screens/title.md)); W1 is dead by the design's own
note, S2 doing its job.
