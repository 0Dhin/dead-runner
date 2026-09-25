---
kind: screen
title: The collection — W12
status: current
updated: 2026-09-24
figma: W12
source:
  - src/ui/screens/collection.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/item.ts
  - src/ui/screens/fullgame.ts
  - src/render/hero.ts
---

# The collection

The second tab: a ROSTER of survivors, a dock, a shop and the shelves.

**Top to bottom.**
- THE ROSTER, a Deck of a Poster per survivor: the name, the hook, the kit
  as the fact; a shut row drained with its feat's progress, a hidden one
  *Unknown survivor*. The card in the middle is drawn LIVE in that
  survivor's own kit ([the live hero](../systems/render-stage-and-camera.md)).
- THE DOCK: the middle survivor's KIT STRIP (Slots: the shield with its
  mark, the pack, the pack's slots) over **Play · Halloway Street**
  (*Continue the night* while one waits); a shut survivor's dock is the way
  in.
- THE SHOP: *For sale* (priced rows not yet yours, cheapest first, a price
  in quiet ink until it can be met), *Restock* (every ball row that is
  yours, its count, *Buy 5*), *Still to earn* (feat rows with progress).
- The SHELVES: *Shields* (bare hands leading; a shield another survivor
  holds says *On the Keeper*), *Balls* (their stash counts), *Perks*.
- *More*: *Places*, *The horde*, *Drops*.

**What a tap does.** A card coming to rest IS the survivor (`onSurvivor`,
their kit taken up, no redraw). The card in the middle →
[the survivor's page](item-survivor.md). A slot → [the picker](picker.md)
or [the pack page](item-pack.md). A price → the buy sheet. A tile → its
page, where equipping and buying live behind the one button. *See all* →
the whole table.

**On the free side** ([full game](full-game.md)): the gate card over the
real shelves, every tap the unlock sheet.

**Kit.** Deck, Poster, Slots, Row, Group, Shelf, Tile, Section header,
Button, the scrap glyph.

**Rules.** [the collection is a roster, shelves and pages](../decisions/2026-09-24-the-collection-is-a-roster.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[buying asks first](../decisions/2026-09-17-what-costs-something-asks-first.md) · the kits are
[the profile's](../systems/profile-and-save.md).
