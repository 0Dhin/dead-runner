---
kind: screen
title: Board cleared — the ceremony
status: current
updated: 2026-09-24
figma: none (the HUD page's cleared state)
source:
  - src/ui/screens/run.ts
  - src/main.ts
---

# Board cleared

The card between a cleared board and the map, PLAYED as a ceremony rather
than printed: cues on a wall clock, a rolling score, stars lit one by one,
the verdict answering. Scrim 0.55, over the street, after the 900 ms
punch-in during which the bearer grounds the shield and the ball flies home
([render bearer](../systems/render-bearer.md)). A tap anywhere lands the
whole card; reduced motion gets it finished.

**Top to bottom, in cue order.**
- *Halloway Street cleared* stamps in at 0.
- The score, from the rally's subtotal, at 260; *n put down* at 380.
- *Board cleared +N* at 800 and *Lives in hand × n +N* at 1120, the number
  ROLLING to take each (two gears: an exponential that snaps the last
  points, floored so a bonus arrives).
- The three stars at 1400, lit at 1500, 1760, 2020; three earned pulses
  the row.
- The VERDICT at 2180 (`CONFIG.score.verdicts`: *Still standing.* / *The
  shield held.* / *Not one through.*).
- *Cullers · done* in the tint for a contract finished on this board (off a
  projection of the night), and *Your pack is back · …* when the fallen
  went down here, at 2300.
- **Take stock** (the node owes a draft, a find or a trade) or **The road
  on** (Filled) at 2420 — tappable from the first frame, revealed last.

**What a tap does.** The button → `betweenBoards()`: the draft, the find,
the trader, or the map. Any earlier tap skips to the finished card; the
finale then plays only the total and the verdict.

**Sound.** `RunActions.finale` cues the count's ticks, each roll landing,
the total, each star or its muted note, the verdict ([audio](../systems/audio.md)).

**Kit.** Button; the card is the screen's own layout (`run.css`).

**Rules.** the tally is played, not printed; a contract is said the board
it happens ([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md));
the ceremony is presentation the sim never learns of ([run](../systems/run.md)).

**Replaced** a printed card (2026-09-17, [log](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md)).
`scripts/smoke.mjs` proves the roll reaches the sim's total and the stars
light ([instrument](../instruments/smoke.md)).
