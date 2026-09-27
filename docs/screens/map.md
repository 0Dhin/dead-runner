---
kind: screen
title: The Night — the map, W5
status: current
updated: 2026-09-26
verified: 14d9c7b9d3
figma: W5
source:
  - src/ui/screens/night.ts#nightMap
  - src/ui/screens/route.ts
---

# The map

The run map, between boards: where a road is chosen. The map IS the title —
an inline nav bar, nothing above it but the sky clock — over the street
just survived, a vertical veil doing the work where the nodes are, the
route's sky faint in it (dusk at the head, the dawn at the foot).

**Top to bottom.**
- Nav bar: the place and tier (and *Dread n*), back *Tonight*, the hour as
  a `detail`.
- THE SKY CLOCK: a hairline from the place's dusk to its dawn, *Dawn in 3
  boards*.
- THE FIELD (`routeField`, shared with [the place's page](place.md)): Start
  at the top, Dawn at the foot. A node is a TOKEN drawn by its kind (the
  kit's Node): a plain fight small and grey, somewhere that gives lit in
  its own colour, the Nest red and larger, Dawn the largest, in gold. The
  ROADS CURVE: each leaves a node from its foot and comes down into the
  next from above, on a faint bed; a lone board between Start and Dawn
  swings off the middle, one side and then the other (the night's seed
  picks which first), so the road winds. Where you stand is FILLED, the
  roads out of it lit and their dashes walking toward the choice,
  everything else receding with distance; the road walked in the tint
  and solid (a hard road's too), the last of it drawn in as the map
  arrives; the HARD ROAD's token ringed and lit red (the kit's `hard`),
  always labelled, its road dashed until walked; a label only where you can act,
  a special's name under its label (an unlabelled one wears a mark); the
  fallen's first name on their layer, holding out or turned
  (`NightActions.fallen`, since the run knows only where). The drawing
  arrives a layer at a time and scales to its room (`fitRoute`).
- THE FOOT: a *Loadout* row — the ball in play and what the bag holds
  beside it (*Frost · Bag · Wildfire ×2*, or *Frost · the bag empty*), the
  shield as its detail — and a hint.

**What a tap does.** A reachable node → [the board preview](board-preview.md).
*Tonight* → LEAVE FOR NOW: the night waits and Tonight offers *Continue*;
nothing ends. The Loadout row → [the loadout](loadout.md) on the road. The
map has no Filled button: its action is a road.

**Kit.** Nav bar, Node, Row, Group; the field is the screen's own art.

**Rules.** the tint is the road taken and red the hard road; a token's own
colour is what it holds · a fork is a diamond ([night and board](../systems/night-and-board.md)) ·
TWO HALVES OF ONE DRAWING NEED ONE COORDINATE SYSTEM: the nodes are a
percentage of the field and the roads' SVG stretches, so a road is
vertical where it meets a circle (a stretch never moves that point) and
its strokes do not scale; a labelled node's caption is out of flow so
`translate: -50% -50%` centres the circle, and a road runs on under it,
the type haloed ·
[the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md).
