---
kind: decision
title: A row that selects is not a row that navigates
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/kit/row.ts
  - src/ui/screens/draft.ts
---

# A row that selects is not a row that navigates

**Decision.** Being tappable and having a chevron came apart in the kit: a
Row is a button whenever it has an action, and `navigation` is what the
chevron MEANS. Three choices with one picked are a Segmented.

**Why.** The find's three drops were Navigation rows, and three chevrons
promised three screens; the old Practice screen's place list did the
same. The kit already had the component for "three choices, one picked",
so the fix removed a variant rather than adding one. Tonight's place
picker, when it replaced that list (2026-09-18), was a CARD with the whole
of it as one target for the same reason — it selects, so there is nothing
behind it to chevron at — and is a deck of them now.

**Consequences.** A Row's `detail` may be a Node (the threat's pips) as
`icon` may; a Section header may carry a `danger` tone (the second and
last red W10 spends). Lives in [the find](../screens/find.md) and
[the shell and the kit](../systems/shell-and-kit.md).
