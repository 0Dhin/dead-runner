---
kind: decision
title: A live window onto a place's page
status: rejected
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/ui/screens/place.ts
---

# A live window onto a place's page

**Decision.** Not built: a window onto the live board on a place's page
(W19), of the kind Tonight's hero card was.

**Why.** The board under the tabs is dressed for the CHOSEN run, so the
Park's page over a Street run would show the street. Making it honest
means a preview dress in the app and a pushed layer allowed to carry a
window (`.sh-layer--over` paints the base black behind every pushed page,
which would fill the hole) — a step of its own, and one the deck later
made moot: the window's machinery left the shell on 2026-09-23
([Tonight is a deck](2026-09-23-tonight-is-a-deck.md)).

**Consequences.** The place's page's picture is its ROUTE drawn as an
itinerary, which a card cannot show; the place's photograph is its card's
on Tonight ([an art slot is the live board](2026-09-15-an-art-slot-is-the-live-board.md)).
Lives in [a place](../screens/place.md).
