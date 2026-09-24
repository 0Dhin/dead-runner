---
kind: system
title: The night and the board
status: current
updated: 2026-09-24
source:
  - src/meta/night.ts
  - src/meta/board.ts
  - src/config/night.ts
  - src/config/board.ts
  - src/config/scenes.ts
  - test/night.test.ts
  - test/board.test.ts
---

# The night and the board

A night is one walk through one place's CAMPAIGN at one difficulty — the
place's levels as a fixed table (`CONFIG.campaigns[place]`), the same boards
every time it is walked. A night owns nothing of its own: it arranges a
place (the set, and at most one rule of the lane) and boards (a threat
number, spent), and the sim never learns a place's name, a tier's name or
that a road was hard. Three headless modules: `meta/night.ts` reads the
table into a route, `meta/board.ts` spends each node's threat into an
`EncounterDef`, and the tables live in `config/night.ts` and
`config/board.ts`. What a board does once it is opened is [the sim](sim.md)
and [the horde](horde.md); how a night is walked is [the run](run.md).

## The shape

**A campaign is one of two kinds** (`CampaignDef`): a ROUTE — `from`,
`span` (its own clock) and `layers` — or a SIEGE, `{ kind: 'siege' }` and
nothing more ([lodge-and-siege](lodge-and-siege.md)). The record is total
over `SceneKind`, so a place without a campaign is a compile error.

**A layer is one level, or two at a fork** (`LayerDef`): the safe road's
`type`, a `hard` type whose presence IS the fork, a `special` (the hard
road's where it forks, the level's own where it does not — only ever
Dawn), and a `shape` pinned by name (the Park's Dawn is always the tide).

**The route is a layered DAG.** `nightFor(place, tier, dread)` makes a
node per road per layer and gives every node of a layer every node of the
next as its `roads`, so a fork always rejoins at the layer after it: every
route is the whole night and every route reaches Dawn by construction, and
W6's preview has exactly one road not taken to show. `start` is the first
layer's node, `dawn` the last's. The two trees as shipped:

| Depth | Street (22:00–08:00, 2 h a board) | Park (23:00–05:00, 51 min a board) |
|---|---|---|
| 0 | Start | Start |
| 1 | Shelter · **Brutes** (Blackout) | Cache · **Horde** |
| 2 | Horde | Brutes |
| 3 | Cache · **Nest** (Blood moon) | Shelter · **Nest** (Blood moon) |
| 4 | Trader | Horde |
| 5 | Dawn | Trader |
| 6 | | Cache · **Horde** (The murk) |
| 7 | | Dawn (the tide, pinned) |

The depth and the silhouette are the place's own — six and eight — and
no two places may share either ([decision](../decisions/2026-09-15-a-fork-is-a-diamond.md)).

**A node's threat is one number** and the only difficulty dial there is:

```
threat = 1 + 5.4 · depth ÷ (layers − 1)        NIGHT.threat.base + climb
       + the type's bias                        NODE_ROWS[type].threat
       + 2 on the hard road                     NIGHT.hardRoad.threat
       + the difficulty's                       DIFFICULTY[tier].threat
       + Dread's                                dreadOf(rung).threat
```

floored at 0.2. The climb is the NIGHT's, spread over its layers, so a
six-board night and an eight-board one both open at 1 and reach Dawn at
6.4. The type biases: Start −0.6, Horde 0, Brutes +1.1, Cache −0.2,
Shelter −1.1, Nest +2, Dawn +1.2, Trader −0.8 (measured), Siege 0. There is
no jitter: a level is the same level twice.

**A node's hour** is `from + span · depth ÷ (layers − 1)`, on the place's
clock, which sits inside the canonical night (`NIGHT.from` 22, `span` 10):
`pastDusk(hour)` and `bandOf` (Night 0–4 h, The small hours 4–7, Morning
7–10) are stated against the canonical one, so the Park's hours land in the
bands they always did. `clockOf`, `lengthOf` (boards), `levelsOf` (levels —
a forked layer is two), `isSiege` and `siegeNode` are the one place a
screen asks any of this.

**A node type is a row** (`NODE_ROWS`): a label, the threat bias, what
clearing it PAYS (`none` · `perk` · `find` · `shield` · `trade` — settled by
[the run](run.md)), what it may be offered `against` at a fork (the law a
hand-written fork is held to; nothing in `src/` reads it), and what kind it
`favours` (Brutes a brute, Nest a runner). Every node is a board: the type
changes what it pays and how its threat sits, never whether it is played.

**The seed** is the campaign's — `campaignSeed(place, tier)`, an avalanche
over the place's index and the tier's, so neighbouring campaigns draw
unrelated arrangements — and a board's is `runSeed ^ imul(id + 1, golden)`,
stable for (run, node). `?seed=` overrides the run's seed and moves which
arrangement each level draws, never the route.

### The board generator (`boardFor`)

A board is a threat number, spent. `budget = max(6, round((4 + 6 ·
spent) × shape.budget × horde.budget × difficulty.budget ×
special.budget × dread.budget))`, where `spent` is the threat less a gap
layout's own (`max(0.5, threat − layout.threat)`: a broken cordon is
danger already paid for). A body costs `BOARD.cost` — walker 1, runner
2.2, brute 5: danger per point, not hits per point, the walker holding the
unit even at two hits because what fails a tier is a runner board.

