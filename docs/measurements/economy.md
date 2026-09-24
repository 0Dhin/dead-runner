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
npm run economy                 # nine weeks, three players, about a minute
npm run economy -- --days 21    # the quick look
npm run economy -- --dawn 0.8   # players who reach dawn more often
```

Last run 2026-09-24, after the trader, the pay per board as it clears,
balls at 40–55, the wardrobe and the replacement at a quarter. Three
modelled players (nightly · three a week · twice a day) walk nine weeks
with every night played for real on the reference; the print is the day
each row was bought, the split by source, balls bought and lost, looks
bought and what is left idle, then PASS/FAIL per player.

**The claims, and where they stood** (the instrument's own header holds
the numbers below; a re-run replaces them):

| Claim | Rule | Last verdict |
|---|---|---|
| The shelf's pace | the shelf's rows' bands summed (two, four, eight nights a row), at the player's rate, within 0.7–1.6× | PASS for the nightly and weekend players; the grinder, who loses three nights in four in the model, lands its last paced row about five days past its window on balls alone, and that is the design |
| Scrap keeps a job | under fifteen nights' pay idle at the end (28 days or more) | PASS: 8,630 sat idle by day 63 before balls were a thing spent, 6,158 still did with balls at 20–30 and no wardrobe; balls at 40–55 plus the wardrobe took it under |
| A ball is played where it is worth one | a stocked ball on a fifth to two thirds of the boards past the first week | PASS |
| The split | no source over 60 % or under 15 % of the first four weeks (nights · contracts · dailies; the target is about 40 / 30 / 30) | PASS |

**What the model found, and the numbers it set**: at `stash.replace` 0.4
the nightly player bought shields back eighteen times in nine weeks for
6,000 scrap — a shelf's worth — and never finished the shelf, so the
replacement is 0.25 and the Cordon is never bought back at all (a shelter
hands a bare bearer one); at two balls and a fifth over, the trader's
cheapest ball was 96 against a Street night's 80-odd by its fourth board
and nothing was ever bought, so the stall sells one ball at the stash's
own price, pips at 30 and a drop at 25; the pace window widened from
1.35× to 1.6× because scrap buys balls, looks and a lost shield now, not
the shelf alone.

The player is the model, not the sim: what a board yields is measured,
what a player does with a night is assumed and printed. Move a price, a
pay or a contract and run this before believing it.
