---
kind: screen
title: A place — W19, and its level sheet
status: current
updated: 2026-10-06
verified: a7169c83c2
figma: W19
source:
  - src/ui/screens/place.ts#placePage
  - src/ui/screens/place.ts#levelSheet
  - src/ui/screens/route.ts
---

# A place

Where a place is STUDIED and played from (`placePage`): headed by the card
that opened it, then the difficulty and Play, then the night itself as a
road from dusk to dawn with what you have done on it. Reached from a tap on
the card in the middle of [Tonight's deck](tonight.md).

**Top to bottom.**
- THE HEAD: Tonight's own Poster at the page's width (`hero`) — the
  photograph framed on the crowd, the night's shape (*6 boards a night ·
  22:00–08:00*), the name as the page's title, the pips (or *Locked*,
  *Full game*, *Daily*), the rule or where your fallen is, and the fact at
  the difficulty shown. The bar is inline and its title arrives only once
  the card's has scrolled under it.
- THE DOCK, Tonight's order: a Segmented picking the difficulty (a siege,
  the day's kit), its sentence (or why Play is shut), and **Play**. Once
  that Play has scrolled away the same Play is pinned over the tab bar
  (`watchPast`), and at the page's foot it stands where it is.
- THE NIGHT (*The night · 8 boards*): the map's own drawing (`routeField`)
  on a sky from dusk down to the dawn, hours down its left, every level
  labelled and its special named under it. A level cleared by hand at the
  difficulty shown wears a GOLD CHECK; a RED COUNT on its shoulder is the
  nights that ended there at that difficulty. Rebuilt in place when the
  difficulty changes, so the page does not jump. A legend under it says
  how many are cleared (*All 8 boards cleared on Easy*). A siege shows
  *Today's standings* ([standings](standings.md)) and THE CLIMB instead.
- *Your record here*: three numbers on one card — nights and how many
  reached dawn, the best night and on what, put down and how many got
  through (a siege: runs, best run, best today).
- *Contracts here*, *The place* (the story, the horde, the lane), and the
  chain as a footnote (what opens it, what beating it opens).

**What a tap does.** A level → THE LEVEL SHEET, the road preview's shape
([board preview](board-preview.md)) with the same head (`levelChrome`,
*00:00 · Easy*): at a fork BOTH ROADS side by side with this one picked,
and a tap on the other puts its sheet in this one's place; the notes; and
the record as notes — *Cleared on Easy, Medium*, *2 nights ended here on
Easy*. No *Walk this road*: the road is walked from the map. Its × is the
way back ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)). *Play* →
[the loadout](loadout.md) at the difficulty shown.

**Kit.** Poster, Segmented, Button, Section header, Row, Group, Footnote,
Node; the level sheet's Sheet head and Chip.

**Rules.** the route is drawn once and a level is said the same way twice ·
the record is the difficulty shown, never every difficulty summed · not a
live window: the board under the tabs is the chosen run's
([rejected](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)) ·
[the primary is pinned at the foot](../decisions/2026-09-15-the-primary-is-pinned.md) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md): a
place has 8 boards and a night walks 6 of them.
