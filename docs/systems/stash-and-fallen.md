---
kind: system
title: The stash, the pack and the fallen
status: current
updated: 2026-09-24
verified: d980c76fc0
source:
  - src/config/stash.ts
  - src/meta/profile.ts#grantStarters
  - src/meta/profile.ts#packFor
  - src/meta/profile.ts#buyBalls
  - src/meta/profile.ts#fallenIn
  - src/meta/profile.ts#recordNight
  - src/meta/run.ts#Run.spendBoard
  - src/meta/run.ts#Run.meetFallen
  - src/meta/run.ts#Run.fallenOn
  - src/sim/sim.ts#Sim.fallenDown
---

# The stash, the pack and the fallen

The game is a roguelike from the night outward: a ball is a thing SPENT, a
night carries a few in a PACK the bearer wears, a night that ends early
leaves its bearer and everything it carried on the road as THE FALLEN, and
a dawn can WALK ON into the next place carrying it all. The stash is
touched by a night at exactly one moment — when the night is banked — so a
night that never comes back costs nothing. Shields, survivors and the
Standard are permanent; the Standard is free and never runs out.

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
carried and the SHIELD on the bearer where they fell: the place and the
layer, either road. The next night there meets them on that layer's board
as one more walker appended last, tougher, in their own survivor's colours
and the pack's glow ([horde](horde.md)). Put down — or over the edge — and
it is RECOVERED (`meetFallen`): the balls land in the stash and the shield
comes back whatever happens to the rest of the night. Through the line and
it is gone; fall again first and the one before is gone for good. The
Relief never holds their board; a siege never leaves one.

## Lost shields and bare hands

A bearer who falls loses the shield to the fallen: `heldPaddles` is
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
- **The wardrobe** (`CONFIG.wardrobe`, `buyLook`, `wearLook`): outfits and
  paints, only ever a look — nothing the sim copies moves.

## The rules it keeps

- Starters once; the Standard is never a count; balls never on credit; a
  pack is what was asked for as far as stash and slots allow; a ball is
  spent by being played; dawn brings the pack home; ending early banks half
  (`test/stash.test.ts`).
- The fallen walk on their layer, last and tougher; put down they come home;
  one at a time; a board at the cap makes room (`test/stash.test.ts`).
- The trader stands on both campaigns and never at a fork; the same stall
  twice (`test/stash.test.ts`).
- Every row but hands has two marks; a mark turns only a measured dial; a
  row at its last mark stays under a third stronger (`test/marks.test.ts`,
  [marks](../measurements/marks.md)).

## See also

- Decisions: [a ball is a thing spent](../decisions/2026-09-24-a-ball-is-a-thing-spent.md) ·
  [a night that ends early leaves a fallen](../decisions/2026-09-24-a-night-that-ends-early-leaves-a-fallen.md) ·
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
