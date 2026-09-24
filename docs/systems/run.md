---
kind: system
title: The run
status: current
updated: 2026-09-24
source:
  - src/meta/run.ts
  - src/sim/replay.ts
  - src/config/perks.ts
  - src/config/marks.ts
  - src/main.ts
  - test/run.test.ts
  - test/perks.test.ts
---

# The run

`Run` is one walk through one night and the LEDGER that walk carries —
lives, shield pips, score, scrap and where it came from, the perks held,
the drop carried, the pack, where the player stands and which roads lead
out. The ledger has ONE owner at a time: the run between boards, the sim
while one is played. `board()` and `ledger()` hand a board over,
`finish(sim)` takes it back, and in between neither reaches into the
other — the sim has no idea a night exists. Headless and deterministic
from (seed, choices); `main.ts` owns the policy around it.

## The shape

**Making one** (`RunOpts`, `newNight` in `main.ts`): a place and a tier
(the campaign does the rest), the survivor and their kit's shield, `again`
(the campaign beaten before), the `pack` reserved from the stash, the
`fallen` waiting in that place, a `walk` leg, `dread`, the pack's `slots`
and the `marks` held; a siege takes `siegeOpts` instead
([lodge-and-siege](lodge-and-siege.md)). The dev switches lay over either
(`seed`, `at`, `pin`, `paddle`, `ball`/`pinBall`, `survivor`).

**The board it stands on** (`board()`): the pinned board or `boardFor(seed,
node)`, plus the FALLEN appended last on their layer (`WaveDef.fallen`,
[stash-and-fallen](stash-and-fallen.md)). **What it opens with**
(`ledger(relief)`): lives, score, shield, the ball (the Standard on a board
the Relief holds, or when the pack has none of the pick), the shield, the
survivor, the carried drop and `mods`.

**The bag** (`mods(ball)`, `RunMods`): the marks first — the ball's and the
shield's own ladders, as far as `marks[row]` says — then every perk held,
a perk for one ball only on a board played on that ball (`PerkDef.ball`).
One combine rule per FIELD, never per perk: widths, rates and shoves
multiply (`paddle`, `drops`, `knock`, `burn`, `chill`, `pull`, `charge`,
`vs`, `contact`, `paddleGain`), pips and windows take the best (`shield`,
`pierce`), charges and hops add (`blast`, `arc`, `charges`). `noMods()` is
the row as written. A perk whose effect is not a number is paid ONCE on
taking it (`PerkDef.once`: lives, scrap, one more of every packed ball).

**The draft** (`draft()`): three cards, never one held, weighted by tier
without replacement (6 : 3 : 1, `night.tierWeight`), seeded per (run, node)
so leaving the screen is not a reroll. A ball's own perk is dealt only
while the pack holds that ball (or it is being played), Pack rat only while
there is a pack. `keep(id)` takes one; `bank()` skips it for 30.

**What a node pays** (`finish`, `NODE_ROWS.pays`): a SHELTER's pips land
at once (`night.pay.shield` 2, capped at the shield's own pips) — or, for
a bare bearer, it becomes a FIND; a `perk`, a `find` or a `trade` is `owed`
until a screen answers for it, and walking on (`go`) banks what is owed.
`find(owned)` hands one unowned `find` row (the Cordon first for a bare
bearer), stable per (run, node); `cache(mine)` a cache of balls when there
is none; `wares(mine)`, `canBuy`, `buy` are the trader's stall, paid out of
the night's own scrap (`traded`, `bought`).

**Taking a board back** (`fold`, private): a board the RELIEF held is
STRUCK — no points, no record, not a board survived — and lives and pips
come back as the sim left them; otherwise the row records (`byBall`,
`byPaddle`) and `totals` take the board's tally, the ball is spent off the
pack (`spendBoard`, off `sim.ballKind`), the fallen are met, the drop is
cleared, the node and its stars join `path`. Then `finish`: a lost board
settles `overrun`; a cleared one counts a board survived, pays it as it
clears (`boardPay`), marks the level held by hand (`held`, a bitmask of
node ids), pays the hard road's 30 scrap, settles what the node owes, and
settles `dawn` when no road leads out.

**Pay** (`payRate`, `basePay`, `takings`): the night's own pay is `board`
(12) per board and `dawn` (50) on top, times the tier's `pay`, times
`1 + 0.25 · dread`, and on a walk's leg `1 + 0.5 · leg` — else at
`repeat` (0.5) on a campaign beaten before; a siege pays `wave` (4) a wave
reached. `income` is the ledger in by source (`boards · dawn · hardRoad ·
skips · duplicates · perks · waves`) and `traded` the one way out. What a
night BANKS: all of it and the walk's at dawn; `stash.fallen.keep` (half,
rounded up) of its own when it ends early, the rest left on the fallen;
a siege whole. `takings(true)` previews a give-up for its sheet.

