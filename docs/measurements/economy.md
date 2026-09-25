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

Last run 2026-09-25, after survivors became people: wounds and rest, the
road, recruits at 120 · 320 · 520 by kind, bunks at 300 · 700 · 1,400, a
wound mended for 60 (a machine's 80), the survivors' outfits gone. Three
modelled players (nightly · three a week · twice a day) over nine weeks.

| Claim | Rule | Last verdict |
|---|---|---|
| The shelf's pace | the bands summed over the shelf under the top band, within 0.7–1.6× | PASS for all three (day 12, 49 and 8) |
| Scrap keeps a job | under fifteen nights' pay idle at the end | PASS for the nightly player (4.9) and the grinder (13.6); FAIL for the weekend player (18.4), whose idle scrap is saved toward the last row, since the people's sinks open only once the shelf is bought |
| A ball is played where it is worth one | a stocked ball on a fifth to two thirds of the boards | PASS |
| The split | no source over 60 % or under 15 % of the first four weeks (target about 40 / 30 / 30) | PASS |

Before people, the same instrument failed the job for the weekend player
(18.1) and the grinder (37.8), who had bought 24 of the 26 looks there were
and had nothing left to spend on. The grinder now spends 4,440 on 37 recruits, 2,400 on bunks and
120 on mending. The model loses most nights (51 of 66 for the nightly
player), so it buries many survivors: 19, 6 and 33 remembered. The recruit
prices were measured at 150 · 350 · 550 and 200 · 420 · 650 too, and each
cost the weekend player the shelf's window.

The model also set two numbers: at a replacement of 0.4 the nightly player
bought shields back eighteen times in nine weeks for 6,000 scrap, so it is
0.25; at the stall's first markup nothing was ever bought, so it sells at
the stash's price. The player is the model, not the sim: it sends out the
least wounded, replaces someone only when the Camp is down to one, and
fills the bunks once the shelf is bought.
