---
kind: screen
title: A shield's page — W13
status: current
updated: 2026-09-24
figma: W13
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/picker.ts
---

# A shield's page

`paddlePage`: W13's rhythm for a shield — the player's word everywhere on
screen for the code's `paddle` row. Inline nav bar (*Shields* back), the
tab bar live, scrim 0.82.

**Top to bottom.**
- THE HERO: the shield photographed alone and facing the lens, or two open
  palms for bare hands; the chip — *Equipped* (state), *Yours*, *Locked*,
  *With your fallen* / *Lost* (tint).
- The name, the eyebrow (*Shield · Equipped*, *Shield · Yours*, *Shield ·
  500 scrap*, *Shield · With your fallen*), the line.
- THE ONE ACTION: **Equip** (Filled) when yours and not equipped; *Equipped*
  Gray and disabled; **Buy · ⬡ 500** or the disabled price with the
  nearest-pay footnote; **Replace · ⬡ 200** for a shield lost to the
  fallen (`replacePrice`, 0.4 of its band), through the buy sheet;
  *Found on the road*.
- *What changes · against the Cordon* as paired bars: Width, Weight, Angle
  off the edge, Faster per catch, Bodies slide off, Hurts what leans on it
  — only the rows that differ.
- *What it does*: holds the ball, hurts what leans, the shove and its
  charges, unfolds with the rally, open in the middle, draws the horde,
  bends with the swing, never gets frantic.
- *Marks* (once yours) — the ladder, as on a ball's page.
- *Paint* (once yours): *As issued* and each paint as a swatch of its body
  over the row's rim, with *Worn*, *Wear*, a price or *n short*.
- *With this shield*: the record (got through in place of balls lost).
- *Contracts with it*; *The way in*; *A change is the next board's.*

**What a tap does.** Equip → `equipPaddle`: the profile's kit for the
survivor shown (`withKit`), and the run's tonight while that survivor is
the run's and the night is not under way; the stack is rebuilt. Replace →
the buy sheet, then `replaceShield`. A paint → `wearLook` / `buyLook`.

**Kit.** as [a ball's page](item-ball.md).

**Rules.** every shield is a sidegrade and the page shows a trade
([shields](../systems/shields.md)) · no two rows share a rim colour, so
the paint keeps the rim · a lost shield is replaced, never re-bought at
full ([stash and the fallen](../systems/stash-and-fallen.md)) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md).

**Replaced** six CSS boxes for a panel and a rim (the shields have been
photographed since they became objects, 2026-09-22 — [studio and art](../systems/studio-and-art.md)).
