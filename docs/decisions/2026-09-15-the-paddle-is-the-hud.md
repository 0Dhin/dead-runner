---
kind: decision
title: The paddle is the HUD
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/render/paddle.ts
---

# The paddle is the HUD

**Decision.** One rule places everything: ON THE BEARER if it changes
during a rally, in the MARGIN if it is only checked between rallies. The
shield pips are lit segments of the shield's top rim in two spans clear of
the helmet, the blast charges are canisters on the bearer's back, an
active's charges are the shield's side frames, a drop state is the hue of
the lit rim, and a bearer with no pips left sags. The margin keeps the
score and a hairline of the board's progress and DIMS to 30 % while a ball
is in flight (out over 120 ms on the serve, back over 180 on the catch).

**Why.** The Figma's HUD page (29:2): the eyes are on the paddle during a
rally, so the readouts that change during one belong there, and anything
in the margin is a glance away from the ball. Off it went the best score
(a second number nothing responds to), the board's title (read once — a
card at the opening), "N left" (the horde is on screen), the pierce and
blast chips (a second copy of the ball's glow and the bearer's canisters)
and the emoji hearts (rendered differently on every device beside an
art-directed diorama).

**Not taken.** H3a, the margin GONE mid-rally ([rejected](2026-09-15-h3a-the-margin-gone-mid-rally.md)).
Tap-to-spend a blast charge ([rejected](2026-09-15-tap-to-spend-a-blast-charge.md)).
The word *paddle* on screen — the player's word is SHIELD, everywhere.

**Consequences.** The COUNT later left the bearer for the tray
([the counting is the tray's](2026-09-20-the-counting-is-the-trays.md)) —
the rule followed, not broken; the hour left the margin
([the hour is off](2026-09-22-the-hour-is-off-and-the-corner-glyph-says-where-the-pause-is.md)).
The fade is the real-time harness's to prove. Lives in
[the HUD](../screens/hud.md) and [the bearer](../systems/render-bearer.md).
