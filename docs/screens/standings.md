---
kind: screen
title: The standings — W16
status: current
updated: 2026-09-24
figma: W16
source:
  - src/ui/screens/standings.ts
  - src/ui/screens/tonight.ts
  - src/ui/screens/place.ts
  - src/app/standings.ts
  - src/meta/podium.ts
---

# The standings

The Last Lodge's day on screen, in four places, every read ASYNCHRONOUS —
a section is drawn at once with *Reading the standings…* and filled when
the server answers. Nothing is drawn at all when the build names no server
(`Standings.on`). "Standings", never "leaderboard": a board is what the
player plays.

**The Lodge's page** (`lodgeStandings`, on [a place's page](place.md)):
*Today's standings* with *See all*; the top five, then — when you stand
below them — a gap row and you with a neighbour either side, your row
lifted in the tint's soft fill with a *You* chip; *38 on the standings. A
new day in 6 h 12 min.*; *Your runs are not posted…* when posting is off;
*Your name* (a navigation row to the name sheet).

**The whole day** (`standingsPage`, *Standings*): a Segmented *Today ·
Yesterday*; two tiles — *Your place* (*#35 of 49 today*, and a button that
scrolls to your row) and *Your best today*; *The Last Lodge*, a hundred
deep, ranks in tabular secondary ink and gold for the top three, your row
lifted, a hidden name dim; *… Tap a name to report it.*; *You* with the
name row.

**Tonight** ([tonight](tonight.md)): the Lodge's card foot once you have
run it (`lodgeFace`) — three places (`meta/podium.ts`: the top three, or
the leader, the one to pass and *You*) over the news line — and, under the
dock, *Yesterday's standings*, final, the top three and your place under a
gap, with *See all* opening the whole day on Yesterday.

**The endings** ([overrun](overrun.md)): *Your place today*, filled in when
the run has been replayed.

**The sheets.** THE NAME SHEET: a Field checked as it is typed against
`meta/names.ts` (*16 characters at most…*, *Everyone on the standings will
see it.*, or why not), **Save** (Filled, disabled until it passes) and
*Cancel*; the server still decides whether it is taken. REPORT: a name
tapped, one Destructive *Report this name*, *Thank you. A name reported
enough is hidden.* LEAVE (from [Account](account.md)): *Your name and your
runs · Gone* in red, *Posting your runs · Off*, *Your progress · Kept*, a
Destructive *Leave the standings* and *Stay on them*.

**Kit.** Row (with `rank` and `mine`), rowGap, Field, Segmented, Chip,
Button, Section header, Footnote, the stat tiles.

**Rules.** a score is only what its replay reached ([standings](../systems/standings.md)) ·
[a list, not a histogram](../decisions/2026-09-23-w16-a-histogram-of-the-day.md) ·
one word per thing.

**Replaced** W16 as designed (a rank and a histogram), never built for want
of a server; built 2026-09-23, the podium and yesterday 2026-09-24
([standings](../systems/standings.md) has the log).