**Ending by hand** (`leave(sim)`): a siege folds its open board first
(one board is the whole run); a route spends the ball the board was in
play on and meets a fallen already put down; then `left`. `early` is
overrun or left, on a route — both leave a fallen.

**A night left for now** (`save`, `restore`, `SavedRun`, `RUN_SAVE_VERSION`
4): the save is every decision — node, path and stars, lives, shield,
score, scrap and income, `again`, perks, the carry, the three rows, the
totals, what is owed, `held`, the pack (`reserved`, `carried`, `spent`),
the fallen and what was recovered, the walk's leg, `traded` and `bought`,
`slots`, `settled` — and, with a board open, that board's `BoardLog`: the
tick it opened at, the ledger it opened with, the sparse input frames
since and `hashSim` of where it stands. `rebuild` (`sim/replay.ts`)
plays the log into a fresh sim and hands it back only if the hash agrees,
else the board restarts as it opened; a log longer than an hour
(`MAX_BOARD_TICKS`) is refused. `restore(unknown)` refuses the night WHOLE
where a field it cannot do without is wrong — the version, a place or tier
this build lacks, a siege, a path that is not a walk from Start to where
the run stands, a count that is not one, an owed pay on an open board, a
pack or fallen with a non-number in it — and forgives what a build can
change under a save: a perk or row it lacks is dropped or falls back, a
field added since reads as zero, a log that will not read costs the log.
`held` is masked to the night's nodes. The marks are never saved: the app
copies `profile.marks` onto `run.marks` wherever the profile changes.

**The app's policy** (`main.ts`): `persist` writes the run wherever the
ledger changes hands and whenever the player might not come back, once
per state, and erases a finished or unbegun night; `restoreNight` reads
it at boot and leaves an ended board to Continue; `suspend` is *Leave for
now* (a siege's is giving up); `resume` lands on the pause sheet or the
stretch between boards; `giveUp` calls `leave(sim)` then banks; `bankNight`
folds the night into the profile once (`recordNight`), keeps what it
opened, and sends a Lodge run to [the standings](standings.md); `onWalkOn`
takes `walkOn`'s leg into the next place through the loadout;
`takeSurvivor` → `Run.takeKit` swaps a survivor's kit in before a night
begins. Every one of these is gated by `P.kept()`
([params-and-dev](params-and-dev.md)): a shaped run banks nothing.

## The rules it keeps

- The ledger crosses boards and the board's own tally does not; a shelter
  gives pips back and nothing else does; a skipped draft banks scrap and a
  taken one is held; walking on without answering is a skip; an overrun
  banks what was survived; a road must be a road out of here; a pinned
  board leaves the route untouched; the same seed plays the same night
  (`test/run.test.ts`).
- Saved between boards or mid-board and restored, it is the same night; a
  row swapped is the next board's only; a finished night is never kept;
  another version, a wrong essential field, a node off the road, a row off
  the prototype chain refuse the night; a stranger's fields are kept
  (`test/run.test.ts`); the rebuild is hash-for-hash (`test/replay.test.ts`).
- A bare sim and a perked one differ only in the bag's numbers
  (`test/perks.test.ts`); what a night pays and banks is `test/economy.test.ts`
  and `test/stash.test.ts`.
- Real-time claims — a board under a screen does not tick, a reload brings
  the board back tick for tick — are `scripts/smoke.mjs`'s
  ([instrument](../instruments/smoke.md)).

## See also

- Decisions: [the ledger has one owner](../decisions/2026-09-15-the-ledger-has-one-owner.md) ·
  [a night can be left for now](../decisions/2026-09-17-a-night-can-be-left-for-now.md) ·
  [the hard road](../decisions/2026-09-18-the-hard-road.md)
- Log: [the run as boards](../log/2026-09-15-the-run-as-boards.md) ·
  [leave for now](../log/2026-09-17-leave-for-now.md) ·
  [the roguelike](../log/2026-09-24-the-roguelike.md)
- Screens: [draft](../screens/draft.md) · [find](../screens/find.md) ·
  [trader](../screens/trader.md) · [cleared](../screens/cleared.md) ·
  [dawn](../screens/dawn.md) · [overrun](../screens/overrun.md) ·
  [walk](../screens/walk.md) · [pause](../screens/pause.md)
