---
kind: screen
title: Tonight — W2
status: current
updated: 2026-09-24
figma: W2
source:
  - src/ui/screens/tonight.ts
  - src/ui/kit/deck.ts
  - src/ui/kit/poster.ts
  - src/ui/screens/standings.ts
  - src/ui/screens/contracts.ts
  - src/main.ts
---

# Tonight

The home and the level select: a deck of tall cards, one per place, and
the card that comes to rest in the middle is the choice. A between-night
page (`betweenPage`, scrim 0.82, the tab bar, scrap in the nav bar). The
street under it is the place in the middle, re-dressed by a half-second
dissolve, never a cut.

**Top to bottom.**
- Nav bar: *Tonight*, scrap right (→ Collection).
- THE DECK: a Poster per place in `placeOrder` (the free places first), and
  ONE *Still to come* card listing `CONFIG.night.coming` (three places),
  dots under it. A card is the place's photograph (`portrait('places', k)`),
  the night's shape as its eyebrow (*6 boards · 22:00–08:00*, *Endless*),
  the name with a chevron, a corner chip — the three difficulty pips (gold
  where beaten), *New* on a place open and never played once the player has
  played anything, *Daily* on the Lodge, *Locked* or *Full game* with a
  padlock — and at the foot the place's rule (or *Your fallen … walks board
  n with …*) over a fact: *Medium · not yet beaten*, *Beaten on Medium · best
  14,600* in gold, the Lodge's best today and place. THE LODGE'S FOOT, once
  run and once the day has answered, is three ranks (`lodgeFace`) over the
  news line (*Down 2 places since your run*, *564 behind Rust Owl 77*,
  *First, ahead by 680*). A shut card's picture is drained.
- THE DOCK, three rows of fixed height so Play never moves: the difficulty
  Segmented (shut ones greyed) over its sentence — on Hard with Dread open,
  *Dread n* and its line with a Stepper — and a Filled **Play**; a siege's
  day's kit as three cells with *The same three for everyone today…*; a shut
  place's way in over a Tinted *Go to Halloway Street*; a place in the full
  game over *Unlock the full game*; *Still to come* over a disabled
  *Coming soon*. WITH A NIGHT WAITING the deck is that night's one card
  (eyebrow *Unfinished*, *Paused on board 4 of 6 · Cache · 04:00*, the
  score and lives), the difficulty shown disabled, **Continue** and a
  Destructive *Give up the night* (*End the run* on a siege).
- UNDER THE DOCK: *Today*, the day's three contracts with the streak chip
  and *All contracts* (the full game's) — or, while the Lodge is in the
  middle, YESTERDAY'S STANDINGS, final, with *See all*. The space never
  shrinks as the deck is swiped.

**What a tap does.** A card coming to rest (`onSettle`) is the choice:
`Between.onChoose` re-dresses the board behind the page on the task after
the next frame, with no redraw. A neighbour tapped is brought in. The card
in the middle tapped opens [the place's page](place.md) with `from:
'tonight'`. A difficulty picked rewrites the card's foot and re-chooses.
Play flushes a pending choice and opens [the loadout](loadout.md). A place
just opened is brought into the middle once, 650 ms after arriving
(`takeReveal`).

**Kit.** Deck, Poster, Chip, Segmented, Stepper, Button, the contract rows.

**Rules.** [Tonight is a deck](../decisions/2026-09-23-tonight-is-a-deck.md) ·
[a card at rest is the choice](../decisions/2026-09-23-a-card-at-rest-is-the-choice.md) ·
[an art slot is the live board, and its exception](../decisions/2026-09-15-an-art-slot-is-the-live-board.md) ·
[a replacement is not an arrival](../decisions/2026-09-20-a-replacement-is-not-an-arrival.md).

**Replaced** a hero WINDOW onto the live board with a shelf of small place
cards below the fold — [log](../log/2026-09-23-the-tonight-deck.md);
before that, the seeded daily's route and the Practice screen
([log](../log/2026-09-18-the-pushed-pages-and-the-settings-tab.md)).
