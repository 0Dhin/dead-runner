---
kind: log
title: A place's page is headed by its picture, the night is a winding road from dusk to dawn, and a fork is chosen side by side
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/ui/screens/place.ts
  - src/ui/screens/route.ts
  - src/ui/screens/level.ts
  - src/ui/kit/node.ts
---

# A place's page is headed by its picture, the night is a winding road from dusk to dawn, and a fork is chosen side by side

The user asked for the place pages to lead with the board's picture, Play
and the difficulty, then the map; for a map that looked less uniform; for
the right information when choosing a level; and for road cards with less
on them.

Four facts were wrong first. *6 boards* on the header and *8 of 8 boards
cleared* under it were two counts of one word: the header now says *6
boards a night* and the map *8 boards*. The red count of nights ended on a
layer was every difficulty summed under a picker that showed one, and the
layer's two roads summed together: `PlaceRecord.overruns` is kept per
difficulty and drawn per level (an older save's bare list names no
difficulty and is not placed). *Far more of them* on the hard road was
false on the Park at Easy (the Cache before Dawn sends 96, the hard road
41), so the hard road now says what it pays. The threat pips were left:
they are the number the board spends, and the faces now say the count.

Built: the Poster heads the page (`hero`), the bar's title arriving once
the card's has scrolled under it; the dock in Tonight's order; Play pinned
over the tab bar once the dock's has gone. The Node became a lit token by
kind, larger for danger and Dawn; the roads curve, leave a node from its
foot and wind off the middle; a place's night is drawn on a sky from dusk
to the dawn with a gold check on what is cleared; the run map's walked
road draws itself in and the roads out walk toward the choice. A road's
preview became three facts and its exceptions, and a fork both roads side
by side ([decision](../decisions/2026-09-26-a-fork-is-chosen-side-by-side.md)).
The first road beds read as grey pipes and were thinned; the first curves
(half the layer straight at each end) stepped across the fork and were
eased. A review after took out what the pass left twice: the hard road's
red token (three copies, now the kit's `hard`), the dimming of what lies
ahead (undone in three places, now the map's alone), a board generated
twice per road; and fixed a live hard road's dashes that jumped on each
loop, a walked hard road that would not draw in, a Dawn that paid
*Nothing*, and a title watch that guessed the bar's height. Looked at in the dev server; the timing of the draw-in and the
walking dashes is the eye's, not a still's.
