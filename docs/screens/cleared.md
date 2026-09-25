---
kind: screen
title: Board cleared — the ceremony
status: current
updated: 2026-09-25
verified: 2d97327292
figma: none (the HUD page's cleared state)
source:
  - src/ui/screens/run.ts#cleared
  - src/ui/screens/run.ts#ceremony
---

# Board cleared

The card between a cleared board and the map, PLAYED as a ceremony rather
than printed, over the street after the 900 ms punch-in in which the bearer
grounds the shield and the ball flies home
([render bearer](../systems/render-bearer.md)). A tap anywhere lands the
whole card — a ceremony is a reward, never a wait; reduced motion gets it
finished.

**Top to bottom, in cue order.**
- *Halloway Street cleared*, the score, *n put down*.
- *Board cleared +N* and *Lives in hand × n +N*, the score ROLLING to take
  each.
- The three stars, lit one by one; the VERDICT (`CONFIG.score.verdicts`:
  *Still standing.* / *The shield held.* / *Not one through.*).
- *Cullers · done* for a contract finished on this board (off a projection
  of the night); *Your pack is back* when the turned fallen went down here,
  or *Lee held out · coming home with …* when the board cleared was the
  one someone was holding out on.
- **Take stock** (a draft, a find or a trade is owed) or **The road on** —
  tappable from the first frame.

**What a tap does.** The button → the draft, the find, the trader or the
map. An earlier tap skips to the finished card, and the finale then plays
only the total and the verdict ([the endings](../systems/audio-score-and-air.md)).

**Kit.** Button; the card is the screen's own layout (`run.css`).

**Rules.** a contract is said the board it happens · the ceremony is
presentation the sim never learns of ([run](../systems/run.md)) · the roll
reaching the sim's total is [the smoke's](../instruments/smoke.md) to prove.
