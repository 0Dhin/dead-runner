---
kind: screen
title: The trader — W8b
status: current
updated: 2026-09-24
figma: W8b
source:
  - src/ui/screens/draft.ts
  - src/main.ts
---

# The trader

A stall at the end of a trader board (`run.owed === 'trade'`), in the
find's shape — the halo, scrim 0.72 — selling for what the night has
earned, which lands as each board clears.

**Top to bottom.**
- The eyebrow *A trader*, the night's own scrap as the large title, *What
  the night has earned. Spend it here, or carry it on.*
- THE WARES (`run.wares`), a row each: balls for the pack drawn as
  themselves (*Frost ×2 · Into the pack. hook*), *2 shield pips* as two lit
  pips (*Back on the shield, now.*), a drop drawn as itself (*Falls at the
  next board's opening.*). Right of each, a small Tinted price — or why it
  cannot be bought: *Bought*, *40 short*, *The shield is whole*, *Already
  carrying one*. A bought row dims.
- **Walk on** (Filled), pinned.

**What a tap does.** A price → `run.buy(w, i)` out of the night's scrap,
the run written down, the stall REDRAWN IN PLACE (`shell.replace`). Walk
on → `run.bank()` and the map. Nothing is owed for leaving empty-handed.

**Kit.** Button (small tinted), the scrap glyph; the ware rows are the
screen's own layout.

**Rules.** the trader is a node type and a lighter board ([night and board](../systems/night-and-board.md));
what it sells and at what price is [the stash's](../systems/stash-and-fallen.md).

**Replaced** nothing — built 2026-09-24 with the roguelike
([log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)).
