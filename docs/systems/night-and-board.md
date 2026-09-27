---
kind: system
title: The night and the board
status: current
updated: 2026-09-26
verified: ed43af546b
source:
  - src/meta/night.ts
  - src/meta/board.ts
  - src/config/night.ts#CAMPAIGNS
  - src/config/night.ts#SPECIALS
  - src/config/night.ts#UNLOCKS
  - src/config/board.ts
---

# The night and the board

A night is one walk through one place's CAMPAIGN at one difficulty — the
place's levels as a fixed table (`CONFIG.campaigns[place]`), the same
boards every time. A night arranges a place (the set, and at most one rule
of the lane) and boards (a threat number, spent); the sim never learns a
place's name, a tier's or that a road was hard. `meta/night.ts` reads the
table into a route, `meta/board.ts` spends each node's threat into an
`EncounterDef`; the tables are `config/night.ts` and `config/board.ts`.
What a board does once opened is [the sim](sim.md) and [the horde](horde.md);
how a night is walked is [the run](run.md).

## The route

- **A campaign is a ROUTE** (`from`, `span` — its own clock — and `layers`)
  **or a SIEGE** ([lodge and siege](lodge-and-siege.md)). The record is
  total over `SceneKind`, so a place without a campaign is a compile error.
- **A layer is one level, or two at a fork** (`LayerDef`): the safe road's
  `type`, a `hard` type whose presence IS the fork, a `special`, and a
  `shape` pinned by name.
- **The route is a layered DAG.** `nightFor(place, tier, dread)` gives
  every node of a layer every node of the next as its `roads`, so a fork
  rejoins at the layer after it: every route is the whole night and reaches
  Dawn by construction, and the preview has exactly one road not taken.

| Depth | Street (22:00–08:00) | Park (23:00–05:00) | Car Park (00:00–07:00) |
|---|---|---|---|
| 0 | Start | Start | Start |
| 1 | Shelter · **Brutes** (Blackout) | Cache · **Horde** | Cache · **Cordon** |
| 2 | Horde | Brutes | Horde |
| 3 | Cache · **Nest** (Blood moon) | Shelter · **Nest** (Blood moon) | Shelter · **Nest** (Hard frost) |
| 4 | Trader | Horde | Cordon |
| 5 | Dawn | Trader | Trader · **Brutes** (Blackout) |
| 6 | | Cache · **Horde** (The murk) | Dawn |
| 7 | | Dawn (the tide, pinned) | |

The depth and the silhouette are the place's own, and no two places share
either ([a fork is a diamond](../decisions/2026-09-15-a-fork-is-a-diamond.md)).

- **A node's threat is one number** and the only difficulty dial there is:
  the night's climb (`NIGHT.threat`, spread over however many layers there
  are, so every night opens at 1 and reaches Dawn at the same threat) + the
  type's bias + the hard road's (`NIGHT.hardRoad`) + the difficulty's +
  Dread's. No jitter: a level is the same level twice.
- **A node's hour** is on the place's clock, which sits inside the
  canonical night (`NIGHT.from`/`span`) that `pastDusk`, the hour bands and
  `afterMidnight` (where a trait of the hour turns) are stated against.
  `clockOf`, `lengthOf`, `levelsOf`, `isSiege`, `siegeNode` and `paysFor`
  are the one place a screen or the run asks any of this.
- **A node type is a row** (`NODE_ROWS`): a label, the threat bias, what
  clearing it PAYS (`none` · `perk` · `find` · `shield` · `trade`, settled
  by [the run](run.md); `paysFor(node, bare)` makes a shelter a find for a
  bare bearer, whose pips would land on nothing), what it may be offered `against` at a fork, and
  what kind it `favours` — the Brutes the brute, the Nest the runner, the
  Cordon the warden. Every node is a board. A cache pays a find, a
  trader a stall at its end ([stash](stash-and-fallen.md)).
- **The seed** is the campaign's (`campaignSeed`, an avalanche over the
  place's and the tier's index); a board's is stable for (run, node).
  `?seed=` moves which arrangement each level draws, never the route.

## The board generator (`boardFor`)

- **The budget** is the threat, spent — less a gap layout's own threat
  (danger already paid for) — times the shape's, the place's, the tier's,
  the special's and Dread's budgets. A body costs `BOARD.cost`: danger per
  point, not hits per point.
