---
kind: measurement
title: The economy — days a row costs, and whether scrap keeps a job
status: current
updated: 2026-09-25
instrument: economy
source:
  - scripts/economy.ts
  - src/config/economy.ts
  - src/config/stash.ts
  - src/config/night.ts
  - src/config/people.ts
---

# The economy — days a row costs, and whether scrap keeps a job

```
npm run economy
```

Last run 2026-09-25, after a ball became a thing spent when it is LOST:
the kit a shield, a bag of one, two or three and the ball a night opens
with, balls at 20–28 scrap (from 40–55), the model serving a bag ball
whenever the bag holds one, and `LOST` = 1.6 rallies a board — what the
reference that can miss loses on every level (91 over 57 boards, 53 of them
over an open edge). Three modelled players (nightly · three a week · twice
a day) over nine weeks.

| Claim | Rule | Last verdict |
|---|---|---|
| The shelf's pace | the bands summed over the shelf under the top band, within 0.7–1.6× | PASS for the nightly (day 12) and weekend (day 41) players; FAIL for the grinder, a day early (day 5 against a window from day 6) |
| Scrap keeps a job | under fifteen nights' pay idle at the end | PASS for the nightly (4.8) and weekend (7.3) players; FAIL for the grinder (24.4) |
| A ball is played | a stocked ball on a fifth to two thirds of the boards | PASS (42 %, 39 %, 32 %) |
| The split | no source over 60 % or under 15 % of the first four weeks (target about 40 / 30 / 30) | PASS |

What set the numbers:

- **At 10–14 a ball** the grinder idled 41 nights' pay and the ball, the
  sink with no bottom, took 2,463 of its scrap; a bag caps what a night can
  lose, so the price is the dial. At 20–28 it idles 24.4; at 25–35 it
  passed (14.2), but a ball there is no longer cheap, and its shelf was a
  day early all the same, so the early pace is not the balls'.
- **Served only on a board worth one** (a fifth of them), the players
  bought a third as many balls; a cheap ball in the bag is played.
- **The kit of whoever goes out** has to be the one filled: the grinder
  rotates the least wounded, and a kit filled once a day went out empty.
- The weekend player, who failed the job before (18.4), passes it now.

The model also set two numbers: at a replacement of 0.4 the nightly player
bought shields back eighteen times in nine weeks for 6,000 scrap, so it is
0.25; at the stall's first markup nothing was ever bought, so it sells at
the stash's price. The player is the model, not the sim: it sends out the
least wounded, replaces someone only when the Camp is down to one, and
fills the bunks once the shelf is bought.
