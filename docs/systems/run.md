---
kind: system
title: The run
status: current
updated: 2026-09-26
verified: 1cc6900c80
source:
  - src/meta/run.ts
  - src/sim/replay.ts
---

# The run

`Run` is one walk through one night and the LEDGER that walk carries —
lives, shield pips, score, scrap and where it came from, the perks held,
the drop carried, the pack, where the player stands and which roads lead
out. The ledger has ONE owner at a time: the run between boards, the sim
while one is played. `board()` and `ledger()` hand a board over,
`finish(sim)` takes it back, and in between neither reaches into the other.
Headless and deterministic from (seed, choices); `main.ts` owns the policy
around it.

## The shape

- **Making one** (`RunOpts`; a route's off `nightOpts` in the profile): a
  place and a tier, the BEARER (`Bearer`: a person's id, their role and
  traits — never a name), the lives they open with (their wounds taken off),
  the seed a shelter's stranger is drawn from, their kit, `again` (the
  campaign beaten before), the balls reserved from the stash (the bag's and
  the one the night opens with, `ball`), the fallen in that place (holding
  out or turned), a walk's leg, `dread`, the `slots` for those balls and
  the `marks`; a siege takes `siegeOpts`
  ([lodge and siege](lodge-and-siege.md)). The dev switches lay over either.
- **The board** (`board()`): the pinned board or `boardFor(seed, node)`,
  plus the turned fallen appended last ([stash and fallen](stash-and-fallen.md)).
  **What it opens with** (`ledger(relief)`): the ball in play (the Standard
  on a board the Relief holds, or when the bag has none of it), and the BAG
  — what is still carried, each kind under its own mods (`mods(kind)`) —
  unless nothing is spent there: a board the Relief holds, a siege, a dev
  switch's ball ([stash](stash-and-fallen.md)).
- **The numbers** (`mods(ball)`, `RunMods`): the role's price first, siege
  and all, then the bearer's traits — a trait of the hour by this node's
  (`afterMidnight`), none on a siege — then
  the marks, the ball's and the shield's own ladders, then every perk held,
  a perk for one ball only on that ball's boards. One combine rule per FIELD, never per perk:
  widths, rates and shoves multiply, pips and windows take the best,
  charges and hops add. `noMods()` is the row as written. A perk whose
  effect is not a number is paid ONCE on taking it (`PerkDef.once`).
- **The draft** (`draft()`): three cards weighted by tier without
  replacement (`night.tierWeight`), seeded per (run, node) so leaving the
  screen is not a reroll. `keep(id)` takes one; `bank()` skips it for scrap.
