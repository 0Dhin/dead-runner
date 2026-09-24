---
kind: decision
title: A price is a band, and scrap's first job is pace
status: accepted
updated: 2026-09-24
decided: 2026-09-21
source:
  - src/config/economy.ts
  - test/economy.test.ts
---

# A price is a band, and scrap's first job is pace

**Decision.** A priced row sits on one of three BANDS
(`CONFIG.economy.bands`: 500 · 1,000 · 2,000 — about two, four and eight
nights of play), and a future row picks a band, not a number.

**Why.** Scrap buys rows and never power, so what a price MEANS is nights;
stated as a band a shelf of twenty stays as balanced as a shelf of four,
and `npm run economy` can say what the bands mean in DAYS for three kinds
of player — the only argument for moving one.

**Not taken.** A price per row, tuned by feel (nothing to hold it to);
prices on the Figma page (unreachable by this tooling; the bands are the
placeholders that stood in).

**Consequences.** `test/economy.test.ts` holds every priced row to a band
and the standing contracts to about the shelf; the pace claim is summed
over the shelf under the top band and read in a 0.7–1.6× window, since
scrap has more jobs than rows now ([economy](../measurements/economy.md)).
Lives in [economy-and-contracts](../systems/economy-and-contracts.md).
