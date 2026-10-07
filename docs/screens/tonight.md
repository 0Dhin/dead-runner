---
kind: screen
title: Tonight — W2
status: current
updated: 2026-10-07
verified: 84147bfac0
figma: W2
source:
  - src/ui/screens/tonight.ts
  - src/ui/screens/place.ts#shapeOf
  - src/ui/screens/place.ts#factOf
  - src/ui/screens/place.ts#tierNote
  - src/ui/screens/place.ts#fallenHere
  - src/ui/screens/place.ts#pipsChip
  - src/ui/screens/place.ts#lockChip
  - src/ui/screens/place.ts#todaysKit
  - src/ui/kit/deck.ts
  - src/ui/kit/poster.ts
---

# Tonight

The home and the level select: a deck of tall cards, one per place, and the
card that comes to rest in the middle is the choice. The street under the
page is the place in the middle, re-dressed by a half-second dissolve,
never a cut ([stage](../systems/render-stage-and-camera.md)).

**Top to bottom.**
- Nav bar: *Tonight*, scrap right.
- THE DECK: a Poster per place in `placeOrder`, and nothing promised past
  them. A card is the place's PHOTOGRAPH ([posters](../systems/studio-and-art.md)),
  the night's shape as its eyebrow (*6 boards a night · 22:00–08:00*), the name, a corner chip (the difficulty
  pips, gold where beaten; *New*, derived, never stored; *Daily*; *Locked*
  or *Full game*), and at the foot the rule — or where your fallen is,
  holding out with the nights left, or turned and what they carry — over a
  fact. The Lodge's foot, once run, is a PODIUM over the news line, each
  place with its face ([standings](standings.md)). A shut card's picture is drained. No card is
  ever outlined.
- THE DOCK, rows of fixed height so Play never moves as the deck is swiped:
  the difficulty over its sentence (on Hard with Dread open, *Dread n* and a
  Stepper in the note's own row) and **Play**; a siege's day's kit (the
  day's person, the ball, the shield); a shut
  place's way in and *Go to …*; *Unlock the full game*. WITH
  A NIGHT WAITING the deck is that night's one card, the difficulty shown
  disabled (a siege's, the day's kit), **Continue** and *Give up the night*
  (a siege's, *End the run*).
- UNDER THE DOCK: *Today*, the day's three contracts — or, while the Lodge
  is in the middle, YESTERDAY'S STANDINGS. The space never shrinks as the
  deck is swiped, or a scrolled page would clamp and jump.

**What a tap does.** A card at rest is the choice: `Between.onChoose`
re-dresses the board behind the page on the task after the next frame, with
no redraw. A neighbour tapped is brought in; the card in the middle tapped
opens [the place's page](place.md), headed by that same card (its words
are `place.ts`'s, so the two never disagree). Play lands a pending choice and opens
[the loadout](loadout.md). A place just opened is brought into the middle
once (`takeReveal`). A siege writes no difficulty over the profile's.

**Kit.** Deck, Poster, Chip, Segmented, Stepper, Button, the contract rows.

**Rules.** [Tonight is a deck, a card at rest is the choice](../decisions/2026-09-23-tonight-is-a-deck.md) ·
[an art slot is the live board, and its exception](../decisions/2026-09-15-an-art-slot-is-the-live-board.md) ·
[a replacement is not an arrival](../decisions/2026-09-15-the-shell-is-a-stack.md) ·
the quiet choice is [the smoke's](../instruments/smoke.md) to prove.
