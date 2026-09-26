---
kind: decision
title: A survivor moves as their role, their build and their traits say
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/roles.ts
  - src/config/traits.ts
  - src/meta/look.ts#mannerOf
  - src/render/bearer.ts
---

# A survivor moves as their role, their build and their traits say

**Decision.** Each role moves in a KIND of its own, not a degree: a step
style, an idle on show and a cheer (`Motion.step`, `show`, `cheer`), the
machine in stop-motion. Each person moves by a MANNER folded from their
build's weight and their traits (`Look.manner`): stiller or more restless,
heavier or lighter, a tilt, a proud chest, a habit on show, low hours.
All of it is the rig's poses and eases; the board never sees any of it.
Lives in [the bearer](../systems/render-bearer.md) and
[survivors](../systems/survivors.md).

**Why.** The user wanted survivors that really feel different, with
character traits in how they move. Every role ran the same generators with
other numbers, so a Sentry and a Scout differed only in how deep and how
springy; on show everyone stood in one pose; traits and builds moved
nothing. The traits already name a temperament (a deadeye, a scrounger, a
night owl), so a trait's mannerism is the cheapest character there is.

**Not taken.**
- Animation clips or a skinned rig: poses on the table the horde shares are the rig ([decision](2026-09-13-bodies-are-boxes-in-two-draws.md)).
- Mannerisms that change the shield's reach or timing: the thumb is the player's; the sim's box never moves for a pose.
- A gait by body (masc, fem): character is the role's and the person's, never the body's.
- A cheer with the shield raised: the shield stands grounded on a cleared board, and the free arm reads.

**Consequences.** A look is keyed on its sitter's traits, so a rank's new
trait re-draws the person. The rig learns the hour only as past midnight or
not (`PaddleRig.hour`).
