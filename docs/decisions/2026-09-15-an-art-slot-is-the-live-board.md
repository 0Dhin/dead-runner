---
kind: decision
title: An art slot is the live board, not a capture — while it is the board on screen
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/screens/run.ts
  - src/ui/screens/night.ts
  - src/ui/screens/tonight.ts
  - src/ui/art.ts
---

# An art slot is the live board, not a capture — while it is the board on screen

**Decision.** Where the design asks for "the place as a capture" (W6, W10,
W11), the screen sits on the renderer through a scrim instead: the map
over the street just survived, the overrun on the street that overran
you, the dawn on the morning you reached.

**Why.** The street is live and already being drawn; a stored PNG would be
a worse picture of the same thing and a row in `ASSETS.md`. What it costs
is a darker scrim than Apple's, which the night already wanted.

**The two exceptions, both because the rule is about the board ON
SCREEN.** A ROW's art is a capture ([2026-09-18](2026-09-18-a-rows-art-is-a-capture.md)):
a body is not on screen while you read about it. A PLACE THAT IS NOT THE
ONE DRESSED is a poster (2026-09-23): Tonight's deck shows every place at
once and only one board can be live — and the live board under a screen is
an empty street besides, since it does not tick and its chrome hides — so
each place is photographed in the real game by `npm run studio` and read
by key ([Tonight is a deck](2026-09-23-tonight-is-a-deck.md)).

**Not taken.** A stored still of a place. A live window onto a place's page
([rejected](2026-09-20-a-live-window-onto-a-places-page.md)).

**Consequences.** The map, the pause sheet and the endings declare a scrim
and nothing else; the posters are `src/ui/art/places/`, shot on the
baseline rows with a poster grade ([studio and art](../systems/studio-and-art.md)).
