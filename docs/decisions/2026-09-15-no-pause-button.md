---
kind: decision
title: No pause button — the top edge is the gesture
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/config/input.ts
  - src/app/hud.ts
  - src/main.ts
---

# No pause button — the top edge is the gesture

**Decision.** The pause button came off the HUD; tapping the top edge of
the screen (`CONFIG.input.topEdge`, 56 px — the ball's ceiling is further
down than that on every phone in `npm run shots`) pauses, as does `P`.

**Why.** The Figma's HUD page: nothing may compete with the ball, and a
button in the corner of the lane is a target the thumb crosses.

**Amended 2026-09-22.** Tappable chrome nobody could see was the
visible-chrome rule broken the other way round, so a three-bar MENU GLYPH
sits top right where the hour was — a real button (a keyboard and a screen
reader get something to land on) that does exactly what the edge does, and
the one thing in the HUD that takes the pointer. The edge still works
([the hour is off](2026-09-22-the-hour-is-off-and-the-corner-glyph-says-where-the-pause-is.md)).

**Consequences.** `togglePause` in `main.ts` is the one door, and it is
also what a hidden tab, a blur under *Pause when you leave* and a lost
WebGL context call. Lives in [the HUD](../screens/hud.md) and
[the pause sheet](../screens/pause.md).
