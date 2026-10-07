---
kind: system
title: The economy, the contracts and the dailies
status: current
updated: 2026-10-07
verified: 9023490acf
source:
  - src/config/economy.ts
  - src/config/stash.ts
  - src/config/perks.ts#CONTRACTS
  - src/config/perks.ts#DAILIES
  - src/config/perks.ts#DAILY
  - src/meta/profile.ts#statOf
  - src/meta/profile.ts#contractShown
  - src/meta/profile.ts#claim
  - src/meta/dailies.ts
  - src/meta/run.ts#Run.takings
  - src/meta/run.ts#Run.boardPay
---

# The economy, the contracts and the dailies

Scrap has two jobs: PACE (how many nights a row costs) and UPKEEP (balls,
a shield's paint, a lost shield's replacement, a mark, and the people:
recruits, bunks, mending, a machine's core rebuilt —
[the survivors](survivors.md)). It buys progression in the
story and never anything on a ranked board — the Lodge is played on the
day's kit. The game is all free, and the one purchase is a seam that
sleeps ([decision](../decisions/2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md)).

## The shape

- **The bands** (`CONFIG.economy.bands`): 500 · 1,000 · 2,000, about two,
  four and eight nights. Every priced row picks a band, not a number.
  Everything else priced is upkeep: balls (`stash.price`, 20–28 a ball:
  about two boards' pay on Easy and one on Hard, where a board pays
  `pay.board` × the tier's `pay` — cheap, since a ball lost is gone and one
  is lost most boards; [the stash](stash-and-fallen.md)), marks, paint, a replacement shield (`stash.replace`), and the people's
  prices, which are `CONFIG.people`'s.
- **What a night pays** (`NIGHT.pay`, applied by [the run](run.md)): every
  board survived as it clears, the dawn on top, a siege by the wave, and
  the choices in full as they happen (a skipped draft, a duplicate find,
  the hard road). The night's OWN pay is times the tier's `pay`, Dread's
  and a walk's leg — else `repeat` on a campaign beaten before, which stops
  the easiest place being a farm. A night that ends early banks half and
  leaves the rest with whoever is left on the road. `Run.income` is the ledger by source and
  the endings say it in a line.
- **The contracts** (`CONFIG.contracts`): each names a counter the profile
  ALREADY keeps (`ContractStat`) and a number; progress is DERIVED
  (`statOf`, `contractsAfter`), never incremented, so a row added in a
  build is as far along as the save says at boot. A stat may be QUALIFIED
  (`ContractOf`: a kind, a place and tier, a row, a role — never a
  person, who can be lost). `spent` counts the bag's balls lost (*Lose …
  balls from your bag*), and `recovered` a TURNED fallen put down, never
  one brought home alive. Rows sit in GROUPS and
  in CHAINS (`after`: shown only once the one it names is PAID);
  `contractShown` also waits for the place, the row, someone in the role
  at the Camp, and `full`;
  `contractsReady` is the tab bar's dot; `claim` pays once.
- **The dailies** (`CONFIG.dailies`, `meta/dailies.ts`): three a day drawn
  by the local date, the same for everyone, from a pool with no place- or
  row-scoped asks — a daily for a place you have not opened is a wall.
  Progress is the counter now less where it stood at the draw.
  `rolloverDaily` is pure and runs at boot and before every tab draw:
  yesterday's untaken pay banked, the streak credited, today's drawn.
- **The free game and the full one** (`ECONOMY.free`, `Profile.full`,
  `app/store.ts`): the free place is the Lodge, where a new player lands.
  `Store` is status · price · purchase · restore, `webStore` the one
  backend — full on the web, free under the dev `?free` — and `grant` in
  `main.ts` is `full`'s only writer. Four gates and nothing else:
  `placeOpen`, `tierOpen`, `contractShown`, `dailiesReady`. The purchase
  itself was never built, and money for scrap or balls was declined for
  good: the seam sleeps for a store build and nothing else.

## The rules it keeps

- Every priced row sits on a band; the standing contracts pay about the
  shelf (`test/economy.test.ts`).
- A dawn pays every board and the dawn on top at the tier's rate; the
  ledger adds up to the scrap; a beaten campaign thins the night's own pay
  and nothing else; the give-up preview says what leaving would bank
  (`test/economy.test.ts`).
- Progress is derived; a contract pays once; a chain shows its next step
  once the one before is paid (`test/profile.test.ts`).
- Midnight banks, credits and redraws; a streak breaks on a day with
  nothing done (`test/dailies.test.ts`).
- What the bands mean in days, whether scrap keeps a job and the split are
  `npm run economy`'s ([economy](../measurements/economy.md)).

## See also

- Decisions: [scrap buys progression, never on a ranked board](../decisions/2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md) ·
  [a price is a band, a beaten campaign pays at a rate](../decisions/2026-09-21-a-price-is-a-band.md) ·
  [the contracts are a hub, dailies are contracts](../decisions/2026-09-15-a-contract-is-derived.md) ·
  [the game is free with one purchase](../decisions/2026-09-22-the-game-is-free-with-one-purchase.md) ·
  [on Wavedash the game is all free, and the Creator Fund pays](../decisions/2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md) ·
  rejected: [scrap for places or difficulties](../decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md) ·
  [a second currency](../decisions/2026-09-21-a-second-currency.md) ·
  [selling a row back](../decisions/2026-09-21-a-price-is-a-band.md)
- Measurements and instrument: [economy](../measurements/economy.md) ·
  [economy](../instruments/economy.md)
- Log: [economy and the contracts hub](../log/2026-09-21-economy-and-contracts-hub.md) ·
  [the Lodge and the seam](../log/2026-09-22-the-lodge-siege-and-free-full-seam.md)
- Screens: [contracts](../screens/contracts.md) · [full game](../screens/full-game.md) · [the Camp](../screens/camp.md)
