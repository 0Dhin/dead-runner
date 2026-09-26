---
kind: screen
title: The loadout — W3
status: current
updated: 2026-09-25
verified: 77c22ce253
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
- Nav bar: *Loadout*, its back *Tonight*, or on the road the place
  (*Halloway Street*). The scrap is an action to [the Camp's Shop](camp.md)
  only on the full game before the night; on the road it is a plain
  `detail`, where a tap would leave the night off a counter nobody reads as
  an exit, and on the free side too, which has no Shop.
- THE LIVE HERO: whoever goes out, in the display pose with the kit tonight
  is played with — the run's shield; on a siege the day's person and kit
  ([the live hero](../systems/render-stage-and-camera.md)).
- *Standing in* — the Slots strip, the kit's slots as every strip draws
  them (`shieldSlot`, `bagSlot`, `ballSlot`): who goes out (their portrait,
  first name and role; *For the night* on the road), the shield with the
  run's mark on it, the bag (*1 of 2*: what it holds beside the ball; *1
  left* on the road), and the ball the night opens with (*Ball*; *In play*
  on the road). On a siege, *Today's kit*: the day's person, the shield
  with no mark (the run plays none) and the day's ball, nothing to tap, and
  *The same three for everyone today. A new kit at midnight.*
- On the road, *The road*: the **Perk** row, a value (*Held until dawn*, or
  *Nothing drafted yet*), and a footnote — a shield swapped here is the
  next board's, and the ball is switched on the shield before a serve
  ([hud](hud.md)).
- **Into the night** (Filled), or **Done** on the road.

**What a tap does.** A live slot opens [the picker](picker.md):
- who goes out, whenever there is anyone else at the Camp, never while a
  night is under way or on a siege;
- the shield's, everywhere but a siege — buying before the night, and on
  the road changing the next board's shield without buying;
- the bag's and the ball's, only before the night begins: never on the
  road, a walk's later leg or a siege.

A picker put away redraws the loadout, for the scrap a buy spent.
*Into the night* → the board opened under Tonight has not ticked, so it
opens again on the run as it is now, and whatever changed since (a kit, a
person, their wounds, a mark) reaches the sim and the rig; the run is begun
and written down, and the shell clears. *Done* → back to the map, remade so
its Loadout row is current. The back → the map on the road; before the
night, Tonight, redrawn if scrap was spent here.

**Kit.** Slots, Section header, Row, Button, Footnote.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[a survivor's page is a character sheet](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
a screen never repeats the one before it.
