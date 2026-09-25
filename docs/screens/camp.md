---
kind: screen
title: The Camp — W12
status: current
updated: 2026-09-24
verified: 5e6048ae02
figma: W12
source:
  - src/ui/screens/camp.ts
  - src/ui/screens/item.ts#kitStrip
---

# The Camp

The second tab, in three parts under a Segmented control pinned with the
title (the nav bar's accessory): **Survivors**, **Gear**, **Shop**. A row has
one home: yours in Gear, not yet yours in the Shop. The part shown is kept
across a redraw (`campAt`), so a change on a page pushed over the Camp comes
back on the part it was left on.

**Survivors.**
- THE ROSTER, a Deck of a Poster per survivor: the name, the hook, the kit
  as the fact; a shut row drained with its feat's progress, a hidden one
  *Unknown survivor*. The card in the middle is drawn LIVE in that
  survivor's own kit, in the display pose ([the live hero](../systems/render-stage-and-camera.md)).
- THE DOCK: the middle survivor's KIT STRIP (Slots: the shield with its
  mark, the pack, the pack's slots) over **Play · Halloway Street**
  (*Continue the night* while one waits); a shut survivor's dock is the way
  in. The part fits one screen.

**Gear.** *Shields · n of 11* (bare hands leading, a lost one drawn locked
with *With your fallen* or *Lost*, one another survivor holds *On the
Keeper*), *Balls · n of 10* (their stash counts), *Packs · n of 3* (*Worn*,
or whose), each a grid of Tiles two across. *The rest* — how many are still
in the Shop — goes there. *More*: **Perks** (every perk, two across),
**The horde**, **Drops**.

**Shop.** *For sale*: every priced row not yet yours, as Tiles, cheapest
first, the price tinted once it can be met. *Restock*: every ball that is
yours, three across, its count and a **Buy 5** that spends at once — the
count that moves is the confirmation, as on the ball's page. *Still to
earn*: the feat rows with their progress, the finds, the unrevealed.

**What a tap does.** A card coming to rest IS the survivor (`onSurvivor`,
their kit taken up, no redraw). The card in the middle →
[the survivor's page](item-survivor.md). A slot → [the picker](picker.md)
or [the pack page](item-pack.md). A tile → its page, where equipping,
buying (through the buy sheet) and replacing live behind the one button.
The scrap in any tab's nav bar, and on [the loadout](loadout.md), opens
the Camp on the Shop.

**On the free side** ([full game](full-game.md)): the gate card over the
real shelves, every tap the unlock sheet.

**Kit.** Segmented, Deck, Poster, Slots, Row, Group, Tile, Section header,
Button, the scrap glyph.

**Rules.** [the Camp is three parts](../decisions/2026-09-24-the-camp-is-three-parts.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[buying asks first](../decisions/2026-09-17-what-costs-something-asks-first.md) · the kits are
[the profile's](../systems/profile-and-save.md).
