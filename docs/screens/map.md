---
kind: screen
title: The Night — the map, W5
status: current
updated: 2026-09-25
verified: 8c2ccd5258
figma: W5
source:
  - src/ui/screens/night.ts#nightMap
  - src/ui/screens/route.ts
---

# The map

The run map, between boards: where a road is chosen. The map IS the title —
an inline nav bar, nothing above it but the sky clock — over the street
just survived, a vertical veil doing the work where the nodes are.

**Top to bottom.**
- Nav bar: the place and tier (and *Dread n*), back *Tonight*, the hour as
  a `detail`.
- THE SKY CLOCK: a hairline from the place's dusk to its dawn, *Dawn in 3
  boards*.
- THE FIELD (`routeField`, shared with [the place's page](place.md)): Start
  at the top, Dawn at the foot. Where you stand is FILLED, the roads out of
  it lit, everything else receding with distance; the road walked in the
  tint; the HARD ROAD ringed red, always labelled, its road dashed; a
  label only where you can act; the fallen's first name on their layer,
  holding out or turned (`NightActions.fallen`, since the run knows only
  where). The
  drawing scales to its room (`fitRoute`).
- THE FOOT: a *Loadout* row — the ball in play and what the bag holds
  beside it (*Frost · Bag · Wildfire ×2*, or *Frost · the bag empty*), the
  shield as its detail — and a hint.

**What a tap does.** A reachable node → [the board preview](board-preview.md).
*Tonight* → LEAVE FOR NOW: the night waits and Tonight offers *Continue*;
nothing ends. The Loadout row → [the loadout](loadout.md) on the road. The
map has no Filled button: its action is a road.

**Kit.** Nav bar, Node, Row, Group; the field is the screen's own art.

**Rules.** two colours — the tint is the road taken, red the hard road and
nothing else · a fork is a diamond ([night and board](../systems/night-and-board.md)) ·
TWO HALVES OF ONE DRAWING NEED ONE COORDINATE SYSTEM: the nodes are a
percentage of the field and the roads' SVG stretches, and a labelled node's
caption is out of flow so `translate: -50% -50%` centres the circle ·
[the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md).
