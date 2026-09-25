---
kind: system
title: The stash, the pack and the fallen
status: current
updated: 2026-09-25
verified: 82268580fd
source:
  - src/config/stash.ts
  - src/meta/profile.ts#grantStarters
  - src/meta/profile.ts#packFor
  - src/meta/profile.ts#buyBalls
  - src/meta/profile.ts#fallenIn
  - src/meta/profile.ts#recordNight
  - src/meta/profile.ts#roadAndRoster
  - src/meta/run.ts#Run.spendBoard
  - src/meta/run.ts#Run.meetFallen
  - src/meta/run.ts#Run.bringHome
  - src/meta/run.ts#Run.fallenOn
  - src/meta/run.ts#Run.board
  - src/sim/sim.ts#Sim.fallenDown
---

# The stash, the pack and the fallen

The game is a roguelike from the night outward: a ball is a thing SPENT, a
night carries a few in a PACK the bearer wears, a night that ends early
leaves the survivor who went out and everything they carried on the road
as THE FALLEN, and a dawn can WALK ON into the next place carrying it all.
The stash is touched by a night at exactly one moment — when the night is
banked — so a night that never comes back costs nothing. Shields and the
Standard are permanent; the Standard is free and never runs out; a survivor
is not ([the survivors](survivors.md)).

## The shape

- **The stash** (`Profile.stock`, `CONFIG.stash`): every ball row but the
  Standard is a count. A row becoming yours hands over its starters once
  (`grantStarters`, into the pack where there is room); `buyBalls` sells
  more a lot at a time, only of a row that is yours, never on credit.
- **The pack** (`STASH.packs`): an object the bearer wears, three tiers
  earned like any row (the satchel every player's, the backpack for boards
  survived, the rucksack for scrap). What a survivor packs is their kit's
  `pack`; `packFor` gives a night what was asked for as far as the stash
  and the slots allow. The run keeps its `slots`, `reserved` and `carried`;
  `repack`/`takeKit` may change them only before the first board. The rig
  draws the worn tier ([render bearer](render-bearer.md)).
- **A board is played on one ball**: the Standard, or a packed ball picked
  on the preview ([board preview](../screens/board-preview.md)), SPENT by
  being played, won or lost; the board after goes back to the Standard. The
  spend is derived at the FOLD off `sim.ballKind` (`spendBoard`), because a
  board is opened more than once in the app's life. A board the Relief
  holds spends nothing; a dev switch's ball is never spent.
- **Settled at bank** (`recordNight`): at dawn the stock takes back what
  was carried; ending early it loses what was reserved and the fallen takes
  what was carried ([decision](../decisions/2026-09-24-a-ball-is-a-thing-spent.md)).

## The fallen

A night that ends early — overrun, or given up, which is the same thing —
banks `fallen.keep` of its own scrap and leaves the rest, every ball still
carried, the SHIELD and the survivor who went out where they fell
(`Profile.fallen`: the place, the layer on either road, the hour, the
person, and the nights they have left). They go in two phases:

- **Missing.** For `people.missing` nights (a night more for the hard to
  kill) they HOLD OUT: not a body on the board, and still in their bunk. A
  night there that clears their layer's board BY HAND brings them home
  (`bringHome`): wounded to the cap, with everything they carried, whatever
  happens to the rest of the night. Each night that does not, they hold out
  a night less.
- **Turned.** When the nights run out they are the fallen WALKER: one more
  body appended last on their layer's board, tougher, in their own look and
  the pack's glow ([horde](horde.md)). Put down — or over the edge — and it
  is RECOVERED (`meetFallen`): the balls land in the stash, the shield comes
  back, and they are LAID TO REST. Through the line, they are lost with what
  they carried.

