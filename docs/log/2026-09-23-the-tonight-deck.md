---
kind: log
title: Tonight rebuilt as a deck of photographed places
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/ui/screens/tonight.ts
  - src/ui/kit/deck.ts
  - src/ui/kit/poster.ts
  - src/render/dissolve.ts
  - src/ui/shell.ts
  - src/main.ts
---

# Tonight rebuilt as a deck — 2026-09-23

## What it replaced, measured

The hero card was a WINDOW onto the live board — the shell masked the
card out of the page's ground, and because re-measuring on scroll was a
frame behind the compositor, the hole that followed the card was content,
a second ground inside the scroller. Under it the places were a shelf of
small cards that began at y 995 on a 393 × 852 whose tab bar is at 803,
below the fold on every phone, and a pick redrew the page to its top with
the chosen card scrolled out of sight. The window showed an EMPTY street
(a board under a screen does not tick; its chrome hides), and only one
board can be live, so a card for every place could only ever be a
picture ([superseded](../decisions/2026-09-17-the-hero-card-is-a-window.md)).

## What was built

Two kit components — the Deck and the Poster — and Tonight as a deck of
posters over a dock ([decision](../decisions/2026-09-23-tonight-is-a-deck.md)).
Each place's PHOTOGRAPH is shot in the real game by `npm run studio`
(`CONFIG.studio.place`: a photographer plays the board, a frame is scored
every half second, the best kept through `__zb.photo` with a poster grade)
— the exception to the rule that an art slot is the live board
([decision](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)).
The dock is three rows of fixed height so Play never moves; the
difficulty's sentence sits right under its control (it was 500 px away
under the hero). A place's page opens from a tap on the card in the middle
with a *Play* that goes into the loadout. ONE *Still to come* card for the
coming places. The window and its machinery left the shell; the menu
dolly, sized for the window, stayed.

## A card at rest is the choice

`onSettle` fires once the scroll has settled (`scrollend`, or 140 ms of
quiet); `Between.onChoose` re-dresses the board behind the page on the
task after the next frame — 15–25 ms of main thread on a desktop, 58–91
at a 4× throttle — with no redraw, so the deck, the scroll and the thumb
stay put ([decision](../decisions/2026-09-23-a-card-at-rest-is-the-choice.md)).
`Between.run` and `.profile` became getters. A siege stopped writing a
difficulty over the profile's (swiping past the Lodge had sent the Street
back to Easy). A place just opened is brought into the middle once, 650 ms
after arriving (`takeReveal`); *New* is derived, never stored.

## The second pass, the same day

The focus ring was left on the neighbour a wheel slid off to — focus
follows the card at rest now, and a card with no button takes focus
itself. The street DISSOLVES between places (`render/dissolve.ts`: one
render held as a copy on a 2D canvas at CSS pixels, the re-dress under it,
the copy faded off as a Web Animation over half a second; a second choice
inside the fade copies what is on screen). A gold rim on a beaten place
was offered and declined — the chip rule holds, its pips and fact line go
gold instead. `scripts/smoke.mjs` proves the quiet choice; the stills are
`tonight`, `tonight-street`, `tonight-shut`, `tonight-new`, `tonight-park`,
`free-tonight` and `waiting`. Shipped as 4d6e497, the second pass 5a00705.
