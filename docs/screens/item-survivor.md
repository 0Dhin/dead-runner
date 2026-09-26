---
kind: screen
title: A person's page — the character sheet, W13 / W23
status: current
updated: 2026-09-25
verified: 06839a45ca
figma: W13, W23
source:
  - src/ui/screens/people.ts#personPage
  - src/ui/screens/people.ts#recruitPage
  - src/ui/screens/people.ts#fallenPage
  - src/ui/screens/people.ts#rememberedPage
  - src/ui/screens/people.ts#memorialPage
  - src/ui/screens/people.ts#about
  - src/ui/screens/people.ts#service
  - src/ui/screens/people.ts#woundRows
  - src/ui/screens/people.ts#renameSheet
  - src/ui/screens/people.ts#dismissSheet
  - src/ui/screens/item.ts#kitStrip
  - src/render/hero.ts
---

# A person's page

A CHARACTER SHEET for someone ([the survivors](../systems/survivors.md)):
who they are, what they carry, how they are, and what can be done for them.
Its back chevron names the page it was opened from.

**At the Camp** (`personPage`), with a LIVE HERO: the plate is the rig
itself drawn every frame in the display pose — the person in their look,
facing the lens, the bag on their back, the shield planted behind them,
the ball in hand — over their portrait, which shows until the first frame
lands ([the live hero](../systems/render-stage-and-camera.md)).
- The full name, the eyebrow (*Hardened Sentry · Human*), and their story
  in a line (*One of the first. 15 nights, 12 dawns.*).
- THE ONE ACTION: **Send out next**, or *Going out next* disabled.
- *Standing in* — THE KIT STRIP (`kitStrip`, the loadout's own slots): the
  shield with its mark, the bag (*1 of 2*: what it holds beside the ball),
  and the ball the night opens with (*Ball*). For the one out on the night
  that waits it is that night's: the bag *1 left*, the ball *In play*.
- *Wounds* (or *Damage*): how many and the lives they go out with, what
  heals them, and **Mend** (a machine's **Repair**) for scrap.
- *Traits*: each with its plus and price, and the next slot's rank greyed.
- *The Sentry* (their role): the ability, or *Nothing but nerve*; the
  verb's one readable number, when it has one (*Down after a save* for the
  dive, *A shove at most every* for the bash); for the Relief, *Boards it
  can hold* per place and difficulty.
- *Service*, once they have been out: nights, dawns and best as three
  numerals; the rank and the next; boards; put down; how they came.
- *Contracts with it* (the role's).
- *At the Camp*: **Name** (the name sheet: the name and the nickname,
  **Save**) and **Send away** (a sheet that asks first, naming what goes;
  never the last one, nor the one out on the night that waits, whose page
  says a change is the next night's).

**A recruit** (`recruitPage`, off the gate): the live hero in bare hands,
*At the gate*, the role's hook, and **Take in · 120** through the buy sheet
(*They join the Camp.*; *No bunk free*, or the scrap short, Gray and
disabled); their traits and role, no record.

**On the road** (`fallenPage`): their portrait, *Missing* or *Turned*, the
line where they are, what is with them, and **Go to Halloway Street** — or,
while a night waits, *Finish tonight first*, disabled.

**The memorial** (`memorialPage`): the three newest faces, *Remembered*,
and a Row each, newest first — name, standing, how it ended, where and
when. **A name on it** (`rememberedPage`): their portrait, *Lost*, *At
rest* or *Scrapped*, the line of how, and for a machine **Rebuild · 400**
through the buy sheet (*Back from its core, into a free bunk.*).

**What a tap does.** Send out → `onSurvivor`. The shield slot →
[the picker](picker.md), their own shield marked (for the one out on the
night that waits, the shield's page); the bag slot → [the bag's
page](item-pack.md); the ball slot → the ball's picker (for the one out,
the ball's page). A page a slot opens backs to their first name. Every change
rebuilds the stack; taking someone in, sending them away and rebuilding
leave the page they were on.

**Kit.** Slots, Chip, Row, Group, Section header, Button, Field, Footnote.

**Rules.** [a survivor's page is a character sheet](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
[the hero faces the lens](../decisions/2026-09-24-the-hero-faces-the-lens.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[a survivor is a person in a role](../decisions/2026-09-25-a-survivor-is-a-person-in-a-role.md) ·
[buying asks first](../decisions/2026-09-17-what-costs-something-asks-first.md).
