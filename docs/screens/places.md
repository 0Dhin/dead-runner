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
one rule. Every place is on it — the three built (in `placeOrder`, the
free places first) and the three still to come (`CONFIG.night.coming`:
The Car Park, The Underpass, The Rooftop) — because the list is what says
what there is to reach. A between-night page (*Collection* back, the tab
bar live).

**Top to bottom.** One group:
- A built place: its SILHOUETTE leading (`routeMark`, the route as a
  glyph at a twelfth of the map's size — no two places may share one), its
  name, its rule (or, shut, what opens it — *Beat Halloway Street on Easy
  to open*, or *In the full game*), and a pip per difficulty beaten on the
  right. A shut place is dim and plain.
- A coming place: its name, *Beat The Park to open*, an empty slot where
  the mark would be, three empty pips, dim.

**What a tap does.** An open place → [the place's page](place.md) with
`back: 'Places'`, its trail carried so a contract taken there redraws the
list and the hub beneath.

**Kit.** Row, Group, the pips (`tierPips`).

**Rules.** a place opens by beating the one before it on Easy — never
scrap ([night and board](../systems/night-and-board.md), [profile and save](../systems/profile-and-save.md));
the silhouette is a mark because the shape is held unique by test.

**Replaced** the same list without its marks (2026-09-20,
[log](../log/2026-09-20-the-tray-the-rail-and-the-hud.md)); built
2026-09-17. The Figma counts five places on it; there are six.
