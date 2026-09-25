---
kind: screen
title: A survivor's page — the character sheet, W13 / W23
status: current
updated: 2026-09-25
verified: f9c58b209c
figma: W13, W23
source:
  - src/ui/screens/item.ts#survivorPage
  - src/render/hero.ts
---

# A survivor's page

A CHARACTER SHEET with a LIVE HERO (`survivorPage`): the plate is the rig
itself drawn every frame in the display pose — the row in the look it
wears, facing the lens, the pack on its back, the shield planted behind
it, the ball in hand — over the portrait, which shows until the first frame
lands ([the live hero](../systems/render-stage-and-camera.md)). Its back
chevron names the page it was opened from: the Camp, Contracts, or another
survivor's *Others*.

**Top to bottom.**
- THE HERO, taller, with *Equipped*, *Yours* or *Locked*.
- The name, the eyebrow, the line.
- THE ONE ACTION: **Equip**, *Equipped* disabled, **Buy** through the buy
  sheet, or nothing for a feat.
- *Standing in* — THE KIT STRIP (Slots): the shield with its mark, the
  pack with its size, the pack's slots with what is packed.
- *What they bring*: the ability, or *Nothing but nerve*.
- *Boards it can hold* for the Relief, per place and difficulty.
- *Outfits* (once yours): each a swatch, *Worn*, *Wear*, a price.
- *With this survivor*: nights, dawns and best as three numerals.
- *Contracts with it*; *Others* (every other survivor as a row); *The way
  in*.

**What a tap does.** Equip → `onSurvivor`. The shield slot →
[the picker](picker.md); a pack slot → the pack picker (on the road, the
ball's page); the pack's own slot → [the pack page](item-pack.md). An
outfit → `wearLook` / `buyLook`. Every change rebuilds the stack.

**Kit.** Slots, Chip, Row, Group, Section header, Button, Footnote.

**Rules.** [a survivor's page is a character sheet](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
[the hero faces the lens](../decisions/2026-09-24-the-hero-faces-the-lens.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
a night is walked as one survivor ([survivors](../systems/survivors.md)).
