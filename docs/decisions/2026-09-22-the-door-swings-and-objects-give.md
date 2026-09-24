---
kind: decision
title: The Door swings, an object gives, the Frame's opening is a pane wide
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/config/paddles.ts
  - src/render/paddle.ts
---

# The Door swings, an object gives, the Frame's opening is a pane wide

**Decision.** `ShieldBuild.swing` yaws the Door about its hinge on the
bearer's sprung lean, the free edge trailing and rocking back, the sim's
box unturned; `ShieldBuild.give` multiplies the catch's absorb (a
mattress sinks, a net gives, a rail barely moves); the Frame's opening
is a pane wide with the bearer kept in the middle by its rails.

**Why.** A door on one hinge that did not swing was a plank; a mattress
that did not sink was a board. The Frame's opening at 0.6 sat entirely
behind the bearer, since this camera puts him over the middle of every
shield, so it grew to 0.85 to be seen, and the rails run across it so he
carries it as he would.

**Not taken.** Spring overshoot on the lean (imprecise under the thumb).
The swing's `max` over a ball's radius at the free end (the sim's box
does not turn, and the picture may not say it does). Weight on the
ball's pace or weight as a perk (the ball's table; strength).

**Consequences.** A row's weight is the sim's ([shields](../systems/shields.md));
the swing's `max` at the free end sits at about a ball's radius. Lives in
[the bearer](../systems/render-bearer.md).
