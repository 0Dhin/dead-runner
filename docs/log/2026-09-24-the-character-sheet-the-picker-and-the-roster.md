---
kind: log
title: The character sheet, the picker and the roster
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/render/hero.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/picker.ts
  - src/ui/screens/collection.ts
  - src/ui/kit/slots.ts
  - src/meta/profile.ts
  - src/meta/run.ts
---

# The character sheet, the picker and the roster (2026-09-24, the afternoon)

Three calls the user made about how the roguelike is shown, in order.

1. **"We want it as a live hero"** (`5496d8e`). A survivor's page became a
   character sheet whose plate is the rig drawn live
   ([decision, one renderer in the shell](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md));
   `zoom` 1.3 because the studio's frame cropped the held ball. The pack's
   page became the inventory with the tier photographed — it had a large
   numeral for a hero that morning.
2. **"Easier to select the balls to be in our backpack and how selecting
   our items works … in a consistent way"** (`a5bd774`). One picker for
   every choice and slots everywhere
   ([decision](../decisions/2026-09-24-one-picker-and-slots-everywhere.md));
   the loadout became the character sheet. The morning's Pack sheet of
   steppers, the pack page's second list and the loadout's slot rows went.
3. **"Greatly improve how we show our survivor and how we can equip things
   … different characters holding different items"** (`3faaa80`). The
   collection became a roster
   ([decision](../decisions/2026-09-24-the-collection-is-a-roster.md)) and
   every survivor holds their own kit
   ([decision, a shield may be held by several](../decisions/2026-09-24-the-collection-is-a-roster.md)).
   Profile v4 → v5 handed the one kit to every survivor, so a player woke
   with exactly the kit they had; `?unlock` stacks three different kits so
   the roster has three loadouts to show.

Not done: the purchase and accounts, left to the user. Built on `dev`, not
`main`. Screens: [collection](../screens/collection.md),
[item-survivor](../screens/item-survivor.md), [picker](../screens/picker.md),
[loadout](../screens/loadout.md); system:
[profile-and-save](../systems/profile-and-save.md).
