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

ONE sheet for every choice about what is carried: a survivor, a shield,
the pack, the ball for a board. `pickerSheet`: a sheet at scrim 0.4, a
title, a count where one is due, the pack's SLOTS across the top, the rows
as TILES two across, a note only where it changes what the player does
next, a Done where a pick does not close it. The ground dismisses it.

**The four.**
- *Choose a shield* (`choosePaddle`): every shield row as a tile
  (`paddleTiles`), bare hands leading the shelf, the equipped one marked,
  a locked one with its way in (a price with the scrap glyph, *Found on the
  road*, the feat), a hidden one an *Unknown shield* with the feat's
  progress, a lost one *With your fallen* / *Lost*. Tap an owned tile to
  equip; a priced one the player can afford to buy (before the night only).
- *Choose a survivor* (`chooseSurvivor`): the same for the survivors.
- *Ball for the Horde* / *Ball for the next board* (`chooseBallFor(node)`):
  what can be PLAYED — the Standard (*Never runs out*) and every ball still
  in the pack (*2 in the pack*), *Good here* in the tint on a ball right for
  the board ahead (`goodOn`), the one held wearing *Picked*, never
  *Equipped*. A tap picks it for that board alone.
- THE PACK (`packPicker`): the pack's name as the title, *2 of 6*, the
  slots across the top (a packed ball tapped OUT), every ball row that is
  yours as a tile tapped IN while there is room and stock (*3 packed · 2
  left*, *None in the stash*, *Good here*), a note (*Tap a ball to pack it…*
  / *The Standard never runs out…*), **Done**. The sheet is REDRAWN IN PLACE
  on every change (`shell.replace`) and the screen under it redrawn on
  close.

**Where it opens from.** Every slot on [the loadout](loadout.md), the kit
strip on [a survivor's page](item-survivor.md) and the collection's dock
([collection](collection.md)), the pack page's slots ([the pack](item-pack.md)),
and the Ball row on [the board preview](board-preview.md). `chooser` in
`main.ts` is the loadout's wiring: a pick is the run's tonight and the
profile's after, a buy goes through `spend` and redraws the sheet.

**Kit.** Tile, Slots, Button, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md) (*Equipped*, *Picked*).

**Replaced** four grammars — a row-and-sheet for the survivor and the
shield, a list of steppers for the pack (twice), a tile sheet for the
board's ball — [log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md).
