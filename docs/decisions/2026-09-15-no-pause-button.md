---
kind: decision
title: No pause button in the lane — the top edge pauses, and a menu glyph stands where the hour was
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/config/input.ts
  - src/app/hud.ts
---

# No pause button in the lane — the top edge pauses, and a menu glyph stands where the hour was

**Decision.** The top edge (`input.topEdge`) and `P` pause; the hour left the
margin, and a three-bar glyph stands where it was, a real button doing what
the edge does. Lives in [the HUD](../screens/hud.md).

**Why.** Nothing may compete with the ball, and a button in the lane is a target
the thumb crosses. But tappable chrome nobody can see is the visible-chrome rule
broken the other way. Nothing in play acts on the hour — the sky says it, the
board's card names it, the map says how far the night has gone — and a number
is on screen only where the player acts on it.

**Not taken.**
- A visible timer or countdown (a board ends when the horde is down, not on a clock).
- The hour as a rail card (the opening card has it).