A machine never turns: when its nights run out it is SCRAPPED with what it
carried, and its core can be rebuilt ([the survivors](survivors.md)). One on
the road at a time: fall again first and the one before is lost for good.
Everyone lost, scrapped or laid to rest is on the MEMORIAL
(`Profile.memorial`). The Relief never holds their board; a siege never
leaves one. One saved before survivors were people is turned, with nobody
inside.

## Lost shields and bare hands

A survivor who falls loses the shield to the road: `heldPaddles` is
unlocked minus `Profile.lost`, and `paddleFor` falls back to `hands`
([shields](shields.md)). A lost row's page sells a replacement at
`replace` of its band (`replacePrice`). The Cordon is a FIND: for a bare
bearer a shelter's pay becomes a find and `Run.find` hands the Cordon over
first; the app writes it into the kit and out of `lost`.

## The walk, the trader, the cache

- **The walk** (`walkTo`, `walkOn`, `WalkLeg`): a dawn may walk on to the
  next open place in the chain at the same tier, carrying the lives, pips,
  perks, score, what is left of the pack and every scrap the walk has
  earned — taken back OUT of the balance the dawn just banked it into, so
  going home is the only way it is safe. Each leg pays more and never at the
  repeat rate; a night's records keep only its own score (`scoreFrom`).
- **The trader** (`Run.wares`, `STASH.trade`): a stall at the end of a
  lighter board — pips, a drop, one ball of a row that is yours — bought out
  of the night's own scrap, each ware once.
- **A cache** (`Run.cache`): a find with nothing left to find hands balls
  of a row that is yours into the pack, at risk with it.

## The marks and the wardrobe

- **The marks** (`CONFIG.marks`, `Profile.marks`, `buyMark`): two past the
  row as written on every ball and shield, each a share of `RunMods` folded
  for boards played on that row alone, deepening what the row is for.
  Bought in order once the row has cleared enough boards.
- **The wardrobe** (`CONFIG.wardrobe`, `buyLook`, `wearLook`): a shield's
  paints, only ever a look — nothing the sim copies moves. A survivor wears
  their own; an outfit bought before that came back as `outfitRefund`.

## The rules it keeps

- Starters once; the Standard is never a count; balls never on credit; a
  pack is what was asked for as far as stash and slots allow; a ball is
  spent by being played; dawn brings the pack home; ending early banks half
  (`test/stash.test.ts`).
- The turned walk on their layer, last and tougher; put down, what they
  carried comes home; one at a time; a board at the cap makes room
  (`test/stash.test.ts`); holding out, brought home, turned, scrapped, laid
  to rest (`test/roster.test.ts`).
- The trader stands on both campaigns and never at a fork; the same stall
  twice (`test/stash.test.ts`).
- Every row but hands has two marks; a mark turns only a measured dial; a
  row at its last mark stays under a third stronger (`test/marks.test.ts`,
  [marks](../measurements/marks.md)).

## See also

- Decisions: [a ball is a thing spent](../decisions/2026-09-24-a-ball-is-a-thing-spent.md) ·
  [a fallen survivor is missing, then turned](../decisions/2026-09-25-a-fallen-survivor-is-missing-then-turned.md) ·
  [the Cordon is a find](../decisions/2026-09-24-hands-are-the-floor.md) ·
  [the marks are a row's own upgrades](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md) ·
  [the wardrobe is only ever a look](../decisions/2026-09-21-a-price-is-a-band.md) ·
  [a shield may be held by several](../decisions/2026-09-24-the-collection-is-a-roster.md)
- Measurements: [economy](../measurements/economy.md) · [marks](../measurements/marks.md) · [hands](../measurements/hands.md)
- Log: [the roguelike](../log/2026-09-24-the-roguelike.md) ·
  [bare hands, the marks and the packs](../log/2026-09-24-bare-hands-the-marks-and-the-packs.md) ·
  [the roster](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)
- Screens: [loadout](../screens/loadout.md) · [picker](../screens/picker.md) ·
  [item pack](../screens/item-pack.md) · [trader](../screens/trader.md) · [find](../screens/find.md)
