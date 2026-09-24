---
kind: system
title: The economy, the contracts and the dailies
status: current
updated: 2026-09-24
source:
  - src/config/economy.ts
  - src/config/night.ts
  - src/config/perks.ts
  - src/config/stash.ts
  - src/meta/profile.ts
  - src/meta/dailies.ts
  - src/meta/daily.ts
  - src/meta/run.ts
  - src/app/store.ts
  - test/economy.test.ts
  - test/dailies.test.ts
---

# The economy, the contracts and the dailies

Scrap has two jobs: PACE (how many nights a row costs) and UPKEEP (balls,
looks, a lost shield's replacement, a mark). It buys progression in the
story and never anything on a ranked board — the Lodge is played on the
day's kit. A priced row sits on one of three bands stated in nights; what
a night pays is `CONFIG.night.pay` at the difficulty's rate; the standing
contracts and the day's three are the other two sources. The game is free
with one purchase, and the purchase is a seam the store lands behind.

## The shape

**The bands** (`CONFIG.economy.bands`): 500 · 1,000 · 2,000, about two,
four and eight nights. Every priced row picks a band, not a number: the
Ember 500, the Bowling 1,000, the Arc 2,000; the Ram 500, the Frame 1,000;
the rucksack 1,000. Everything else priced is upkeep: a ball 40–55
(`stash.price`), a mark 250 then 600 (`CONFIG.marks`), an outfit 400 and a
paint 250 (`CONFIG.wardrobe`), a lost shield's replacement a quarter of its
price or of the lowest band (`stash.replace`).

**What a night pays** (`NIGHT.pay`, applied by [the run](run.md)): every
board survived pays `board` (12) as it clears; dawn pays `dawn` (50) on
top; a siege pays `wave` (4) a wave; the choices pay in full as they
happen — a skipped draft `skip` (30), a find with nothing to find
`duplicate` (30, only when there is no ball to cache), the hard road
cleared `hardRoad.scrap` (30), a perk paid once (`PerkDef.once.scrap`); a
shelter pays `shield` (2 pips), not currency. The night's OWN pay (board
and dawn) is times the tier's `pay` (1 · 1.5 · 2), times `1 + 0.25 ·
Dread`, times `1 + 0.5 · leg` on a walk — else `repeat` (0.5) on a
campaign beaten before, which is what stops the easiest place being a
farm. A night that ends early banks half (`stash.fallen.keep`) and leaves
the rest on the fallen. `Run.income` is the ledger in by source and the
endings say it in a line; the split it targets over a nightly player's
first month is about 40 / 30 / 30 nights / contracts / dailies.

**The contracts** (`CONFIG.contracts`, seventy-odd rows): each names a
counter the profile ALREADY keeps (`ContractStat`) and a number, so a row
never introduces a thing to measure; progress is DERIVED off the counters
(`statOf`, `contractsAfter` at every read and fold), never incremented,
so a row added in a build is as far along as the save says at boot. A stat
may be QUALIFIED (`ContractOf`: a kind, a drop, a place and tier, a ball,
a shield, a survivor — each a record the profile keeps per row). Rows sit
in GROUPS the tab reads as sections (`night`, `horde`, one `place` per
place, `kit`, `collection`) and in CHAINS (`after`: shown only once the
one it names is PAID — Cullers → Reapers → Legion). `contractShown` also
waits for the place (and tier), the row, and `full`; `contractsReady` is
what the tab bar's dot counts; `claim` pays once (`claimed`) and a ball
row's contract pays `balls` into the stash too. The loop's rows read
`spent`, `recovered` and `walked`; Stocktake reads a flag the app ticks
the first time the Collection opens.

**The dailies** (`CONFIG.dailies`, `DAILY`, `meta/dailies.ts`): three a day
drawn by the local date (`dailyDraw(dayIndex)` off `daySeed`, the same
three for everyone), from a pool with no place- or row-scoped asks.
Progress is the counter NOW less where it stood at the draw
(`Profile.daily.base`) — still a read, never an increment — and a daily
with no base counts from now. `rolloverDaily` is pure and runs at boot and
before every tab draw: on a new day it banks yesterday's done-and-untaken
pay, credits the STREAK if the day was kept (one of the three done) and
draws today's. `claimDaily` pays once, and the first taken each day adds
`streakBonus` (5 a day of the streak from its second day, up to a week).
`dailiesReady` answers nothing without `full`.

**The free game and the full one** (`ECONOMY.free`, `Profile.full`,
`app/store.ts`): the free places are `['illuminati']` and the first of
them is `homePlace()`, where every new player lands. `Store` is `status`
· `price` · `purchase` · `restore`; `webStore` is the one backend — FULL on
the web (`WEB_FULL`), free under the dev `?free` — and `grant` in `main.ts`
is `full`'s only writer, at boot, off the store. Four gates and nothing
else: `placeOpen` (entitled, then the chain), `tierOpen`, `contractShown`,
`dailiesReady`; `placeAllowed` is the place a night may be made on. Scrap
counts on the free side and comes with the player. Not built: the
purchase itself, contracts for the free place, money for scrap or balls.

## The rules it keeps

- Every priced row sits on a band and the bands climb; the standing
  contracts pay about the shelf, not several of it (`test/economy.test.ts`).
- A dawn pays every board and the dawn on top at the tier's rate; an
  overrun pays the boards and no dawn; the ledger adds up to the scrap; a
  beaten campaign thins the night's own pay and nothing else; the give-up
  preview says what leaving would bank; the ledger and the repeat flag
  survive a save (`test/economy.test.ts`).
- Progress is derived; a finished contract pays once; every row names a
  counter the profile keeps; a qualified stat reads the record it names;
  a chain shows its next step only once the one before is paid; a place's
  rows wait for the place, a row's for the row; a `held` contract asks
  for exactly the place's levels (`test/profile.test.ts`).
- The draw is three distinct ids the same for a day; a daily counts from
  the draw; taking pays once with the streak bonus on the first; midnight
  banks, credits and redraws; a streak breaks on a day with nothing done
  (`test/dailies.test.ts`).
- What the bands mean in days, whether scrap keeps a job, and the split
  are `npm run economy`'s ([measurement](../measurements/economy.md)).

## See also

- Decisions: [scrap buys progression, never on a ranked board](../decisions/2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md) ·
  [a price is a band](../decisions/2026-09-21-a-price-is-a-band.md) ·
  [a beaten campaign pays at a rate](../decisions/2026-09-21-a-beaten-campaign-pays-at-a-rate.md) ·
  [the contracts are a hub](../decisions/2026-09-21-the-contracts-are-a-hub.md) ·
  [dailies are contracts](../decisions/2026-09-21-dailies-are-contracts.md) ·
  [the game is free with one purchase](../decisions/2026-09-22-the-game-is-free-with-one-purchase.md) ·
  rejected: [scrap for places or difficulties](../decisions/2026-09-18-scrap-for-places-or-difficulties.md) ·
  [a second currency](../decisions/2026-09-21-a-second-currency.md) ·
  [selling a row back](../decisions/2026-09-21-selling-a-row-back.md)
- Measurements: [economy](../measurements/economy.md)
- Instruments: [economy](../instruments/economy.md)
- Log: [economy and the contracts hub](../log/2026-09-21-economy-and-contracts-hub.md) ·
  [the Lodge, the siege and the seam](../log/2026-09-22-the-lodge-siege-and-free-full-seam.md)
- Screens: [contracts](../screens/contracts.md) · [full-game](../screens/full-game.md) · [collection](../screens/collection.md)
