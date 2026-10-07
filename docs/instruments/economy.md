---
kind: instrument
title: economy — how many days a row costs, and whether scrap keeps a job
status: current
updated: 2026-10-07
verified: 64e000e056
command: npm run economy
source:
  - scripts/economy.ts
---

# economy — the price's instrument

**What it measures.** `levels` answers "is this board fair"; this answers
"is this price fair". Three kinds of player (nightly, three a week, twice a
day) walk nine weeks with every night played FOR REAL — the reference on
the real sim, made off `nightOpts` and folded by `recordNight` as the app
does, the people and their wounds, the bag, the fallen, the dailies, every
contract taken the day it is done. Each sends out whoever is least
wounded, buys the cheapest row the day they can, takes in the cheapest
recruit when the Camp is down to one, keeps balls stocked, fills the kit of
whoever goes out (the ball the stash holds most of to open with, the bag
after it), serves a ball of the bag on every board while it holds one,
buys at a trader's stall, walks on from some dawns, goes back for a fallen,
and once the shelf is theirs buys paint, mends whoever goes out, fills the
bunks with recruits and builds more. It prints the day each row was bought,
the split of scrap by source, balls, the stall, looks and people, what sits
idle, and PASS/FAIL per player. About a minute.

**How to run it.** `npm run economy` (63 days); `--days 21` the quick look;
`--dawn 0.8` scales how often the players reach dawn; `--seed N` moves their
luck by about two days.

**What it claims.**
- THE SHELF'S PACE: the bands summed over the shelf under the top band land
  within 0.7–1.6× those nights, since scrap has more jobs than rows.
- SCRAP KEEPS A JOB (28 days or more): under fifteen nights' pay idle
  while the catalog lasts — read at the end, or on the day the wardrobe's
  last look was bought if that came first, since a catalog is only ever so
  long and what piles up after it is the game outlasted.
- A stocked ball on a fifth to two thirds of the boards past the first week.
- THE SPLIT: no source over 60 % or under 15 % of the first four weeks.

`test/economy.test.ts` holds the shape it measures.

**What it cannot feel.** THE PLAYER IS THE MODEL, NOT THE SIM: what a board
yields is measured; how often a player reaches dawn, takes the hard road,
skips a draft or walks on is ASSUMED, a row per player in `PLAYERS`. So is
what they do with a board: the ball served is `pickBall`'s one rule (the
ball *Good here*, else the one the bag holds most of, the Standard once it
is empty), and the stall sells them every ware `Run.canBuy` allows,
cheapest first, out of the night's own scrap. The reference never misses,
so what a ball is lost to is ASSUMED too: `LOST`, the rallies the reference
that can miss loses a board, each spending the ball in play, the next taken
in the sim's own order (`nextInBag`). Whether a price feels fair. Move a
price, a pay or a contract and run this before believing it.

**Its numbers**: [economy](../measurements/economy.md).
