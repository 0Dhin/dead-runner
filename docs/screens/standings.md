---
kind: screen
title: The standings — W16
status: current
updated: 2026-09-25
verified: 27b38c5f25
figma: W16
source:
  - src/ui/screens/standings.ts#standingsPage
  - src/ui/screens/standings.ts#lodgeStandings
  - src/meta/podium.ts
---

# The standings

The Last Lodge's day on screen, in four places, every read ASYNCHRONOUS — a
section is drawn at once with *Reading the standings…* and filled when the
server answers. Nothing is drawn at all when the build names no server.
"Standings", never "leaderboard": a board is what the player plays.

- **The Lodge's page** (`lodgeStandings`, on [a place's page](place.md)):
  the top five, then — below them — a gap row and you with a neighbour
  either side, your row lifted with a *You* chip; when the day turns over;
  *Your name*.
- **The whole day** (`standingsPage`): *Today · Yesterday*; your place (a
  button that scrolls to your row) and your best; a hundred deep, the top
  three in gold, a hidden name dim; *Tap a name to report it.*
- **Tonight** ([tonight](tonight.md)): the Lodge card's foot as a podium
  (`meta/podium.ts`), and *Yesterday's standings* under the dock.
- **The endings** ([overrun](overrun.md)): *Your place today*, once replayed.

**The sheets.** THE NAME SHEET: a Field checked as it is typed against
`meta/names.ts`, **Save** disabled until it passes; the server still
decides whether it is taken. REPORT: one Destructive *Report this name*.
LEAVE (from [Account](account.md)): what goes, that posting goes off, that
progress is kept. A name or a leave sheet put away while the server is
still answering is not closed again when it answers: it pops only itself,
never the page under it.

**Kit.** Row (with `rank`, `mine`), rowGap, Field, Segmented, Chip, Button,
Section header, Footnote.

**Rules.** a score is only what its replay reached ([standings](../systems/standings.md)) ·
not taken: [the histogram](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md).
