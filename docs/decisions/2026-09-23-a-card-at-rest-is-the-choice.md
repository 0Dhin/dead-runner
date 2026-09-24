---
kind: decision
title: A card at rest is the choice, and it chooses without a redraw
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/kit/deck.ts
  - src/ui/screens/tonight.ts
  - src/ui/screens/between-shell.ts
  - src/ui/screens/collection.ts
  - src/main.ts
---

# A card at rest is the choice, and it chooses without a redraw

**Decision.** The deck reports a card once it has SETTLED (`scrollend`,
or 140 ms of quiet where there is none), never while passing; the card
that comes to rest in the middle is the choice. On Tonight that is
`Between.onChoose` → `chooseNight(place, tier, false)`: the board is
re-dressed behind the page on the task after the next frame, and the page,
its scroll and the deck stay exactly where they were. On the collection's
roster it is `Between.onSurvivor`: the survivor is taken up with their
kit. A tap on a neighbour brings it in; the card in the middle's own tap
opens its page. ONE CARD A GESTURE. Focus follows the card at rest. A shut
card is looked at, never chosen.

**Why.** Swiping is choosing, and a page redrawn on every pick threw the
scroll to its top with the chosen card out of sight. The re-dress is
15–25 ms of main thread on a desktop and 58–91 at a 4× throttle, so it
runs after the dock has painted; a second card settling first replaces
the pending choice, and Play and the card's page land it before they read
the run. `scroll-snap-stop` says one card, and a hard enough flick still
carried Chromium two, so the deck remembers the card a finger landed on
and walks a longer landing back. A wheel moving the deck under a focused
card left the ring on the neighbour at the edge; a card with no button
takes focus itself or the arrow keys stop in front of it.

**Not taken.** Choosing while passing. A page redraw on settle. A siege
writing a difficulty over the profile's (swiping past the Lodge used to
send the Street back to Easy).

**Consequences.** `Between.run` and `Between.profile` are GETTERS, so a
page pushed after a quiet choice reads the run as it is. The neighbours
step back on a scroll-driven animation on the compositor, and simply stay
full size where there is none. `scripts/smoke.mjs` proves the quiet
choice: the same layer, the same scroll, the dock following. Lives in
[Tonight](../screens/tonight.md) and [the collection](../screens/collection.md).
