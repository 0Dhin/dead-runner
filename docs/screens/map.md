---
kind: screen
title: The Night — the map, W5
status: current
updated: 2026-09-24
figma: W5
source:
  - src/ui/screens/night.ts
  - src/ui/screens/route.ts
  - src/ui/kit/node.ts
  - src/main.ts
---

# The map

The run map, between boards: where a road is chosen. The map IS the title
— an inline nav bar, nothing above it but the sky clock. Scrim 0.34 over
the street just survived, with a vertical veil (`ng-veil`, the `back`
layer) doing the work where the nodes are.

**Top to bottom.**
- Nav bar (inline): *Halloway Street · Medium* (*· Dread n*), back
  *Tonight*, the hour as a `detail`.
- THE SKY CLOCK: a hairline from the place's own dusk to its dawn with the
  hour marked, *Dawn in 3 boards* beside it.
- THE FIELD (`routeField`, the drawing shared with the place's page):
  layers top to bottom, Start at the top and Dawn at the foot. Where you
  stand is FILLED with the glyph knocked out, the roads out of it full size
  and lit, everything else receding (0.09 a layer, floor 0.62, Dawn never
  under 0.86); the road walked in the tint; the HARD ROAD ringed red, always
  labelled, its road dashed; a special's violet mark; a label only where
  you can act (here, the roads out, Dawn, a hard road) and *Your fallen* on
  the layer they walk. The whole drawing scales to the room (`fitRoute`).
- THE FOOT: a *Loadout* row (subtitle *Pack · Frost ×2* or *Pack · empty*,
  detail the shield) and a hint (*Two roads. Tap one to see what is down
  it.* / *Tap the road ahead.*).

**What a tap does.** A reachable node → [the board preview](board-preview.md)
as a sheet. *Tonight* → LEAVE FOR NOW (`suspend`): the night waits here and
Tonight offers *Continue*; nothing ends. The Loadout row → [the loadout](loadout.md)
in `road` mode, and back from it the map is REMADE so the row is current.
The map has no Filled button: its action is a road.

**Kit.** Nav bar, Node, Row, Group; the field is the screen's own art.

**Rules.** the map has two colours — the tint is the road taken, red the
hard road and nothing else ([log](../log/2026-09-18-the-pushed-pages-and-the-settings-tab.md));
a fork is a diamond and the field fits the room ([night and board](../systems/night-and-board.md),
[log](../log/2026-09-15-the-shell.md)); the way out is the nav bar's leading
slot ([the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md)).

**Replaced** a Gray *Leave* at the foot that ENDED the night, a place band in
the gutter, and seven labels down a column — [log](../log/2026-09-15-the-shell.md).
