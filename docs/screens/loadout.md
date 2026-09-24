---
kind: screen
title: The loadout — W3
status: current
updated: 2026-09-24
figma: W3
source:
  - src/ui/screens/loadout.ts
  - src/ui/kit/slots.ts
  - src/render/hero.ts
  - src/main.ts
---

# The loadout

The character sheet between Play and the first board, and — in `road`
mode, off the map — the page that changes what the NEXT board is played
with. Titled *Loadout*, backs to *Tonight* (or *The Night*), carries
nothing Tonight already said. Scrim 0.72.

**Top to bottom.**
- Nav bar: *Loadout*; scrap as an ACTION to the Collection before the
  night, and as a plain `detail` on the road (tapping it there left the
  night off a counter nobody reads as an exit).
- THE LIVE HERO (`liveHero`, `render/hero.ts`): the bearer as he will stand
  on the first board — his look, the pack on his back, the shield in hand
  — drawn every frame into a canvas over his portrait.
- *Standing in* — a Slots strip: the survivor (*Survivor*, or *For the
  night* on the road), the shield with its mark (*II*, *III*) chipped in
  the corner, the pack (*n balls*, or *What is left*) and the pack's slots
  holding the packed balls' portraits, the empty ones dashed. On a siege it
  is *Today's kit*: survivor, shield, ball, nothing to tap, and the kit note.
- *The first board* (or *The road*): the **Ball** row — the Standard's
  hook or *hook · 2 in the pack* — picked off what is packed; only before
  the night, since every later board's ball is picked on its preview. The
  **Perk** row, a value: *Drafted on the road* / *Held until dawn* with
  what is held in the perk tone.
- On the road, a footnote: *A shield swapped here is the next board's. A
  ball is picked on the road ahead.*
- **Into the night** (Filled) or **Done**.

**What a tap does.** Every live slot opens [the picker](picker.md): the
survivor's (whenever the table has more than one row, never on the road
or a siege), the shield's (not on a siege; buying only before the night),
any pack slot → the pack picker (before the night begins, never on a walk's
later leg). The Ball row → the ball picker for the first board. *Into the
night*: a Lodge card left past midnight is remade for today, a row chosen
since the board was opened reaches the sim (`openSim`) and the rig
(`dressBearer`), `begun` is set, the run is written down, the shell clears.
*Done* → back to the map, REMADE so its Loadout row is current.

**Kit.** Slots, Section header, Row, Button, Footnote, the live hero card.

**Rules.** [one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[a survivor's page is a character sheet](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
a screen never repeats the one before it ([log](../log/2026-09-15-the-shell.md)).

**Replaced** four slots as rows with dots for icons and a Pack row with a
stepper sheet behind it — [log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md).
