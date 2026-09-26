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

Run 2026-09-25: three modelled players (nightly · three a week · twice a
day) over nine weeks, seed 1, the dawn rates as `PLAYERS` states them. The
kit is a shield, a bag of one, two or three and the ball a night opens
with; balls cost 20–28 scrap. The model serves a ball of the bag on every
board while it holds one, loses `LOST` = 1.6 rallies a board — what the
reference that can miss loses on every level (91 over 57 boards, 53 of them
over an open edge) — each spending the ball in play in the sim's own order,
and buys every ware a trader's stall allows, cheapest first, out of the
night's scrap.

| Player | The shelf by (window) | Idle at the end | On a ball | The stall |
|---|---|---|---|---|
| Nightly | day 17 (11–26) | 5.3 nights' pay (487) | 46 % | 35 met, 77 wares for 1,915 |
| Weekend | day 47 (26–60) | 20.9 nights' pay (1,725) | 47 % | 13 met, 26 wares for 642 |
| Grinder | day 12 (6–13) | 4.7 nights' pay (376) | 41 % | 50 met, 112 wares for 2,784 |

| Claim | Rule | Verdict |
|---|---|---|
| The shelf's pace | the bands summed over the shelf under the top band, within 0.7–1.6× | PASS for all three |
| Scrap keeps a job | under fifteen nights' pay idle at the end | PASS for the nightly (5.3) and the grinder (4.7); FAIL for the weekend player (20.9) |
| A ball is played | a stocked ball on a fifth to two thirds of the boards | PASS (46 %, 47 %, 41 %) |
| The split | no source over 60 % or under 15 % of the first four weeks (target about 40 / 30 / 30) | PASS (nights · contracts · dailies: 34 / 33 / 33, 27 / 44 / 29, 40 / 29 / 31) |

The weekend player's FAIL is recorded as it stands, not tuned: it ends the
nine weeks with the shelf under the top band bought and 1,725 scrap saved
toward the Arc at 2,000, the last row. Whether saving for the top row is
idle scrap is a call still owed.

Past the shelf: balls bought 84 for 1,828, 16 for 366 and 199 for 4,390;
paint 15 for 3,750, none, and 16 for 4,000; recruits 12 for 1,440, 4 for
480 and 34 for 4,080, the grinder mending for 360. No player bought a shield
back. The fallen were put down by no player: the players go back for them
and bring them home alive, and a rescue is not a fallen put down. The
player is the model, not the sim ([what it assumes](../instruments/economy.md)):
it sends out the least wounded, replaces someone only when the Camp is down
to one, and fills the bunks once the shelf is bought.
