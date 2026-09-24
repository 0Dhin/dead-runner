---
kind: screen
title: A survivor's page — the character sheet, W13 / W23
status: current
updated: 2026-09-24
figma: W13, W23
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/picker.ts
  - src/render/hero.ts
---

# A survivor's page

A CHARACTER SHEET with a LIVE HERO (`survivorPage`): the plate is the rig
itself drawn every frame into a canvas — the row in the look it wears, the
pack on its back, the shield in hand, the ball held up — over the
portrait, which shows until the first frame lands. Inline nav bar
(*Collection* back), the tab bar live, scrim 0.82.

**Top to bottom.**
- THE HERO (`liveHero`, `it-hero--live`, taller), the chip — *Equipped*,
  *Yours*, *Locked*.
- The name, the eyebrow (*Survivor · Equipped* …), the line.
- THE ONE ACTION: **Equip** (Filled), *Equipped* disabled, **Buy** through
  the buy sheet, or nothing for a feat (the row below says it).
- *Standing in* — THE KIT STRIP (`kitStrip`, Slots): the shield with its
  mark, the pack with its size, the pack's slots with what is packed, the
  empty ones dashed.
- *What they bring*: the ability's name and line (or *Nothing but nerve*),
  *Down after a save · 0.5 s* for the Keeper.
- *Boards it can hold* for the Relief: a row per open place with the
  boards cleared by hand at each difficulty, dim where none.
- *Outfits* (once yours): *As issued* and each outfit as a swatch of its
  three palette slots, *Worn* / *Wear* / a price / *n short*.
- *With this survivor*: nights, dawns and best night as three numerals,
  then boards and put down; *No nights yet.*
- *Contracts with it*.
- *Others*: every other survivor as a navigation row with their art, hook
  and way in (a hidden one *Unknown survivor* with no art).
- *The way in*; *A change is the next night's.* under a waiting night.

**What a tap does.** Equip → `onSurvivor` (the profile's, and the run's
with their kit while a night is not begun; a night under way is walked as
one survivor). The shield slot → [the picker](picker.md), and a pick equips
through `equipPaddle`; a pack slot → the pack picker (or, on the road, the
ball's page); the pack's own slot → [the pack page](item-pack.md). An
outfit → `wearLook` / `buyLook`. Every change rebuilds the stack.

**Kit.** Slots, Chip, Row, Group, Section header, Button, Footnote, the
live hero card.

**Rules.** [a survivor's page is a character sheet with a live hero](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
a survivor is a sidegrade and a night is walked as one ([survivors](../systems/survivors.md)).

**Replaced** W23's page with a portrait hero and a roster
([log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md));
the portrait had replaced four boxes of CSS on 2026-09-18.
