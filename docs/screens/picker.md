---
kind: screen
title: The picker — W4
status: current
updated: 2026-09-25
verified: 16ce01ee44
figma: W4
source:
  - src/ui/screens/picker.ts
---

# The picker

ONE sheet for every choice about what is carried: who goes out, a shield,
the pack, the ball for a board. `pickerSheet`: a head pinned over the tiles (a
title, a count where one is due, the pack's SLOTS under it), the rows as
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
- *Ball for the next board* (`chooseBallFor(node)`): what can be PLAYED —
  the Standard and every ball still in the pack, *Good here* on one right
  for the board (`goodOn`), the one held *Picked*, never *Equipped*.
- THE PACK (`packPicker`): the slots across the top (a packed ball tapped
  OUT), every ball that is yours tapped IN while there is room and stock,
  **Done** in the head. Redrawn in place on every change, keeping its
  scroll; the screen under it redrawn on close.

**Where it opens from.** Every slot on [the loadout](loadout.md),
[a person's page](item-survivor.md), [the Camp's dock](camp.md)
and [the pack page](item-pack.md), and the Ball row on
[the board preview](board-preview.md). A pick on the loadout is the run's
tonight and the profile's after.

**Kit.** Sheet head, Tile, Slots, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md) (*Equipped*, *Picked*).
