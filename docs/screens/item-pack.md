---
kind: screen
title: The pack's page — W13b
status: current
updated: 2026-09-25
verified: 8614478ccf
figma: W13b
source:
  - src/ui/screens/item.ts#packPage
  - src/ui/screens/picker.ts#packPicker
---

# The pack's page

The INVENTORY (`packPage`): the tier worn, its slots, the stash and the
three tiers. Reached from the pack's slot in a kit strip, on
[a survivor's page](item-survivor.md) and [the Camp's dock](camp.md), and
from a pack's tile in the Camp's Gear or Shop; its back chevron names
where.

**Top to bottom.**
- THE HERO: the pack photographed, a chip of its size, *Pack · Worn*.
- *In the pack* (*tonight* on the road): the Slots holding the packed
  balls, the empty ones dashed.
- *The stash*: every ball row that is yours as a row with its count.
- *Packs*: the three tiers with their portraits — *Worn*, *Wear*, a price
  through the buy sheet, or the feat's progress.

**What a tap does.** A slot → [the pack picker](picker.md); on the road a
packed ball opens its page, since a pack on the road stays packed. A stash
row → the ball's page, its back chevron the pack's name. *Wear* → `wearPack`; a price → `buyPack`.

**Whose kit**: the page is for whoever's kit strip opened it, or whoever
goes out next. **Which kit** (`kitInUse`): a night under way is walked with
the survivor it went out as, and their pack is the run's until it ends;
otherwise the profile's for that survivor. A siege touches nobody's.

**Kit.** Slots, Row, Group, Section header, Button, Footnote, Chip.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
the pack is an object earned like a row ([stash](../systems/stash-and-fallen.md)).
