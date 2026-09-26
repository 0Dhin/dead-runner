---
kind: screen
title: The loadout — W3
status: current
updated: 2026-09-25
verified: a8c4a50fbe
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
  the bag (*2 of 2*, or *1 left* on the road), and the ball the night opens
  with (*In play* on the road). On a siege, *Today's kit*: the shield and
  the day's ball, nothing to tap.
- On the road, *The road*: the **Perk** row, a value, and a footnote — a
  shield swapped here is the next board's, and the ball is switched on the
  shield before a serve ([hud](hud.md)).
- **Into the night** (Filled), or **Done** on the road.

**What a tap does.** Every live slot opens [the picker](picker.md): who
goes out (whenever there is anyone else at the Camp, never on the road or a
siege), the shield's, the bag's and the ball's (before the night begins,
never on a walk's later leg). *Into the night* → a row chosen since the
board was opened reaches the sim and the rig, the run is begun and written
down, the shell clears. *Done* → back to the map, remade so its Loadout row
is current.

**Kit.** Slots, Section header, Row, Button, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[a survivor's page is a character sheet](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
a screen never repeats the one before it.