- **A shape spends it** (`BOARD.shapes`): one row per board — a pin, else
  the level's own, else a weighted draw among the rows whose threat BAND
  holds the threat and whose `places` hold the scene. Both ends of a band
  earn their keep: a brute opener at threat 1 is the only board, and a
  trickle of walkers at threat 7 is a long board, not a hard one. The tide
  (Park only) and the deluge (the siege's) stream.
- **A board is what it is called** (`leansOf`, `BOARD.lean`): the favoured
  kind's share of the budget is bought first, nothing leaning to walkers,
  and the cap trims the leaned kind last
  ([decision](../decisions/2026-09-24-a-board-is-what-it-is-called.md)).
- **The cap is the crowd's, never the board's**: a streaming shape, tier
  or rung caps at `BOARD.maxTotal`, queued behind the live pool; otherwise
  the place's cap (or `maxBodies`) scaled by the tier.
- **The waves**: a push of two kinds is two `WaveDef`s, the heavier first;
  `pace` (the place's × the tier's × the special's × Dread's) stretches
  every gap, never the bodies.
- **What stands in the lane** (`BOARD.layouts`): drawn AFTER the shape so
  adding a layout moves no board; `clear` carries the weight, nothing under
  threat 2.2 has one, and the calibration boards never do. How the sim
  treats them is [the sim's](sim.md); how they are drawn, [the set's](render-set.md).
- **A place's one rule is a hazard row** (`laneOf`, `SceneDef.lane`),
  merged onto every board played there — the Park's open gap and trip, the
  Lodge's trips on both edges, the Car Park's two masts (`lane.blocks`,
  circles on every board, never slid). A place with a lane never draws a
  gap layout (one open wall is a rule, two a sieve), and a layout is drawn
  only BESIDE the place's blocks (`besideLane`): clear of them wherever its
  jitter may slide it, and inside the sim's slots with them
  (`hazard.maxBlocks`).
- **A special is a row on a level** (`SPECIALS`): a picture without limit
  (a sky cast, lamps, fog — [light](render-light.md)), one number of the
  horde and at most a favoured kind. Only ever on a hard road or Dawn.
- **The right ball for the board** (`boardKinds`, `goodOn`): the dark,
  brutes, runners, a crowd, sparse, hazards, read off the board; a ball's
  `good` meeting one is *Good here* ([balls](balls.md)).
- **The calibration boards** (`CONFIG.run.calibration`): Shamblers,
  Runners and Brutes, the tuning reference the generator is held to and the
  fixed pictures `npm run shots` takes (`?cal=`).

## The rules it keeps

- Every place has a campaign five to eight layers deep; no two share a
  length or a silhouette; Start and Dawn never fork; wide layers are never
  adjacent; a fork's hard road is in the safe road's `against`; a special
  only on a hard road or Dawn; a Nest never in the first two boards
  (`test/night.test.ts`).
- The same campaign walked twice is the same night; every route reaches
  Dawn; the hard road asks considerably more and pays for it.
- The same node is always the same board; every board fits the pools; the
  generator lands near the calibration boards; a Brutes board is brutes by
  cost and a Nest runners; the autopilot clears a generated board at every
  threat a night uses (`test/board.test.ts`).
- The tide exceeds the pool at every tier (`test/park.test.ts`); the
  hazards' guardrails are `test/hazard.test.ts`; every Car Park board
  carries both masts with nothing drawn onto them (`test/carpark.test.ts`).
- Every tier lands in its band on `npm run levels`
  ([levels bands](../measurements/levels-bands.md)).

## See also

- Decisions: [a night is a place at a difficulty](../decisions/2026-09-18-a-night-is-a-place-at-a-difficulty.md) ·
  [the hard road, a special round is a row](../decisions/2026-09-18-a-special-round-is-a-row.md)
- Measurements: [levels bands](../measurements/levels-bands.md) · [dread](../measurements/dread.md)
- Instruments: [levels](../instruments/levels.md) · [counters](../instruments/counters.md)
- Log: [the run as boards](../log/2026-09-15-the-run-as-boards.md) ·
  [campaigns](../log/2026-09-18-campaigns.md) ·
  [campaigns reshaped](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md)
- Screens: [map](../screens/map.md) · [board preview](../screens/board-preview.md) · [place](../screens/place.md)
