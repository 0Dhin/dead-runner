---
kind: screen
title: The pack's page — W13b
status: current
updated: 2026-09-24
figma: W13b
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/picker.ts
---

# The pack's page

The INVENTORY (`packPage`): the tier worn, its slots, the stash and the
three tiers. Reached from the pack's own slot in a kit strip — on
[a survivor's page](item-survivor.md) and [the collection's dock](collection.md).
Inline nav bar (*Collection* back), the tab bar live.

**Top to bottom.**
- THE HERO: the pack photographed big on the fallen's colour, a chip *6
  balls*, the eyebrow *Pack · Worn*, the line.
- *In the pack* (or *In the pack tonight* on the road): the pack's slots
  (Slots) holding the packed balls' portraits, the empty ones dashed; a
  footnote — *Tap a slot to pack. Everything your fallen carries away
  rides in it.* / *A pack on the road stays packed. The next night packs
  again.*
- *The stash*: every ball row that is yours (never the Standard) as a
  navigation row with its hook and count, or *Nothing yet*; *More are
  bought on their pages.*
- *Packs*: the three tiers as rows with their portraits — *Satchel · 3
  balls* with *Worn* (state chip), *Wear* (small Tinted), a price through
  the buy sheet, or the feat's progress.

**What a tap does.** A slot → [the pack picker](picker.md), redrawn in
place on every change and the page rebuilt on close; on the road a packed
ball opens its page and an empty slot is a fact. A stash row → the ball's
page. *Wear* → `wearPack`; a price → the buy sheet, then `buyPack`.

**Which kit.** `kitInUse`: a night under way (waiting, or a walk's later
leg) is walked with the survivor it went out as, and THEIR kit is the run's
(`c.run.carried`, `c.run.slots`) until it ends; otherwise the profile's for
that survivor (`packFor`, `packSlots`). A siege touches nobody's.

**Kit.** Slots, Row, Group, Section header, Button, Footnote, Chip.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
the pack is an object the bearer wears and a tier earned like a row
([stash and the fallen](../systems/stash-and-fallen.md)).

**Replaced** a page with a large numeral for a hero and a second list of
steppers ([log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)).
The row under the survivor on the hub that opened it is gone with the
roster; the kit strip's slot is the way in.
