---
kind: decision
title: A visible timer in the HUD
status: rejected
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/app/hud.ts
---

# A visible timer in the HUD

**Decision.** Not taken: a clock or a countdown on the board, in place of
the hour that left the margin.

**Why.** Nothing in play acts on time: a board ends when the horde is put
down, not when a clock runs out, and a number is on screen only where the
player does something with it. The sky says the hour, the board's card
names it at the opening, the map says how far the night has gone; the dev
readout under `f` carries the clock for whoever tunes the sky.

**Consequences.** See [the hour is off](2026-09-22-the-hour-is-off-and-the-corner-glyph-says-where-the-pause-is.md).
