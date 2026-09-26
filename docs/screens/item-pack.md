---
kind: screen
title: The bag's page — W13b
status: current
updated: 2026-09-25
verified: 0228dd67b0
figma: W13b
source:
  - src/ui/screens/item.ts#packPage
  - src/ui/screens/picker.ts#packPicker
---

# The bag's page

Where a survivor's bag is filled (`packPage`): the bag worn, its slots, and
the three bags. Reached from the bag's slot in a kit strip, on
[a survivor's page](item-survivor.md) and [the Camp's dock](camp.md), and
from a bag's tile in the Camp's Gear or Shop; its back chevron names
where. PACK is the code's word, BAG the player's.

**Top to bottom.**
- THE HERO: the bag photographed, a chip of what it holds (*Three balls
  more.*), *Bag · Worn*.
- *In the bag* (*tonight* on the road): the Slots holding its balls — the
  ones beside the ball the night opens with, which is the kit strip's own
  slot — the empty ones dashed; on the road, what is left of them.
- *Bags*: the three tiers with their portraits and how many they hold —
  *Worn*, *Wear*, a price through the buy sheet, or the feat's progress.

**What a tap does.** A slot → [the bag's picker](picker.md), where a ball
is put in, taken out, or bought with the tap when the stash has none to
spare; on the road a ball opens its page, since a bag on the road stays as
it went out. *Wear* → `wearPack`; a price → `buyPack`.

**Whose kit**: the page is for whoever's kit strip opened it, or whoever
goes out next. **Which kit** (`kitInUse`): a night under way is walked with
the survivor it went out as, and their bag is the run's until it ends;
otherwise the profile's for that survivor. A siege touches nobody's.

**Kit.** Slots, Row, Group, Section header, Button, Footnote, Chip.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
the bag is an object earned like a row, and a ball is spent when it is
lost ([stash](../systems/stash-and-fallen.md)).
