---
kind: screen
title: Paused — W9
status: current
updated: 2026-09-25
verified: a285cb67e5
figma: W9
source:
  - src/ui/screens/run.ts#paused
  - src/ui/screens/run.ts#giveUpSheet
---

# Paused

A sheet over the live board: the game is never gone, and it is the one
screen under which the board's chrome stays drawn. Reached by the top edge
(`CONFIG.input.topEdge`), the HUD's menu glyph, `P` or Escape, or by the
app — a hidden tab, a blur with *Pause when you leave* on, a lost WebGL
context.

**Top to bottom.**
- *Paused*, and where (the place, tier, board, hour; the wave on a siege).
- A group: *Score*, *Lives*, *Shield*, *Scrap this night* (not on a siege),
  *Holding* the perks.
- **Resume** (Filled).
- **Leave for now** (Gray) — not on a siege.
- **Give up the night** (Destructive), or **End the run** on a siege.

**What a tap does.** Resume → the board uncovered, and so does putting the
sheet away any other way — a drag, its grabber, Escape, the system's back —
but never a tap on the board behind it, where a thumb reaching for the
shield would land
([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).
Leave for now → `suspend()`: the run is written down and Tonight shows its
one card over *Continue*. Give up → THE CONFIRM sheet, the one in the game:
what banks (half the night's scrap), who is left on the road holding out
and for how many nights, what they keep, what is gone, a Destructive *Give
up the night* and a Gray *Keep it*; put away, it keeps it. On a siege it is
*End the run?*: the score banked as it stands, a Destructive *End the run*
and a Gray *Keep going*. Confirmed → `giveUp()` and [the
overrun](overrun.md) says *You walked away* (a siege, *You stood down*).

**Kit.** Sheet head, Row, Group, Button, Footnote.

**Rules.** [a destructive button must buy something](../decisions/2026-09-17-what-costs-something-asks-first.md) ·
[no pause button](../decisions/2026-09-15-no-pause-button.md) · giving up is
falling ([stash](../systems/stash-and-fallen.md)) · a siege is a sitting
([lodge and siege](../systems/lodge-and-siege.md)) · the design's three
switches live on [Settings](settings.md).