- **What a node pays** (`finish`; `paysFor(node, bare)` in `night.ts` is
  the one rule, which `ahead` reads too): a shelter pays whoever held the
  board — its pips at once, or for a bare bearer a find — and so does a
  trader's stall; a draft or any other find is the thumb's to earn. A perk,
  a find or a trade is `owed` until a screen answers for it, and walking
  on banks what is owed. `find`, `cache` and `wares`/`buy` are
  [the stash's](stash-and-fallen.md); each draws off the node it is paid on,
  so `ahead(node)` — the Scout's look down a road — makes the same draws
  before the road is walked ([survivors](survivors.md)).
- **Taking a board back** (`fold`): whoever held it, the bag is taken back
  off the sim with what it lost (`takeBag`), the turned fallen are met,
  lives lost count as `wounds`, and the node joins `path`. A board the
  RELIEF held is STRUCK — no points, no record, no `totals`, not a board
  survived. Otherwise the shield's record takes the whole board, its points
  the score at the end less at the opening; a ball's takes what fell to it
  (the sim's `stats.byBall`: kills, hits, breaches, balls lost and points,
  a fire's kill the ball that lit it), and the board, and its clear, count
  for every ball SERVED on it, or the one it opened on if none was.
  A board cleared by hand pays as it clears, marks the level held, brings
  home whoever was holding out on it (`bringHome`, `rescued`) and, at a
  shelter, may meet a STRANGER (`strangerAt`, once a night); `dawn` settles
  when no road leads out. The rescue and a turned fallen put down share
  `takeBack`: what they carried is `recovered`, and a bearer with no shield
  takes up theirs at once.
- **Pay** (`payRate`, `takings`) is [the economy's](economy-and-contracts.md);
  `income` is the ledger by source and `traded` the one way out.
- **Ending by hand** (`leave(sim)`): a siege folds its open board first
  (one board is the whole run); a route takes back what its board lost and meets a
  fallen already put down. `early` is overrun or left, on a route — both
  leave the bearer on the road.

## A night left for now

`save`/`restore`, `SavedRun`, `RUN_SAVE_VERSION`. The save is every
decision the night made and nothing it can re-derive, and with a board open
that board's `BoardLog` — its opening ledger, the input frames since, and
`hashSim`. `rebuild` hands the board back only if the hash agrees, else it
restarts as it opened. `restore(unknown)` refuses the night WHOLE where an
essential field is wrong (the version, a place or tier this build lacks, a
siege, a path that is not a walk from Start, a non-count) and forgives what
a build can change under a save (a row it lacks falls back, a field added
since reads as zero, a log that will not read costs the log). The marks are
never saved: the profile's are copied onto a restored night, and again
wherever the profile changes.

## The app's policy (`main.ts`)

`persist` writes the run wherever the ledger changes hands and whenever the
player might not come back, once per state; `restoreNight` leaves an ended
board to Continue; `suspend` is *Leave for now*; `giveUp` calls `leave(sim)`
then banks; `bankNight` folds the night into the profile once, reads what it
did to the people (`newsOf`) for the ending, and sends a Lodge run to
[the standings](standings.md); `onWalkOn` takes the next leg through the
loadout; `takeSurvivor` swaps someone in — their role, traits, wounds and
kit — while the kit is the night's to change (`kitOpen`: not a siege, not
begun, the first leg, and no `?ball`, `?paddle` or `?role` pinning it).
`syncRun` runs wherever a screen changes the profile (a buy, a page, a
find): it copies the marks (never on a siege) and, while `kitOpen`, takes
up whoever is going out again as they are now. *Into the night* always
reopens the unticked board (`openSim(false)`), so whatever changed before
it reaches board 1.
All of it is gated by `P.kept()` ([params and dev](params-and-dev.md)): a
shaped run banks nothing.

## The rules it keeps

- The ledger crosses boards and the board's tally does not; a shelter
  gives pips back and nothing else does; walking on without answering is a
  skip; the same seed plays the same night (`test/run.test.ts`).
- Saved and restored, between boards or mid-board, it is the same night; a
  row swapped is the next board's; a finished night is never kept; a wrong
  essential field refuses the night (`test/run.test.ts`,
  `test/replay.test.ts`).
- A bare sim and a perked one differ only in the mods
  (`test/perks.test.ts`); pay and banking are `test/economy.test.ts` and
  `test/stash.test.ts`.
- A board under a screen does not tick, and a reload brings a board back
  tick for tick — [smoke](../instruments/smoke.md).

## See also

- Decisions: [the ledger has one owner, a night can be left for now](../decisions/2026-09-17-a-night-can-be-left-for-now.md) ·
  [the hard road](../decisions/2026-09-18-a-special-round-is-a-row.md)
- Log: [the run as boards](../log/2026-09-15-the-run-as-boards.md) ·
  [a night that can be left](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md) ·
  [the roguelike](../log/2026-09-24-the-roguelike.md)
- Screens: [draft](../screens/draft.md) · [find](../screens/find.md) ·
  [trader](../screens/trader.md) · [cleared](../screens/cleared.md) ·
  [dawn](../screens/dawn.md) · [overrun](../screens/overrun.md) ·
  [walk](../screens/walk.md) · [pause](../screens/pause.md)
