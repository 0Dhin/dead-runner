---
kind: screen
title: A shield's page — W13
status: current
updated: 2026-09-25
verified: c1591f187c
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
  fallen (`replacePrice`, a quarter of its price, or of the lowest band for
  one found or earned), through the buy sheet (*Yours again once bought.*),
  or short of it the price and how much more; *Found on the road*.
- *What changes · against the Cordon*: paired bars, only what differs.
- *What it does*: its verbs in words.
- *Marks* and *Paint* (once yours): each paint a swatch of its body over
  the row's rim, *Worn*, *Wear*, a price.
- *With this shield*: the record; *Contracts with it*; *The way in*. One
  yours and not equipped, under a night that waits: *A mark bought is the
  next board's; a shield worn, the next night's.*

**What a tap does.** Equip → `equipPaddle` on whoever goes out next
(`Profile.survivor`), which the night takes up while it has not begun.
Replace → `replaceShield`. A mark → `buyMark`. A paint → `wearLook` /
`buyLook`. Each rebuilds the stack.

**Kit.** as [a ball's page](item-ball.md).

**Rules.** the page shows a trade ([shields](../systems/shields.md)) · no
two rows share a rim, so a paint keeps it · a lost shield is replaced,
never re-bought at full ([stash](../systems/stash-and-fallen.md)) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md).
