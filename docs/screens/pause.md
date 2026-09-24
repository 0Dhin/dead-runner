---
kind: screen
title: Paused — W9
status: current
updated: 2026-09-24
figma: W9
source:
  - src/ui/screens/run.ts
  - src/main.ts
---

# Paused

A sheet over the live board (scrim 0.35, the material blurred): the game is
never gone, and it is the one screen under which the board's chrome stays
drawn. Reached by tapping the top edge (`CONFIG.input.topEdge`), the menu
glyph in the HUD's corner, `P`, or by the app itself — a hidden tab or a
blur with *Pause when you leave* on, a lost WebGL context.

**Top to bottom.**
- *Paused*, and where: *Halloway Street · Medium · board 3 of 6 · 01:00*
  (*· Wave 14* on a siege).
- A group: *Score*, *Lives*, *Shield* (*2 of 3 pips*, teal while any),
  *Scrap this night* (not on a siege — it is the night's, half of it the
  fallen's if it ends here), *Holding* with the perks in the perk tone.
- **Resume** (Filled).
- **Leave for now** (Gray) — not on a siege.
- **Give up the night** (Destructive), or **End the run** on a siege.
- A footnote: *Leave for now keeps the night waiting on Tonight. Give up
  and it ends.* / *Ending the run banks the score as it stands.*

**What a tap does.** Resume → `paused = false`, the board uncovered. Leave
for now → `suspend()`: the board stops, the run is written to `zb.run`,
Tonight shows the night's one card over *Continue*. Give up → the CONFIRM
sheet (`giveUpSheet`, the one confirm in the game): *Scrap banked* (half of
what the night earned), *Your fallen keeps* (the pack, the rest, the
shield), *Score and perks · Gone* in red, a Destructive *Give up the night*
and a Gray *Keep it*; on a siege *Score · Banked as it stands* off the sim's
own score and *Keep going*. Confirmed → `giveUp()`: the open board is folded,
the night banked, the [overrun screen](overrun.md) says *You walked away*.

**Kit.** Row, Group, Button, Footnote; the sheet's grabber is the shell's.

**Rules.** [a destructive button must buy something](../decisions/2026-09-17-a-destructive-button-must-buy-something.md) ·
[no pause button](../decisions/2026-09-15-no-pause-button.md) · giving up is
falling ([stash and the fallen](../systems/stash-and-fallen.md)) · a siege is
a sitting ([lodge and siege](../systems/lodge-and-siege.md)).

**Replaced** a Leave/Abandon pair that both ended the night
([log](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md)).
The design's three switches were never built here; they live on
[Settings](settings.md).
