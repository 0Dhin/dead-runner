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

The second tab: a ROSTER of survivors, a dock, a shop and the shelves. A
between-night page (scrim 0.82, the tab bar, scrap in the nav bar).

**Top to bottom.**
- THE ROSTER, a Deck: a Poster per survivor row, eyebrow *Survivor*, the
  name with a chevron, the hook as the line, the kit as the fact (*The
  Cordon · Rucksack · Frost ×2*); a shut row drained with *Locked* and the
  feat's progress as its fact, a hidden one *Unknown survivor* with no way
  in. The card in the middle is drawn LIVE in that survivor's own kit
  (`liveCard`, `render/hero.ts`), the plate cleared when it leaves.
- THE DOCK: the survivor in the middle's KIT STRIP (Slots: the shield with
  its mark, the pack with its size, the pack's slots) over a Filled
  **Play · Halloway Street** (*Continue the night* while one waits); a
  shut survivor's dock is the feat row or the way in.
- THE SHOP: *For sale* — every priced row not yet yours (shields, balls,
  packs, survivors), cheapest first, a small Tinted price that opens the
  buy sheet, or the price in quiet ink until it can be met; *Restock* —
  every ball row that is yours with its count and *Buy 5 · ⬡ 225*;
  *Still to earn* — feat rows with *n of m*.
- The SHELVES under headers with the count earned and *See all*: *Shields
  · 3 of 11* (bare hands leading; a shield another survivor holds says *On
  the Keeper*), *Balls · 4 of 10* (a ball that is yours says how many are
  in the stash), *Perks · 15 to draft* (the footprint glyph, the odds as a
  note).
- *More*: *Places* (*2 of 6 open · 3 of 9 beaten*), *The horde* (*2 of 3
  met*), *Drops*, and *Collected · n of m rows* as a fact.

**What a tap does.** A card coming to rest (`onSettle`) is the survivor:
`onSurvivor` takes them up with their kit, no redraw, and the hero moves to
the card. The card in the middle → [the survivor's page](item-survivor.md).
A kit slot → [the picker](picker.md) (the shield's, the pack's) or [the
pack page](item-pack.md). A shop price → the buy sheet, then `onProfile`
with the trail. Every tile OPENS ITS PAGE; equipping and buying live behind
the page's one button and on the dock. *See all* → the whole table two
across.

**On the free side** ([full game](full-game.md)): the gate card over the
real shelves, every tile locked and every tap the unlock sheet, nothing
equipped.

**Kit.** Deck, Poster, Slots, Row, Group, Shelf, Tile, Section header,
Button, Footnote, the scrap glyph.

**Rules.** [the collection is a roster](../decisions/2026-09-24-the-collection-is-a-roster.md) ·
[the collection is shelves and pages](../decisions/2026-09-17-the-collection-is-shelves-and-pages.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[buying asks first](../decisions/2026-09-21-buying-asks-first.md) ·
[visible chrome is tappable chrome](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md).

**Replaced** a Survivor row, a Pack row, a collector's count as the page's
header and three shelves whose tiles said the state, the way in and the
count on one line each ([log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md));
before that a segmented control over one shelf ([log](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md)).
