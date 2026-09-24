---
kind: system
title: The stash, the pack and the fallen
status: current
updated: 2026-09-24
source:
  - src/config/stash.ts
  - src/config/marks.ts
  - src/config/wardrobe.ts
  - src/meta/profile.ts
  - src/meta/run.ts
  - src/main.ts
  - test/stash.test.ts
  - test/marks.test.ts
---

# The stash, the pack and the fallen

The game is a roguelike from the night outward: a ball is a thing SPENT,
a night carries a few in a PACK the bearer wears, a night that ends early
leaves its bearer and everything it carried on the road as THE FALLEN, and
a dawn can WALK ON into the next place carrying it all. The stash is
touched by a night at exactly one moment — when the night is banked — so a
night that never comes back costs nothing. Shields, survivors and the
Standard ball are permanent; the Standard is free and never runs out.

## The shape

**The stash** (`Profile.stock`, `CONFIG.stash`): every ball row but the
Standard is a count. A row becoming yours — a feat, a price, a find —
hands over `starter` (3) once (`granted`, derived by `grantStarters` and
put into the pack where there is room); `buyBalls` sells more in `lots`
of 1 or 5 at the row's `price` (40–55), only of a row that is yours and
never on credit; a kit contract on a ball row pays some back
(`ContractDef.balls`).

**The pack** (`STASH.packs`, `Profile.kits[who].packKind`): an object the
bearer wears, three tiers earned like any row — the satchel (3, every
player's), the backpack (4, twelve boards survived), the rucksack (6, 1,000
scrap) — `buyPack` buying and wearing at once, `wearPack` choosing. What a
survivor packs is their kit's `pack`; `packFor` gives a night what was
asked for as far as the stash holds it and the pack has room, in table
order. The run keeps the slot count it was packed with (`Run.slots`) and
its `reserved` (taken from the stash) and `carried` (in the pack now);
`repack`/`takeKit` may change it only before the first board, never on a
later leg. The rig draws the worn tier on the bearer's back
([render-bearer](render-bearer.md)).

**A board is played on one ball** (`Run.canPlay`, `ledger`): the Standard
always, or a packed ball picked on the board's preview
([board-preview](../screens/board-preview.md)); a ball is SPENT by being
played, won or lost, and the board after goes back to the Standard — a
ball is spent on purpose, never by default. The spend is derived at the
FOLD off `sim.ballKind` (`spendBoard`), because a board is opened more
than once in the app's life (under Tonight, again at *Into the night*,
rebuilt from its log); a board the Relief holds is played on the Standard
and spends nothing; a dev switch's ball (`?ball=`) is every board's and
never spent.

**Settled at bank** (`recordNight`): at dawn `stock += carried − reserved`;
ending early `stock −= reserved` and the fallen takes `carried`
([decision](../decisions/2026-09-24-the-stash-is-settled-at-bank.md)).

**The fallen** (`Profile.fallen`, `Fallen`, `FallenOnRoad`): a night that
ends early — overrun, or given up, which is the same thing now — banks
`fallen.keep` (half) of its own scrap and leaves the rest, every ball still
carried and the SHIELD on the bearer where they fell: the place and the
LAYER, either road. The next night there meets them on that layer's board
as one more walker appended LAST (`WaveDef.fallen`, `Run.board`: `hp` ×3,
walking on at `at` 6 s across the middle of the lane, worth `score` 250)
in their own survivor's colours, the pack's glow on them; a board already
at `maxTotal` gives up one body to make room. Put down — or over the edge,
which is down — and it is RECOVERED (`Run.recovered`, `meetFallen`): what
they carried lands in the stash and the shield comes back to hand
whatever happens to the rest of the night (a bare bearer takes it up at
once); through the line and it is gone (`stats.lost`); fall again first
and the one before is gone for good — one fallen at a time. The Relief
never holds the fallen's board; giving up after they are down keeps the
recovery; a siege never leaves one.

**Lost shields and bare hands** (`Profile.lost`, `paddles.hands`): a bearer
who falls with a shield loses it to the fallen; `heldPaddles` is unlocked
minus lost, `paddleFor` falls back to `hands` — a row with an empty build,
a catch half the Cordon's and no pips, so every body through costs a life.
A lost row's page sells a REPLACEMENT at `replace` (0.25) of its price or
of the lowest band (`replacePrice`, `replaceShield`). The Cordon is a FIND:
a shelter's pips would land on nothing for a bare bearer, so its pay
becomes a find and `Run.find` hands the Cordon over first, `keep` takes it
up for the night, and the app writes it into the kit and out of `lost`.
Hands are never lost, never in the day's kit, and have no marks.

