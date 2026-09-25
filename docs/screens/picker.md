---
kind: screen
title: The picker — W4
status: current
updated: 2026-09-24
figma: W4
source:
  - src/ui/screens/picker.ts
  - src/ui/screens/loadout.ts
  - src/main.ts
---

# The picker

ONE sheet for every choice about what is carried: a survivor, a shield, the
pack, the ball for a board. `pickerSheet`: a title, a count where one is
due, the pack's SLOTS across the top, the rows as TILES two across, a note
only where it changes what the player does next, a Done where a pick does
not close it. A slot shows a picture, tapping a slot opens the picker,
tapping a picture picks it.

**The four.**
- *Choose a shield*: every shield row, bare hands leading, the equipped one
  marked, a locked one with its way in, a lost one *With your fallen* /
  *Lost*. An owned tile equips; an affordable price buys (before the night).
- *Choose a survivor*: the same.
- *Ball for the next board* (`chooseBallFor(node)`): what can be PLAYED —
  the Standard and every ball still in the pack, *Good here* on one right
  for the board (`goodOn`), the one held *Picked*, never *Equipped*.
- THE PACK (`packPicker`): the slots across the top (a packed ball tapped
  OUT), every ball that is yours tapped IN while there is room and stock,
  **Done**. Redrawn in place on every change, the screen under it redrawn on
  close.

**Where it opens from.** Every slot on [the loadout](loadout.md),
[a survivor's page](item-survivor.md), [the collection's dock](collection.md)
and [the pack page](item-pack.md), and the Ball row on
[the board preview](board-preview.md). A pick on the loadout is the run's
tonight and the profile's after.

**Kit.** Tile, Slots, Button, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md) (*Equipped*, *Picked*).
