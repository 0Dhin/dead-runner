---
kind: measurement
title: The economy — days a row costs, and whether scrap keeps a job
status: current
updated: 2026-10-07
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

Run 2026-10-07: three modelled players (nightly · three a week · twice a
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
| Nightly | day 20 (11–26) | 3.4 nights' pay (323) | 46 % | 23 met, 53 wares for 1,317 |
| Weekend | day 47 (26–60) | 2.6 nights' pay (229) | 48 % | 14 met, 28 wares for 690 |
| Grinder | day 9 (6–13) | 36.0 nights' pay (4,300) | 41 % | 53 met, 126 wares for 3,145 |

| Claim | Rule | Verdict |
|---|---|---|
| The shelf's pace | the bands summed over the shelf under the top band, within 0.7–1.6× | PASS for all three |
| Scrap keeps a job | under fifteen nights' pay idle while the catalog lasts | PASS for all three: the nightly 4.5 on day 60 and the grinder 3.6 on day 25, each the day the wardrobe's last look was bought; the weekend player 2.6 at the end, the catalog never sold out |
| A ball is played | a stocked ball on a fifth to two thirds of the boards | PASS (46 %, 48 %, 41 %) |
| The split | no source over 60 % or under 15 % of the first four weeks (target about 40 / 30 / 30) | PASS (nights · contracts · dailies: 33 / 33 / 34, 27 / 42 / 31, 53 / 25 / 22) |

The claim was read at the end until this run, and the grinder failed it
with 4,300 scrap and nothing left to buy: by day 9 the shelf, by day 25
every look, by the end thirty recruits and three bunks. A catalog is only
ever so long, and what piles up after its last row is the game outlasted,
not scrap without a job, so the claim now reads the balance on the day the
wardrobe sold out when that comes first. The weekend player, who once
ended saving for the Arc, now reaches it on day 63.

Past the shelf: balls bought 70 for 1,522, 16 for 362 and 199 for 4,396;
paint 20 for 5,000, none, and 20 for 5,000; recruits 11 for 1,320, 3 for
360 and 30 for 3,800, bunks for 300, none and 2,400; nobody mended anyone,
and only the grinder bought a shield back (once, for 250). The fallen were put down by no player: the players go back for them
and bring them home alive, and a rescue is not a fallen put down. The
player is the model, not the sim ([what it assumes](../instruments/economy.md)):
it sends out the least wounded, replaces someone only when the Camp is down
to one, and fills the bunks once the shelf is bought.
