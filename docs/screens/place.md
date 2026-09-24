---
kind: screen
title: A place — W19, and its level sheet
status: current
updated: 2026-09-24
figma: W19
source:
  - src/ui/screens/place.ts
  - src/ui/screens/route.ts
  - src/ui/screens/level.ts
  - src/ui/screens/standings.ts
  - src/ui/screens/contracts.ts
---

# A place

The place's own reference (`placePage`): where a place is STUDIED — its
levels at each difficulty and what you have done on them. Reached from
[Places](places.md) (*Play here*) and from a tap on the card in the middle
of [Tonight's deck](tonight.md) (*Play*), taking its back label and its
tab from whichever opened it. A between-night page titled with the place's
name.

**Top to bottom.**
- The head: *6 boards · 22:00 to 08:00* (or *Endless · one board, for as
  long as you last*), the rule.
- A Segmented picking the difficulty shown (shut ones greyed; none on a
  siege) ABOVE the drawing it changes.
- THE ITINERARY: the map's own drawing (`routeField`, pitch 72, nodes at
  0.8, no "here") with the hours down the left, the type under each node,
  a level cleared by hand at the difficulty shown wearing the tint ring,
  and a red *n ended* down the right for the nights that ended on a layer.
  Rebuilt IN PLACE when the difficulty changes, so the page does not jump.
  A siege has THE CLIMB instead: four plain rows off the law (the waves, a
  surge, a rest, the score).
- A legend footnote: *Tap a board to see what walks in. A ring is a board
  you have cleared on Medium. A red count is nights that ended there.*
- On a siege, *Today's standings* ([standings](standings.md)).
- *Your record here*: four tiles — nights and dawns, best night and on
  which difficulty, boards a night, put down and got through (`stats.places`);
  a siege reads runs today, best run, best today, put down. A footnote when
  an old save has nights it cannot place.
- *How hard*: each difficulty's line or *Beaten.*, boards cleared, its best
  in gold when beaten, a shut one's way in, dim.
- *Contracts here*, done ones first.
- *The place*: the story, the horde in words (*A crowd: 1.3× the street's,
  up to 80 at once, over longer rounds.*), the lane's line.
- *The chain*: what opens it, what beating it opens (*Easy opens Medium
  here and The Park. Medium opens Hard.*), or what a siege is.
- *Finish or give up the night under way first.* when one waits, then
  **Play** / **Play here** (Filled; disabled while shut or a night waits).

**What a tap does.** A level → THE LEVEL SHEET (`levelSheet`, W6's shape,
scrim 0.4): the head, the level's rows (`levelRows`), *Your record* —
*Cleared* on which difficulties, *Nights ended here* — the other road at
its fork, and *Back to The Park* (no *Walk this road*: the road is walked
from the map). *Play* from Tonight → into [the loadout](loadout.md) at the
difficulty shown (`onPick` first if it differs from the run's); *Play here*
from the collection → `onPick` and the Tonight tab.

**Kit.** Segmented, Row, Group, Section header, Footnote, Button, the
stat tiles, the Node in the level sheet's head.

**Rules.** the route is drawn once (`route.ts`) and a level is said the
same way twice (`level.ts`) ([log](../log/2026-09-20-the-tray-the-rail-and-the-hud.md)) ·
[a live window onto a place's page](../decisions/2026-09-20-a-live-window-onto-a-places-page.md) (rejected) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md) (boards, cleared).

**Replaced** a page with hour cards and a description (2026-09-18), rebuilt
as the itinerary 2026-09-20; the siege's climb and standings 2026-09-22/23.
