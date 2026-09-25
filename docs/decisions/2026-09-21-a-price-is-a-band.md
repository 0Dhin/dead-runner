---
kind: decision
title: A price is a band, a beaten campaign pays at a rate, and a look is only a look
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/economy.ts
  - src/config/wardrobe.ts
---

# A price is a band, a beaten campaign pays at a rate, and a look is only a look

**Decision.** A priced row sits on one of three BANDS (500 · 1,000 · 2,000,
about two, four and eight nights). A night on a campaign already beaten banks
half its own pay. Past the shelf scrap buys LOOKS, which move nothing the sim
reads. Lives in [economy-and-contracts](../systems/economy-and-contracts.md).

**Why.** What a price MEANS is nights, and `npm run economy` can say what a
band means in days for three kinds of player. Without a one-attempt rule the
easiest place is a scrap farm, so the currency thins, never the run. The shelf
was bought out in about twenty nights and 8,630 sat idle by day 63; a look is
the one thing scrap buys that no one plays better with.

**Not taken.**
- A price per row tuned by feel (nothing to hold it to).
- An attempt limit (the daily is gone; a rate instead).
- Selling a row back (a collection grows, and its record would be orphaned).
- A paint on the rim (no two rows share a rim colour); a look with a number in it.
