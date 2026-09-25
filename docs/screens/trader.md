---
kind: screen
title: The trader — W8b
status: current
updated: 2026-09-24
verified: d760653528
figma: W8b
source:
  - src/ui/screens/draft.ts#theTrader
---

# The trader

A stall at the end of a trader board, in the find's shape, selling for what
the night has earned — which lands as each board clears.

**Top to bottom.**
- *A trader*, the night's own scrap as the large title.
- THE WARES (`run.wares`), a row each: balls for the pack drawn as
  themselves, two shield pips, a drop. Right of each a small Tinted price,
  or why it cannot be bought (*Bought*, *40 short*, *The shield is whole*,
  *Already carrying one*). A bought row dims.
- **Walk on** (Filled), pinned.

**What a tap does.** A price → `run.buy` out of the night's scrap, the run
written down, the stall redrawn in place. Walk on → the map. Nothing is
owed for leaving empty-handed.

**Kit.** Button, the scrap glyph; the ware rows are the screen's own layout.

**Rules.** the trader is a node type and a lighter board
([night and board](../systems/night-and-board.md)); what it sells is
[the stash's](../systems/stash-and-fallen.md).
