---
kind: decision
title: The paddle is a shield-bearer, posed not animated, and what changes in a rally is on him
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/render/paddle.ts
  - src/render/bearer.ts
---

# The paddle is a shield-bearer, posed not animated, and what changes in a rally is on him

**Decision.** The sim's box is drawn as a survivor braced behind a shield,
posed not animated: a side-step by distance, a sprung lean, arms solved onto
the handles. What changes in a rally is drawn ON him (pips, canisters, a hue,
a sag). Lives in [the bearer](../systems/render-bearer.md).

**Why.** A bar with a helmet and boots read as nothing; a body braced against a
crowd is the game's claim. Solved arms, because posed ones lose contact. The
eyes are on the bearer in a rally (the Figma's HUD page), and anything in the
margin is a glance away from the ball.

**Not taken.**
- A keyframed animation set (an asset per row, and the drag is continuous).
- The margin GONE mid-rally (H3a): a player must be able to glance at the score.
- The word *paddle* on screen (the player's word is shield).
