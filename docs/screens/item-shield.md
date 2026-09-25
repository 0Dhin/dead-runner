---
kind: screen
title: A shield's page — W13
status: current
updated: 2026-09-25
verified: 1c40ceaa1f
figma: W13
source:
  - src/ui/screens/item.ts#paddlePage
---

# A shield's page

`paddlePage`: W13's rhythm for a shield — the player's word everywhere on
screen for the code's `paddle` row. The tab bar live; the back chevron and
the tab say where it was opened from ([the Camp](camp.md), Contracts, a
body's page, a kit strip on the road).

**Top to bottom.**
- THE HERO: the shield photographed alone and facing the lens, or two open
  palms for bare hands; *Equipped*, *Yours*, *Locked*, *With your fallen* or
  *Lost*.
- The name, the eyebrow, the line.
- THE ONE ACTION: **Equip**; *Equipped*, disabled; **Buy** or the disabled
  price with the nearest-pay footnote; **Replace** for a shield lost to the
  fallen (`replacePrice`, a quarter of its band), through the buy sheet, or
  short of it the price and how much more; *Found on the road*.
- *What changes · against the Cordon*: paired bars, only what differs.
- *What it does*: its verb and weight in words.
- *Marks* and *Paint* (once yours): each paint a swatch of its body over
  the row's rim, *Worn*, *Wear*, a price.
- *With this shield*: the record; *Contracts with it*; *The way in*.

**What a tap does.** Equip → `equipPaddle`: the kit of the survivor shown,
and the run's tonight while that survivor is the run's and the night has
not begun. Replace → `replaceShield`. A paint → `wearLook` / `buyLook`.
Each rebuilds the stack.

**Kit.** as [a ball's page](item-ball.md).

**Rules.** the page shows a trade ([shields](../systems/shields.md)) · no
two rows share a rim, so a paint keeps it · a lost shield is replaced,
never re-bought at full ([stash](../systems/stash-and-fallen.md)) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md).