**The walk** (`walkTo`, `walkOn`, `WalkLeg`): a dawn may walk on to the
next place in the chain at the same tier if it is open, carrying the
lives, pips, perks, score, what is left of the pack (reserved again as far
as the stash holds it) and every scrap the walk has earned — taken back
OUT of the balance the dawn just banked it into, so going home is the only
way it is safe. Each leg pays `walk.bonus` (0.5) more of the night's base
per leg and never at the repeat rate; a night's records keep only its own
score (`scoreFrom`); `Profile.walks` keeps the best and the longest.

**The trader** (node type `trader`, `Run.wares`, `STASH.trade`): a stall
at the end of a lighter board — two pips for 30, a drop for 25, one ball of
a row that is yours at the stash's price — bought out of the night's own
scrap (`Run.traded`), each ware once, the ball last so a row unlocked while
a night waits adds a ware at the end.

**A cache** (`Run.cache`, `stash.cache`): a find with nothing left to find
hands two balls of a row that is yours into the pack, at risk with it; a
player with no ball but the Standard still banks the duplicate's 30.

**The marks** (`CONFIG.marks`, `Profile.marks`, `markPrice`, `buyMark`): two
past the row as written on every ball and shield (hands none), each a
`Partial<RunMods>` folded by `Run.mods` for boards played on that row and
no other, deepening what the row is for — never a flat stat. Bought in
order for 250 then 600 scrap once the row has cleared 6 then 15 boards
(`stats.balls[row].cleared`); `run.marks` is copied off the profile by the
app wherever it changes and never saved with the run.

**The wardrobe** (`CONFIG.wardrobe`, `buyLook`, `wearLook`): two outfits a
survivor (400, their three palette slots) and two paints a shield (250,
its body; the rim stays the row's), bought and worn from the row's page,
only ever a look — nothing the sim copies moves.

## The rules it keeps

- A row that becomes yours comes with its starters once; an older save is
  handed them on its first read; the Standard is never a count; balls are
  bought a lot at a time, never on credit; a pack is what was asked for as
  far as the stash and the slots allow (`test/stash.test.ts`).
- A ball is spent by being played and the next board is the Standard;
  dawn brings the pack home; ending early banks half and leaves the rest;
  giving up mid-board spends the ball in play; a siege carries nothing.
- The fallen walk on their layer, last and tougher; put down they come
  home whatever happens next; through the line they are gone; one at a
  time; the Relief never holds their board; a save names them whole or
  not at all; a board at the cap makes room.
- The trader stands on both campaigns and never at a fork; the same stall
  twice; paid from the night's scrap; pips only where there is room.
- A look is bought once, worn at once, and moves nothing the sim reads.
- Every row but hands has two marks, each priced and gated by boards; a
  mark turns only a measured dial; a row at its last mark stays under a
  third stronger (`test/marks.test.ts`, [measurement](../measurements/marks.md)).
- Hands are a shield row with no pips; the balls are sidegrades on the
  reference that can miss (`npm run counters`, [measurement](../measurements/hands.md)).

## See also

- Decisions: [a ball is a thing spent](../decisions/2026-09-24-a-ball-is-a-thing-spent.md) ·
  [the stash is settled at bank](../decisions/2026-09-24-the-stash-is-settled-at-bank.md) ·
  [a night that ends early leaves a fallen](../decisions/2026-09-24-a-night-that-ends-early-leaves-a-fallen.md) ·
  [the Cordon is a find](../decisions/2026-09-24-the-cordon-is-a-find.md) ·
  [the marks are a row's own upgrades](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md) ·
  [the wardrobe is only ever a look](../decisions/2026-09-24-the-wardrobe-is-only-ever-a-look.md) ·
  [a shield may be held by several](../decisions/2026-09-24-a-shield-may-be-held-by-several.md)
- Measurements: [economy](../measurements/economy.md) · [marks](../measurements/marks.md) · [hands](../measurements/hands.md)
- Log: [the roguelike](../log/2026-09-24-the-roguelike.md) ·
  [bare hands, marks and packs](../log/2026-09-24-bare-hands-marks-packs-meta.md) ·
  [kits and the roster](../log/2026-09-24-kits-and-the-roster-meta.md)
- Screens: [loadout](../screens/loadout.md) · [picker](../screens/picker.md) ·
  [item-ball](../screens/item-ball.md) · [item-shield](../screens/item-shield.md) ·
  [item-pack](../screens/item-pack.md) · [trader](../screens/trader.md) · [find](../screens/find.md)
