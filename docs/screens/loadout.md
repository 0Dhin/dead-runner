---
kind: screen
title: The loadout — W3
status: current
updated: 2026-09-25
verified: 6b76cfb5d6
figma: W3
source:
  - src/ui/screens/loadout.ts#loadout
  - src/ui/kit/slots.ts
---

# The loadout

The character sheet between Play and the first board, and — in `road` mode,
off the map — the page that changes what the NEXT board is played with. It
carries nothing Tonight already said.

**Top to bottom.**
- Nav bar: *Loadout*; scrap as an action to [the Camp's Shop](camp.md)
  before the night, and a plain `detail` on the road, where a tap would
  leave the night off a counter nobody reads as an exit.
- THE LIVE HERO: whoever goes out, in the display pose with the kit tonight
  is played with — the run's shield; on a siege the day's person and kit
  ([the live hero](../systems/render-stage-and-camera.md)).
- *Standing in* — the Slots strip: who goes out (their portrait, first
  name and role; *For the night* on the road), the shield with its mark,
  the pack (*What is left* on the road) and its slots. On a siege, *Today's
  kit* with nothing to tap.
- *The first board*: the **Ball** row, picked off what is packed (only
  before the night — every later board's ball is picked on its preview),
  and the **Perk** row, a value.
- On the road, a footnote: a shield swapped here is the next board's.
- **Into the night** (Filled), or **Done** on the road.

**What a tap does.** Every live slot opens [the picker](picker.md): who
goes out (whenever there is anyone else at the Camp, never on the road or a
siege), the shield's, a pack slot (before
the night begins, never on a walk's later leg). The Ball row → the ball
picker for the first board. *Into the night* → a row chosen since the board
was opened reaches the sim and the rig, the run is begun and written down,
the shell clears. *Done* → back to the map, remade so its Loadout row is
current.

**Kit.** Slots, Section header, Row, Button, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[a survivor's page is a character sheet](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
a screen never repeats the one before it.
