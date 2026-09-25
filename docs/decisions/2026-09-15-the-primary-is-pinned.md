---
kind: decision
title: The primary is pinned at the foot, a row that selects is not a row that navigates, and a card is its own action
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/kit/row.ts
  - src/ui/screens/draft.ts
---

# The primary is pinned at the foot, a row that selects is not a row that navigates, and a card is its own action

**Decision.** Every overlay's action is pinned at the foot, one Filled button
a screen. A Row with an action is a button and a chevron means it navigates;
each of the draft's cards is one button, taken by a tap anywhere. Lives in
[the shell and the kit](../systems/shell-and-kit.md).

**Why.** Under the content the primary sat at a different height on every
screen, and on the map the action least wanted had the most reachable place.
The find's three drops were navigation rows promising three screens. A *Take*
button in a card's header was a two-step on a target a few millimetres wide
beside what the eye had already picked.

**Not taken.**
- A Filled button on the draft (there is no default choice); a *Take* per card.
