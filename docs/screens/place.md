---
kind: screen
title: A place — W19, and its level sheet
status: current
updated: 2026-09-25
verified: 896c880982
figma: W19
source:
  - src/ui/screens/place.ts#placePage
  - src/ui/screens/place.ts#levelSheet
  - src/ui/screens/route.ts
---

# A place

Where a place is STUDIED (`placePage`): its levels at each difficulty and
what you have done on them. Reached from a tap on the card in the middle of
[Tonight's deck](tonight.md).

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
- **Play** (Filled; disabled while shut or a night waits).

**What a tap does.** A level → THE LEVEL SHEET, W6's shape built from the
same `level.ts` rows and head (`levelChrome`) as [the board
preview](board-preview.md), with the level's record (*Cleared* at which
difficulties, *Nights ended here*) and no *Walk this road* (the road is
walked from the map). At a fork, *The other road* is the map's own row
(`otherRoadRow`) — what walks in, its hazard, its chip — and opens its
sheet in place of this one. Its × is the way back
([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).
*Play* → [the loadout](loadout.md) at the difficulty shown.

**Kit.** Segmented, Row, Group, Section header, Footnote, Button, the stat
tiles, Node; the level sheet's Sheet head and Chip.

**Rules.** the route is drawn once and a level is said the same way twice ·
not a live window: the board under the tabs is the chosen run's
([rejected](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md).
