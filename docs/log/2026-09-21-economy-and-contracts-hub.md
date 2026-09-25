---
kind: log
title: The economy's ladder, the contracts hub and the dailies
status: current
updated: 2026-09-24
date: 2026-09-21
source:
  - src/config/economy.ts
  - src/meta/dailies.ts
  - src/meta/run.ts
  - scripts/economy.ts
---

# The economy's ladder, the contracts hub and the dailies (2026-09-21)

The economy's numbers had been placeholders on a Figma page this tooling
could not reach. `4108eb3`, `3928198`, `53a3058`.

- **A price became a band**, a future row picking a band rather than a
  number ([decision](../decisions/2026-09-21-a-price-is-a-band.md)).
- **The night's pay was made whole.** `night.pay.board` had been the
  overrun's alone, so a night walked to morning banked less than one lost
  on board five. The repeat rate moved to the run (`Run.again`) so the
  ending says what lands; `Run.income` became the ledger by source.
- **The contracts became a hub** — five rows became fifty in groups and
  chains, a stat QUALIFIED by a record the profile already keeps
  ([decision](../decisions/2026-09-15-a-contract-is-derived.md)).
  `read()` ends in `contractsAfter`: fifty rows arriving at "0 of 200"
  over a history of thousands was the tell. The Void's feat, the one
  written against losing, took a new `overruns` stat.
- **The dailies came back as contracts, not a night**
  ([decision](../decisions/2026-09-15-a-contract-is-derived.md)), with
  `test/dailies.test.ts` holding midnight.
- **`npm run economy` was written.** Its first verdicts set the split the
  bands target and found what the roguelike answered three days later:
  with the shelf bought out in about twenty nights, 8,630 scrap sat idle
  by day 63 ([economy](../measurements/economy.md)).
- **Start over** (`clearAll`): the legacy `zb.best` goes with the
  profile and the night, because `load()` folds it in when there is no
  profile and a reset that left it would hand the new player their old
  best.

Systems: [economy-and-contracts](../systems/economy-and-contracts.md),
[run](../systems/run.md).
