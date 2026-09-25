---
kind: decision
title: Tonight is a deck of photographed places, a card at rest is the choice, and the street dissolves
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 2026-09-17-the-hero-card-is-a-window.md
superseded-by:
source:
  - src/ui/screens/tonight.ts
  - src/ui/kit/deck.ts
---

# Tonight is a deck of photographed places, a card at rest is the choice, and the street dissolves

**Decision.** The level select is a DECK of place posters over a DOCK of fixed
rows, so Play never moves. The card that settles in the middle is the choice,
one a gesture: the board re-dresses behind the page without a redraw, and the
old picture fades off as a copy. Lives in [Tonight](../screens/tonight.md).

**Why.** The hero window over a shelf of small cards began below the fold on
every phone, and a pick redrew the page to its top with the choice out of
sight. A re-dress is a cut — set, sky and hour at once — and once re-dressed the
old place exists only in the pixels, so the fade is a copy on the compositor,
where the re-dress's 58–91 ms (4× throttle) cannot stutter it.

**Not taken.**
- A gold rim on a beaten place (declined by the user); three cards for the coming places.
- Choosing while passing; a page redraw on settle; blending two boards in the renderer.

**Consequences.** `Between.run` is a getter, so a page pushed after a quiet
choice reads the run as it is; focus follows the card at rest.
