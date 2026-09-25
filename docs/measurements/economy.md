---
kind: measurement
title: The economy — days a row costs, and whether scrap keeps a job
status: current
updated: 2026-09-24
instrument: economy
source:
  - scripts/economy.ts
  - src/config/economy.ts
  - src/config/stash.ts
  - src/config/night.ts
---

# The economy — days a row costs, and whether scrap keeps a job

```
npm run economy
```

Last run 2026-09-24, after the trader, the pay per board as it clears,
balls at 40–55, the wardrobe and the replacement at a quarter. Three
modelled players (nightly · three a week · twice a day) over nine weeks.

| Claim | Rule | Last verdict |
|---|---|---|
| The shelf's pace | the bands summed over the shelf under the top band, within 0.7–1.6× | PASS for the nightly and weekend players; the grinder, who loses three nights in four in the model, lands its last paced row about five days past its window, by design |
| Scrap keeps a job | under fifteen nights' pay idle at the end | PASS (8,630 idle by day 63 before balls were spent; 6,158 with balls at 20–30 and no wardrobe) |
| A ball is played where it is worth one | a stocked ball on a fifth to two thirds of the boards | PASS |
| The split | no source over 60 % or under 15 % of the first four weeks (target about 40 / 30 / 30) | PASS |

The model also set two numbers: at a replacement of 0.4 the nightly player
bought shields back eighteen times in nine weeks for 6,000 scrap, so it is
0.25; at the stall's first markup nothing was ever bought, so it sells at
the stash's price. The player is the model, not the sim.
