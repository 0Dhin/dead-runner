---
kind: screen
title: Places — W18
status: current
updated: 2026-09-24
figma: W18
source:
  - src/ui/screens/place.ts
  - src/ui/screens/route.ts
  - src/config/night.ts
---

# Places

A LIST, not a grid, off the collection's *More* group (`places`): a place
is a paragraph and a set of pips, and a tile would have nowhere to put the
one rule. Every place is on it — the built ones in `placeOrder` and the
ones still to come (`CONFIG.night.coming`) — because the list is what says
what there is to reach.

**Top to bottom.** One group:
- A built place: its SILHOUETTE (`routeMark`, the route at a twelfth of
  the map's size — no two places share one, held by test), its name, its
  rule (or, shut, what opens it, or *In the full game*), a pip per
  difficulty beaten. A shut place is dim.
- A coming place: its name, what will open it, three empty pips, dim.

**What a tap does.** An open place → [the place's page](place.md), its
trail carried so a change there redraws the list beneath.

**Kit.** Row, Group, the pips (`tierPips`).

**Rules.** a place opens by beating the one before it on Easy, never for
scrap ([profile](../systems/profile-and-save.md)).
