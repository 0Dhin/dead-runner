---
kind: decision
title: Tonight's hero card is a window onto the live board
status: superseded
updated: 2026-09-24
decided: 2026-09-17
supersedes:
superseded-by: 2026-09-23-tonight-is-a-deck.md
source:
  - src/ui/screens/tonight.ts
---

# Tonight's hero card is a window onto the live board

**Decision (2026-09-17 to 2026-09-23).** A screen could name a WINDOW
(`Screen.window`): one element in its body that the live board showed
through, the shell's ground masked to everything but its rectangle
(`cutWindow`) — and, because re-measuring on scroll was a frame behind the
compositor, the hole that followed the card was content, a second ground
inside the scroller. Tonight's hero card was the one user.

**Why it went.** The idea could not grow: only one board can be live, so a
card for every place could only ever be a picture; and the live board under
a screen is an EMPTY street — it does not tick and its chrome hides — so
even the one place shown had no horde in it. The window and its machinery
are gone from the shell; the map still reads a layout back one layer down
(`fitRoute`), and so does the deck to centre a card.

**Superseded by** [Tonight is a deck](2026-09-23-tonight-is-a-deck.md).
The general rule it was an instance of still holds:
[an art slot is the live board, while it is the board on screen](2026-09-15-an-art-slot-is-the-live-board.md).
