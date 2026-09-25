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
  - src/meta/profile.ts
  - src/meta/run.ts
  - src/app/save.ts
  - src/ui/screens/loadout.ts
---

# The roguelike (2026-09-24, the morning)

Scrap had run out of a job — the shelf bought out in about twenty nights,
8,630 idle by day 63 — and nothing was at stake between nights. Built on
`dev` in a morning: `f0d4dad` (the stash, the pack, the fallen, the walk),
`783c202` (the trader, one tab), `05cc8fc` (Dread), `41b1e61` (a perk for
one ball), `adf7af2` (the wardrobe, balls priced), `7855346`, `bf1075e`,
`7faae50` (the review) and `f8927c4` (made cohesive). The reference that
can miss and the board pass were branches merged into it
([the counters pass](2026-09-24-the-counters-pass.md)).

- **A ball became a thing spent**
  ([decision](../decisions/2026-09-24-a-ball-is-a-thing-spent.md)). The
  stash settles only at bank ([decision](../decisions/2026-09-24-a-ball-is-a-thing-spent.md))
  after review found three leaks a debit at the opening would have had,
  and the spend is derived off the board the sim played because a board is
  opened more than once in the app's life. Profile v3 → v4; a v3 night was
  dropped, costing nothing.
- **A lost night left a fallen**
  ([decision](../decisions/2026-09-24-a-night-that-ends-early-leaves-a-fallen.md)),
  and giving up became falling too, or giving up would be the way to keep a
  pack. `SIM_VERSION` 2. Review found a give-up after the fallen was down
  losing the pack the HUD had just said was back, and a board at
  `maxTotal` throwing when the fallen was appended.
- **A dawn could walk on**: the walk's scrap is taken back out of the
  balance the dawn banked it into, so going home is the only way it is
  safe — and the leg is begun the moment it is made, because backing out of
  its loadout lost it (found in review).
- **A trader and a cache.** A lighter board with a stall (−0.8, measured:
  at −0.5 the Park's cost two lives on Easy); at the stall's first prices
  its cheapest ball was 96 against a night's 80-odd by its fourth board and
  nothing was ever bought, so the night's scrap lands as each board clears.
- **Dread**, five rungs past Hard
  ([decision](../decisions/2026-09-18-a-difficulty-is-zombies.md)),
  measured over six seeds after the first table walled the Park's top at 16
  of 66 ([dread](../measurements/dread.md)).
- **The wardrobe**, only ever a look
  ([decision](../decisions/2026-09-21-a-price-is-a-band.md)),
  and **one tab at a time**
  ([decision](../decisions/2026-09-24-a-ball-is-a-thing-spent.md)): a second tab
  holding yesterday's stash was a way to spend a pack twice.
- **The economy re-run** with every night played for real: at 20–30 a ball
  6,158 scrap still sat idle, so balls went to 40–55
  ([economy](../measurements/economy.md)).
- **The screens**: the loadout's Pack row and the first board's ball, W6's
  Ball row and the fallen's, the map naming the fallen's layer, the trader
  (W8b), the endings' *Walk on* over *Go home and bank it*, Dread's
  stepper in the dock's note row so Play never moves, a ball's page buying
  a lot at a time with no sheet. The afternoon rebuilt most of how this is
  picked ([the roster](2026-09-24-the-character-sheet-the-picker-and-the-roster.md)).

Systems: [stash-and-fallen](../systems/stash-and-fallen.md),
[difficulty-and-dread](../systems/difficulty-and-dread.md). The day's
next pass: [bare hands, the marks and the packs](2026-09-24-bare-hands-the-marks-and-the-packs.md).
