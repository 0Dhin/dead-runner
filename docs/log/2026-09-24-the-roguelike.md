---
kind: log
title: The roguelike — the stash, the fallen, the walk, the trader, Dread and the wardrobe
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/config/stash.ts
  - src/config/dread.ts
  - src/config/wardrobe.ts
  - src/config/board.ts
  - src/meta/profile.ts
  - src/meta/run.ts
  - src/app/save.ts
  - scripts/counters.ts
---

# The roguelike — the stash, the fallen, the walk, the trader, Dread and the wardrobe

Scrap had run out of a job — the shelf bought out in about twenty nights,
8,630 idle by day 63 — and nothing was at stake between nights. Built on
`dev` in a day, measured, and not yet on `main`.

**A ball became a thing spent** ([decision](../decisions/2026-09-24-a-ball-is-a-thing-spent.md)):
`Profile.stock` a count per row, starters handed over once by `derive`,
a pack of up to four reserved for a night, each board the Standard's or a
packed ball's picked on the preview and spent by being played. The stash
settled only at bank ([decision](../decisions/2026-09-24-the-stash-is-settled-at-bank.md))
after the review found three leaks a debit at the opening would have had,
and the spend derived off `sim.ballKind` at the fold because a board is
opened more than once in the app's life. The profile went v3 → v4 (nothing
moved; every row already yours got its starters on the first read), the
run save to v4 and a v3 night was dropped, costing nothing.

**A lost night left a fallen** ([decision](../decisions/2026-09-24-a-night-that-ends-early-leaves-a-fallen.md)):
half the scrap banked, the rest and the pack on a walker appended LAST to
the layer's board (`WaveDef.fallen`, tougher, in the survivor's colours),
recovered when put down, gone through the line, one at a time; giving up
became falling too. A SIM change — `SIM_VERSION` 2, then 3 with the board
pass. Review found a give-up after the fallen was down losing the pack
the HUD had just said was back (`meetFallen` on the way out), and a board
at `maxTotal` throwing out of `new Sim` when the fallen was appended (one
body makes room).

**A dawn could walk on** (`walkTo`, `walkOn`, `WalkLeg`): the next place
in the chain at the same tier, carrying lives, pips, perks, score, the
pack and every scrap the walk had earned — taken back OUT of the balance
the dawn banked it into, so going home is the only way it is safe, and
the leg BEGUN the moment it is made (backing out of its loadout lost it,
found in review); each leg paying half again more, never at the repeat
rate; a night's records keeping only its own score.

**A trader and a cache.** `trader` joined the node types — a lighter
board (−0.8, measured: at −0.5 the Park's cost the reference two lives on
Easy) with a stall at its end selling one ball at the stash's price, two
pips for 30 and a drop for 25, out of the night's own scrap, which now
LANDS AS EACH BOARD CLEARS; the Street's last road before Dawn and the
Park's fifth board. At two balls and a fifth over the stall's cheapest
ball was 96 against a night's 80-odd by its fourth board and nothing was
ever bought. An empty find became a cache of two balls where it paid a
flat 30.

**A board became what it is called** ([decision](../decisions/2026-09-24-a-board-is-what-it-is-called.md)):
the lean spent a share of the budget on the favoured kind first, so a
Brutes board is 52 % brute by cost and a Nest 59 % runner, with nothing
leaning to walkers (measured: a Horde at threat 7 came out cheaper than
one at 5). `BallDef.good` and `goodOn` became a claim `npm run counters`
— the stash's instrument, the reference that can miss, every ball against
the Standard on the same board — measures and `test/counters.test.ts`
holds; the ball perks (`PerkDef.ball`) were dealt only while the pack
holds the ball. Medium's budget came down to ×1.3 (the Park's seed drew
the tide on five Medium levels and the ladder had inverted on one seed)
and `npm run levels` stayed in band at every tier (28 / 170 from 37 / 204).

**Dread** ([decision](../decisions/2026-09-24-dread-is-the-ladder-past-hard.md)):
five cumulative rungs past Hard, one number of the horde each, more pay
and more score, measured over six seeds ([dread](../measurements/dread.md)) —
the first table walled the Park's top at 16 of 66.

**The wardrobe** ([decision](../decisions/2026-09-24-the-wardrobe-is-only-ever-a-look.md)):
two outfits a survivor, two paints a shield, only ever a look.

**One tab at a time** ([decision](../decisions/2026-09-24-one-tab-at-a-time.md)):
a second tab holding yesterday's stash was a way to spend a pack twice.

**The economy re-run** with every night played for real: balls priced
40–55 (at 20–30, 6,158 still sat idle), the pace window widened to
0.7–1.6× since scrap has more jobs than rows, the split and the
stocked-ball claims added ([economy](../measurements/economy.md)).

What it became: [stash-and-fallen](../systems/stash-and-fallen.md),
[difficulty-and-dread](../systems/difficulty-and-dread.md),
[night-and-board](../systems/night-and-board.md). The same day's second
half — bare hands, the marks and the packs — is
[its own log](2026-09-24-bare-hands-marks-packs-meta.md).
