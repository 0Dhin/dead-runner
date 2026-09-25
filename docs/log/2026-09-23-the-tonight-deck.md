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
  - scripts/studio.mjs
  - src/config/studio.ts
---

# Tonight rebuilt as a deck — 2026-09-23

`4d6e497`, the second pass `5a00705`
([decision](../decisions/2026-09-23-tonight-is-a-deck.md)).

**What it replaced.** The hero card was a window onto the live board, and
because re-measuring on scroll was a frame behind the compositor, the hole
that followed the card was a second ground inside the scroller. The place
cards began at y 995 on a 393 × 852 whose tab bar is at 803, and a pick
redrew the page to its top. The window showed an empty street (a board
under a screen does not tick) and only one board can be live, so a card
for every place could only ever be a picture
([superseded](../decisions/2026-09-17-the-hero-card-is-a-window.md)).

**The posters** ([decision](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)):
each place shot in the real game — the exception to
[an art slot is the live board](../decisions/2026-09-15-an-art-slot-is-the-live-board.md).
A photographer plays the board on `?…&play&hold` (without `hold` every run
started a different board) and a frame is scored every half second. Three
lenses were tried by looking: the game's own (the crowd unreadable), low
behind the bearer (backlit), and the one between them. Posters are shot
first and in memory, because a write reloads the page as it does the
studio's; a poster with no crowd or ball, or a mean luma outside
0.035–0.45, fails the run.

**The deck.** Two kit components, the Deck and the Poster; a dock of fixed
rows so Play never moves; a card at rest re-dresses the board on the task
after the next frame with no redraw
([decision](../decisions/2026-09-23-tonight-is-a-deck.md)). A
siege stopped writing a difficulty over the profile's: swiping past the
Lodge had sent the Street back to Easy.

**The second pass**: the focus ring had stayed on the neighbour a wheel
slid off; the street dissolves between places (`render/dissolve.ts`). A
gold rim on a beaten place was offered and declined.

Screen: [tonight](../screens/tonight.md). System: [the studio and the art](../systems/studio-and-art.md).
