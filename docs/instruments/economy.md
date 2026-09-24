---
kind: instrument
title: economy — how many days a row costs, and whether scrap keeps a job
status: current
updated: 2026-09-24
command: npm run economy
source:
  - scripts/economy.ts
  - src/config/economy.ts
  - src/config/stash.ts
  - test/economy.test.ts
---

# economy — the price's instrument

**What it measures.** `levels` answers "is this board fair"; this answers
"is this price fair", and neither is arithmetic. Three kinds of player
(nightly, three a week, twice a day) walk nine weeks with every night
played FOR REAL — the reference on the real sim, `Run` and `recordNight`
as the app uses them, the pack from the stash, a fallen met in its place,
the dailies rolled over, every contract taken the day it is done. Each
buys the cheapest row the day they can, keeps a stash of balls stocked,
packs four, plays one on every board worth one, walks on from some dawns,
goes back for a fallen, and once the shelf is theirs buys looks. It
prints the day each row was bought, the split of scrap by source, balls
bought and lost, looks bought and what is left idle — then PASS/FAIL per
player. About a minute. See [economy and
contracts](../systems/economy-and-contracts.md), [stash and
fallen](../systems/stash-and-fallen.md).

**How to run it.** `npm run economy` (63 days); `-- --days 21` is the
quick look; `-- --dawn 0.8` scales how often the players reach dawn;
`-- --seed N` moves their luck by about two days.

**What it claims.**

- THE SHELF'S PACE: the bands (`CONFIG.economy.bands`, about two, four and
  eight nights a row) summed over the shelf under the top band, landed
  within 0.7–1.6× those nights in days — scrap has more jobs than rows.
- SCRAP KEEPS A JOB (only at 28 days or more): under fifteen nights' pay
  idle at the end.
- A BALL IS PLAYED WHERE IT IS WORTH ONE: a stocked ball on a fifth to
  two thirds of the boards past the first week.
- THE SPLIT: no source (nights, contracts, dailies) carries more than
  60 % or less than 15 % of the first four weeks.

`test/economy.test.ts` holds the shape it measures: a priced row sits on
a band, a night pays for what was survived, the repeat rate thins only the
night's own pay, the ledger adds up to what it banked.

**What it cannot feel.** THE PLAYER IS THE MODEL, NOT THE SIM: what a
board yields is measured; how often a player reaches dawn on each
difficulty, takes the hard road, skips a draft, walks on, and which
boards they spend a ball on are ASSUMED (`PLAYERS` in the script) and
printed. Whether a price feels fair to a person. Move a price, a pay or a
contract and run this before believing it.

**Where its numbers live.** [economy](../measurements/economy.md).
