---
kind: screen
title: The picker — W4
status: current
updated: 2026-09-25
verified: 95c5fa0169
figma: W4
source:
  - src/ui/screens/picker.ts
---

# The picker

ONE sheet for every choice about what is carried: who goes out, a shield,
the bag's balls, the ball a night opens with. `pickerSheet`: a head pinned
over the tiles (a title, a count where one is due, the bag's SLOTS under it), the rows as
TILES two across, a note only where it changes what the player does next.
Its head's control is the × — or **Done** where a pick does not close it —
and it is put away as every sheet is ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)). A slot shows a
picture, tapping a slot opens the picker, tapping a picture picks it.

**The four.**
- *Choose a shield*: every shield row, bare hands leading, the equipped one
  marked, a locked one with its way in, a lost one *With your fallen* /
  *Lost*. An owned tile equips; an affordable price buys (before the night).
- *Who goes out*: everyone at the Camp, their portrait, full name,
  standing and traits, the one going out marked *Going out*, a wounded one
  saying so in the note; a tile sends them out. A note under: a wound is a
  life short, and heals a night someone else goes out.
- *Open the night with* (`ballPicker`): the Standard and every ball that
  is yours, the one the kit holds *Picked*, never *Equipped*; a pick closes it.
- THE BAG (`packPicker`): the slots across the top (a ball tapped OUT),
  every ball that is yours tapped IN while there is room, **Done** in the
  head. Redrawn in place on every change, keeping its scroll; the screen
  under it redrawn on close.

A ball's tile (`stockTile`, both of the last two) says how many the stash
can still spare, or *Buy · 20* where it cannot: the tap buys one and takes
it, with no sheet first — the ball is cheap and the count that moves is the
confirmation ([stash](../systems/stash-and-fallen.md)). `openBag` and
`openBall` open them from anywhere, the Camp's pages and the loadout alike.

**Where it opens from.** Every slot on [the loadout](loadout.md),
[a person's page](item-survivor.md), [the Camp's dock](camp.md)
and [the bag's page](item-pack.md), before a night begins. A pick on the
loadout is the run's tonight and the profile's after.

**Kit.** Sheet head, Tile, Slots, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md) (*Equipped*, *Picked*).