**A shape spends it** (`shapeFor`, `spendShape`): one row of
`BOARD.shapes` drawn per board — the harness's pin, else the level's own
`shape`, else a weighted draw among the rows whose threat BAND holds the
threat and whose `places` (if any) hold the scene, leaning to the rows
that spend on the kind the special favours, else the node type favours.
Both ends of a band earn their keep: a brute opener at threat 1 is the only
board, and a trickle of walkers at threat 7 is a long board, not a hard one.
The rows: trickle 0–3.2 · quickening 2–5.5 · flanks 3–5 · heavy 2.4–4.2 ·
opener 4+ · flood 5.5–7.2 · tide (Park only, streams, 2.2× the budget,
weight 2, 4.5+) · deluge (14+, weight 2, the siege's) · vanguard 5+.

**A board is what it is called** (`leansOf`, `BOARD.lean`): the favoured
kind's SHARE of the budget is bought first as bodies of that kind — Brutes
half, Nest 0.55, a special's favours 0.3 on top, compounding on one kind
and never over 0.85 between them, nothing leaning to walkers — and laid
across the pushes by their shares (largest remainder). The rest is spent
push by push by the shape's `mix`, most expensive first, the remainder
carried to the next push; no push is ever empty; the whole is trimmed to
the cap cheapest-first with the leaned kind LAST, and padded to
`minBodies` ([decision](../decisions/2026-09-24-a-board-is-what-it-is-called.md)).

**The cap is the crowd's, never the board's**: a streaming shape, a
streaming tier or a streaming rung of Dread caps at `BOARD.maxTotal`
(600), queued behind the live pool; otherwise `min(pools.zombies 96,
(scene.horde.cap ?? maxBodies 28) × tier.cap ÷ Easy's cap)`. The Park's own
row is `horde: { budget 1.3, cap 80, pace 2.6 }`; the Street and the Lodge
have none.

**The waves** (`waves`): a push of two types is two `WaveDef`s, the heavier
first and the lighter half a gap behind; `pace` — the place's × the tier's
× the special's × Dread's — stretches every `at` and `gap`, never the
bodies. `streams(board)`, `bodyCount` and `boardCost` read a board back.

**What stands in the lane** (`layoutFor`, `BOARD.layouts`): drawn AFTER the
shape so adding a layout moves no board, weighted within the threat band,
one seeded slide for the whole layout clamped to `BOARD.hazard`'s bounds
(wall clearance 1, y 7–16.5). `clear` at weight 10 keeps hazards
occasional and nothing under threat 2.2 has one; leavings 2.2+, wreck 3.2+
(its three circles carry the alarm), spill 3+, strays 3.8+, checkline 4.4+,
pinch 5.2+ (bars, weight 2), and the two failing cordons 5+ (weight 1,
threat 1.2 rebated, `gapHits` 3). The encounter carries `blocks`, `bars`,
`gap`, `trip` and the `hazardLine` W6 says; the calibration boards never
carry one. What the sim does with them is [the sim](sim.md); how they are
drawn, [the set](render-set.md).

**A place's one rule is a hazard row** (`laneOf(scene)`, `SceneDef.lane`):
a gap, a trip and the line said with them, merged onto every board played
there — the Park's open gap at the steps and its trip up the left, the
Lodge's trip on both edges and no gap, the Street nothing. A place with a
lane never draws a gap layout (one open wall is a rule, two a sieve). The
same function sets a pinned calibration board there (`?place=`).

**A special is a row on a level** (`SPECIALS`, `specialOf`): a picture
without limit — `sky` cast, `lamps` fraction, `fog` from/depth, read by
[the renderer](render-light.md) — and exactly ONE number of the horde,
`horde: { budget | pace | favours }`. Blood moon: the `blood` cast, budget
1.3, leans brute. Blackout: lamps 0.12, leans runner. The murk: fog 0.9 +
1.0, pace 0.85. Hard frost: the `frost` cast, pace 0.8, leans runner. Only
ever on a hard road or Dawn. An encounter's `sky` is a special's and
nothing else: a clear night is clear.

**The right ball for the board** (`boardKinds`, `goodOn`): a blackout or
murk board is `dark` and nothing else; a Brutes node is `brutes`, a Nest
`runners`; a board that streams, or thirty bodies or more with under a
third runners and fewer than four brutes, is `crowd`; under thirty is
`sparse`; blocks or bars in the lane is `hazard`. A ball's `good`
([balls](balls.md)) meeting any of them is what the per-board picker marks
*Good here* — a claim `npm run counters` measures.

**Two node types the loop added** (2026-09-24): a CACHE still pays `find`
(a row, a cache of balls, or scrap — [stash-and-fallen](stash-and-fallen.md)),
and a TRADER pays `trade`: a lighter board (−0.8) with a stall at its end,
the last road before the Street's Dawn and halfway down the Park.

**The calibration boards** (`CONFIG.run.calibration`): Shamblers, Runners
and Brutes, 10, 24.4 and 48 points — threat 1.0, 3.4 and 7.3 — the tuning
reference the generator is held to and the fixed pictures `npm run shots`
takes (`?cal=`).

## The rules it keeps

- Every place has a campaign; a route is five to eight layers deep; no
  two places share a length or a silhouette (`test/night.test.ts`).
- Start and Dawn never fork; the wide layers are never adjacent; a fork's
  hard road is in the safe road's `against`; a special sits only on a
  hard road or Dawn; a pinned shape names a row; a Nest is never one of
  the first two boards; a place's clock sits inside the canonical night.
- The same campaign walked twice is the same night; no two campaigns share
  a seed; every route reaches Dawn; the hard road asks considerably more
  and pays for it.
- The same node of the same campaign is always the same board; every board
  fits the pools and every wave is schedulable; more threat is more board
  and harder things; the generator lands within 20 % of the calibration
  boards' cost and 45 % of their count at their threats; a Brutes board is
  brutes by cost and a Nest runners; the autopilot clears a generated
  board at every threat a night uses (`test/board.test.ts`).
- The tide exceeds the pool at every tier, so the Park's Dawn streams
  (`test/park.test.ts`); the hazards' guardrails are `test/hazard.test.ts`.
- Every tier lands in its band on `npm run levels`
  ([measurement](../measurements/levels-bands.md)).

## See also

- Decisions: [a night is a place at a difficulty](../decisions/2026-09-18-a-night-is-a-place-at-a-difficulty.md) ·
  [a fork is a diamond](../decisions/2026-09-15-a-fork-is-a-diamond.md) ·
  [the hard road](../decisions/2026-09-18-the-hard-road.md) ·
  [a special round is a row](../decisions/2026-09-18-a-special-round-is-a-row.md) ·
  [a board is what it is called](../decisions/2026-09-24-a-board-is-what-it-is-called.md)
- Measurements: [levels-bands](../measurements/levels-bands.md) ·
  [dread](../measurements/dread.md)
- Instruments: [levels](../instruments/levels.md) · [counters](../instruments/counters.md)
- Log: [the run as boards](../log/2026-09-15-the-run-as-boards.md) ·
  [campaigns](../log/2026-09-18-campaigns.md) ·
  [campaigns reshaped](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md)
- Screens: [map](../screens/map.md) · [board preview](../screens/board-preview.md) · [place](../screens/place.md)
