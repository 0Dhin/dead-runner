---
kind: decision
title: One picker, and slots everywhere
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/ui/screens/picker.ts
  - src/ui/kit/slots.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/item.ts
  - src/main.ts
---

# One picker, and slots everywhere

**Decision.** A SLOT SHOWS A PICTURE, TAPPING A SLOT OPENS THE PICKER,
TAPPING A PICTURE PICKS IT — the one grammar for a survivor, a shield,
the pack and a board's ball. The picker (`pickerSheet`) is a sheet of the
rows as tiles with a title, a count where one is due and, for the pack,
the slots across the top; the pack picker redraws in place on every tap
and redraws the screen under it when it closes. Every slot on the loadout,
on a survivor's page and on the collection's dock opens one; the
collection's pages keep their one button for the deep path. The Stepper
is Dread's alone.

**Why.** The user's call: "easier to select the balls to be in our
backpack and how selecting our items works … in a consistent way". Four
grammars chose the same kinds of thing four ways — a row-and-sheet for
the survivor and the shield, a list of steppers for the pack (twice, on
the loadout and in the collection), a tile sheet for the board's ball —
and a stepper counted a thing the player wanted to SEE.

**Not taken.** A stepper per ball. A picker that closes on every pack
change (packing is several taps). Equipping on the collection's tiles
(a tile opens its page).

**Consequences.** `chooser` in `main.ts` wires the loadout's pickers (a
pick is the run's tonight and the profile's after; a buy through `spend`);
`equipActions`, `equipPaddle` and `openPackPicker(…, who)` wire a page's,
writing the PAGE's survivor's kit; `Between.onPackSet` is the pack's. The
loadout's four slot rows with dots, the Pack sheet of steppers and the
pack page's second list went. Lives in [the picker](../screens/picker.md)
and [the loadout](../screens/loadout.md).
