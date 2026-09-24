---
kind: decision
title: Selling a row back
status: rejected
updated: 2026-09-24
decided: 2026-09-21
source:
  - src/meta/profile.ts
---

# Selling a row back

**Decision.** Rejected: a row bought, found or earned is owned for good
(`Profile.owned`) and is never sold back for scrap.

**Why.** A collection is a thing that grows; a row that can be sold is a
row that can be churned, and the record per row — the boards it was held
on, the counters a mark or a contract is written against — would be
orphaned by its sale. Scrap's sink past the shelf is balls and looks, not
the shelf itself.

**Taken instead.** Upkeep: balls a ball at a time, the wardrobe, a lost
shield's replacement ([the stash](../systems/stash-and-fallen.md)).

**Consequences.** `spend` and `keepFind` are idempotent one-way writes;
what a fall takes is a shield's PRESENCE (`lost`), never the row.
