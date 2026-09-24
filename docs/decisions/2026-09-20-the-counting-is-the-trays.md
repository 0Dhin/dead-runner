---
kind: decision
title: The counting is the tray's
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/styles.css
  - src/ui/icon.ts
---

# The counting is the tray's

**Decision.** What is DRAWN ON the bearer stays his — the rim's colour,
the sag at no pips, the canisters on his back as objects — and the COUNT
moves to a TRAY in the apron under the breach line: lives and shield pips
left, and everything that is ON right (the pierce lance, armed alone and
running over an emptying fuse; blast canisters; an active's charges; the
Relief's watch glyph). The lives left the margin in the same change, so
every fact has one home.

**Why.** A count has to be READ, and the bearer is a poor place to read one
from: measured at 3× on a phone, a rim pip is 20 × 4 CSS px and a canister
3 × 7, on a target that slides across the lane and leans as you drag it.
The lives were 2 × 11 px marks at 30 % opacity mid-rally, which is exactly
when one goes. Pierce had NO readout anywhere: armed on the catch and
opening only at the first contact, the ball's glow said nothing for the
whole wait, and a window whose end you cannot see is a window you cannot
spend. The apron is the only band on screen never played in (50 CSS px on
the shortest phone, 68 on a desktop), so `pointer-events: none` and only
what is checked between rallies. This is [the paddle is the HUD](2026-09-15-the-paddle-is-the-hud.md)
followed, not broken.

**Not taken.** Red hearts (red is the breach line's and the eyes', and a
row of red hearts sat an inch under the red line — tried and put back to
`--ink`, pips `--state`). A vanishing spent glyph (the row reflows and
reads as twitching; it stays at 16 %). Three wordings of the Relief's
watch (the live question is only "is it driving right now"; the reasons
are the opening card's).

**Consequences.** At its busiest (five lives, four pips, three charges,
the Ram and the Relief) the two sides clear each other by 34 px on a 375
phone, the `tray` still. The lives marks are DERIVED off the perks' table.
Lives in [the HUD](../screens/hud.md).
