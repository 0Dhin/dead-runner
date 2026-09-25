---
kind: decision
title: The counting is the tray's, and every transient card is a rail under the margin
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/styles.css
---

# The counting is the tray's, and every transient card is a rail under the margin

**Decision.** Counts live in a TRAY in the apron: lives and pips left, what is
on right. Every transient card is a RAIL under the margin — three deep, its
kind a dot, a repeat a count, the lowest rank dropped — and a board is named
when first seen. Lives in [the HUD](../screens/hud.md).

**Why.** A count has to be READ: a rim pip is 20 × 4 CSS px on a target that
slides. Pierce had no readout anywhere. The apron is the one band never played
in. The rail replaced one line across the lane in 26 px caps, one slot deep: a
hard board raises 8–13 cards and a quarter to a third were wiped unread.

**Not taken.**
- Red hearts (red is the breach line's); a spent glyph that vanishes (the row twitches).
- No card for a drop caught (right for blast and pierce, which the tray counts; wrong for multi, which is not held).
- A stack of reused nodes (text rewritten under a card reads as a glitch).
