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

Where a place is STUDIED (`placePage`): its levels at each difficulty and
what you have done on them. Reached from [Places](places.md) and from a tap
on the card in the middle of [Tonight's deck](tonight.md), taking its back
label and its tab from whichever opened it.

**Top to bottom.**
- The head: the boards and the hours (or *Endless*), the rule.
- A Segmented picking the difficulty shown, ABOVE the drawing it changes.
- THE ITINERARY: the map's own drawing (`routeField`) with no "here" —
  hours down the left, the type under each node, a level cleared by hand at
  that difficulty in the tint ring, and a red count down the right of the
  nights that ended on a layer. Rebuilt in place when the difficulty
  changes, so the page does not jump. A siege shows THE CLIMB instead.
- A legend footnote; on a siege, *Today's standings* ([standings](standings.md)).
- *Your record here* (`stats.places`), *How hard*, *Contracts here*, *The
  place* (the story, the horde, the lane), *The chain*.
- **Play** / **Play here** (Filled; disabled while shut or a night waits).

**What a tap does.** A level → THE LEVEL SHEET, W6's shape built from the
same `level.ts` rows as [the board preview](board-preview.md), with the
level's record and no *Walk this road* (the road is walked from the map).
*Play* from Tonight → [the loadout](loadout.md) at the difficulty shown;
*Play here* → that choice and the Tonight tab.

**Kit.** Segmented, Row, Group, Section header, Footnote, Button, the stat
tiles, Node.

**Rules.** the route is drawn once and a level is said the same way twice ·
not a live window: the board under the tabs is the chosen run's
([rejected](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md).
