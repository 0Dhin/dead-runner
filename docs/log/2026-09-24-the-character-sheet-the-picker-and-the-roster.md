---
kind: log
title: The character sheet, the picker and the roster — and the roguelike's screens
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/ui/screens/loadout.ts
  - src/ui/screens/picker.ts
  - src/ui/screens/collection.ts
  - src/ui/screens/item.ts
  - src/ui/kit/slots.ts
  - src/ui/kit/stepper.ts
  - src/render/hero.ts
  - src/ui/screens/draft.ts
  - src/ui/screens/run.ts
  - src/ui/screens/tonight.ts
  - src/ui/screens/standings.ts
---

# The character sheet, the picker and the roster — 2026-09-24

The day the stash, the pack, the fallen, the walk, the trader, Dread, the
marks and the wardrobe landed ([stash and the fallen](../systems/stash-and-fallen.md),
[difficulty and Dread](../systems/difficulty-and-dread.md)) — and, in the
afternoon, the three calls the user made about how it all is shown.

## The roguelike's screens, in the morning

- The loadout got a **Pack** row with a Stepper sheet behind it, and the
  Ball row picked off what was packed; W6 got a **Ball** row and the fallen
  row (*Your fallen Keeper*); the map names the fallen's layer.
- The **trader** (W8b) in the find's shape: a ware a row, a small Tinted
  price or why not, *Walk on*.
- The endings: *What you carry* and *Walk on to the Park* over *Go home
  and bank it* on a dawn that can walk on; *Your fallen* and *Recovered
  from your fallen* on both; the give-up sheet saying what the fallen
  keeps ([the walk](../screens/walk.md)).
- Tonight's dock: the DREAD note with its Stepper in the note's own row,
  so Play never moves; a card whose place holds your fallen says so where
  its rule was; the Lodge's foot as a PODIUM and yesterday's standings
  under the dock (`meta/podium.ts`) — the space never shrinking as the
  deck is swiped.
- The item pages: a ball's page buys a lot at a time with no sheet and
  says its stash count in the eyebrow; a shield's page carries its MARKS
  ladder and its paints, a survivor's its outfits; a lost shield says
  *With your fallen* / *Lost* and sells a *Replace*; bare hands draw two
  palms on the shelf. Stats gained *The pack*. The briefing gained *Pack*.
  The rail gained the fallen's cards.

## The afternoon: three calls

**"We want it as a live hero."** A survivor's page became a CHARACTER
SHEET whose plate is the rig drawn live (`render/hero.ts`: the studio's
lens on a camera that sees one layer, rendered into a scissored corner
of the game's canvas and copied onto the page's canvas in the same task),
with a kit strip under it ([decision](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md)).
The loadout became the same sheet — the live hero over *Standing in*.
The pack's page became the inventory with the tier photographed (it had
a large numeral for a hero that morning).

**"Easier to select the balls to be in our backpack and how selecting our
items works … in a consistent way."** One picker for every choice and
slots everywhere ([decision](../decisions/2026-09-24-one-picker-and-slots-everywhere.md)):
the Slots component (a strip of plates, a dashed ring for an empty one, a
mark chip), the pack picker with the slots across the top and a tile
tapped in or out, the sheet redrawn in place. The morning's Pack sheet of
steppers, the pack page's second list of them and the loadout's four slot
rows with dots went; the Stepper is Dread's alone now.

**"Greatly improve how we show our survivor and how we can equip things …
different characters holding different items."** The collection became a
ROSTER ([decision](../decisions/2026-09-24-the-collection-is-a-roster.md)):
the survivors as a deck with the card in the middle drawn live in their
own kit, a card at rest the survivor, a dock with the kit strip over Play,
then a SHOP (*For sale*, *Restock*, *Still to earn*) that says what three
shelves could not — where a thing is bought — and the shelves beneath,
a shield another survivor holds saying *On the Keeper*. Every survivor
keeps a kit of their own (`Profile.kits`, v4 → v5 handing the one kit to
every survivor). The Survivor row, the Pack row and the collector's count
as the page's header went.

## What was not done

The marks were not measured on the counters instrument yet, and the
purchase and accounts were left to the user. Built on `dev`, not `main`.
