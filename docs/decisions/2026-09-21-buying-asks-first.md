---
kind: decision
title: Buying a row asks first; a ball and a look do not
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/item.ts
  - src/ui/screens/collection.ts
  - src/ui/screens/contracts.ts
---

# Buying a row asks first; a ball and a look do not

**Decision.** A page's *Buy · ⬡ 500* opens a SHEET — the row and its art,
its price, *You have*, *After*, a Filled *Buy for ⬡ 500* and a Gray *Not
now* — and the sheet is where the scrap is spent; the page then redraws
with its *Yours* chip and an *Equip* foot while the nav bar's balance rolls
down. A price the player cannot meet reads *⬡ 500 · 280 more*, Gray and
disabled, with a footnote naming where the rest would come from
(`nearestPay`: scrap waiting on Contracts, else the contract or daily
furthest along). A BALL (a lot at a time, 2026-09-24) and a LOOK do not
ask: small change, and the count moving under the button is the
confirmation.

**Why.** A price is a decision and a phone thumb slips — the same reason
the give-up sheet exists — and a balance before and after in front of the
thumb is what makes it one. A disabled price with no way forward is a
wall; the nearest pay names a place to go.

**Not taken.** Buying on the tile (a picker still buys on tap before the
night, through `chooser`'s `onBuy`; the deep path is the page's).

**Consequences.** `buySheet` is one function used by the item pages, the
shop's *For sale* rows, the pack's tiers and a lost shield's *Replace*.
Lives in [a ball's page](../screens/item-ball.md), [a shield's page](../screens/item-shield.md)
and [the collection](../screens/collection.md).
