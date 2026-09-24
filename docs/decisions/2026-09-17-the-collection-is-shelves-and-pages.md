---
kind: decision
title: The collection is shelves and pages, and a page shows a trade
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes:
superseded-by:
source:
  - src/ui/screens/collection.ts
  - src/ui/screens/item.ts
  - src/ui/kit/shelf.ts
  - src/meta/record.ts
---

# The collection is shelves and pages, and a page shows a trade

**Decision.** Every table is a horizontal Shelf of tiles (a slider on every
pointer: flick, drag, hover arrows, wheel); a TILE OPENS THE ROW'S PAGE,
and equipping and buying live behind the page's one button. A page shows
a TRADE, never a rating: paired bars against the baseline row (the
Standard, the Cordon, the walker), the delta in quiet ink, never green or
red. Bodies have pages too, and their words live on the row. A record per
row (`meta/record.ts`) is tallied per board off the row the sim held.

**Why.** Every ball and shield is a sidegrade, so a page coloured for good
and bad would argue with the game; a shelf you can only look at is what
makes a collection feel like one; a segmented control had shown one shelf
of three and hidden the other two; and a record per row is the counter a
feat or an upgrade on a row is written against — the same derived, never
incremented, rule the contracts follow.

**Not taken.** A grid. Deltas coloured. Equipping on the tile (W4's
pickers still equip on tap, which is the fast path).

**Consequences.** A change on a pushed page rebuilds the whole stack under
it (`Shell.rebuild`, `stackOf`), so backing out never shows yesterday.
The hub's LEAD changed on 2026-09-24 — a roster and a shop above the
shelves ([the collection is a roster](2026-09-24-the-collection-is-a-roster.md))
— and this rule stands beneath it. Lives in [the collection](../screens/collection.md)
and the item pages.
