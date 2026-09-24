---
kind: decision
title: Tonight is a deck of photographed places
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 2026-09-17-the-hero-card-is-a-window.md
superseded-by:
source:
  - src/ui/screens/tonight.ts
  - src/ui/kit/deck.ts
  - src/ui/kit/poster.ts
  - src/render/dissolve.ts
---

# Tonight is a deck of photographed places

**Decision.** The level select is a DECK of tall cards — one per place in
`placeOrder` and ONE for the places still to come — each the place's
PHOTOGRAPH in play (`npm run studio` on the real board, the best frame of
a board the reference plays), its night's shape and name at the top where
the far street is dark and its rule at the foot over the road, so the
middle, where the crowd is, is never under type. Under the deck a DOCK
acts on the card in the middle in three rows of fixed height, so Play
never moves under the thumb. The street under the page changes place by a
half-second DISSOLVE (`render/dissolve.ts`: one render held as a copy on a
2D canvas, the re-dress under it, the copy faded off as a Web Animation),
never a cut. A place beaten everywhere is never outlined — its pips and
its fact line go gold.

**Why.** The hero card was a WINDOW onto the live board
([superseded](2026-09-17-the-hero-card-is-a-window.md)) over a shelf of
small place cards that began at y 995 on a 393 × 852 whose tab bar is at
803 — below the fold on every phone — and a pick redrew the page to its
top with the chosen card scrolled out of sight. The window could only
ever show one place, and that one EMPTY (a board under a screen does not
tick; its chrome hides); a card for every place with the horde in it
could only be a picture. Three dark cards at the end of a deck were three
swipes of nothing, so the coming places are one card.

**Not taken.** A gold rim on a beaten place (declined by the user; the
chip rule holds on a card). Three cards for the coming places. A live
window on a place's page ([rejected](2026-09-20-a-live-window-onto-a-places-page.md)).

**Consequences.** The window and its machinery left the shell (`Screen.window`,
`cutWindow`). The posters are `CONFIG.studio.place`'s, shot on the
baseline rows with a poster grade ([studio and art](../systems/studio-and-art.md)).
The card's height is what the screen leaves (477 on a 393 × 852, 300 on
an SE, capped at 560). [A card at rest is the choice](2026-09-23-a-card-at-rest-is-the-choice.md)
is the deck's other half. Lives in [Tonight](../screens/tonight.md).
