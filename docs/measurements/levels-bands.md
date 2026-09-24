---
kind: measurement
title: The levels — every tier against its band
status: current
updated: 2026-09-24
instrument: levels
source:
  - scripts/levels.ts
  - src/config/night.ts
  - src/config/board.ts
  - src/sim/human.ts
---

# The levels — every tier against its band

```
npm run levels
```

Run 2026-09-24 on the perfect reference (the autopilot, which never
misses a ball), on the Standard and the Cordon, after the boards were made
what they are called (the lean). Every tier in its band with no threat,
budget or tree moved.

**The bands** (`scripts/levels.ts`):

| Tier | The reference must… |
|---|---|
| Easy | clear every level, and lose no more than one life on any |
| Medium | clear every SAFE level, and end every level inside 400 s; a hard road it may lose |
| Hard | clear the first level, end every level inside 600 s, BE HURT (at least half the levels at depth 3 and deeper cost it a life or let one through) — and still CLEAR half of them |

**As shipped**:

| | bodies | seconds | lives lost | bodies through | levels lost |
|---|---|---|---|---|---|
| Street · Easy | 7–28 | 51–129 | 1 | 8 | 0 |
| Street · Medium | 16–42 | 50–100 | 1 | 8 | 0 |
| Street · Hard | 36–74 | 53–87 | 4 | 32 | 0 |
| Park · Easy | 9–130 | 54–297 | 1 | 15 | 0 |
| Park · Medium | 21–187 | 83–280 | 11 | 56 | 1 |
| Park · Hard | 42–335 | 77–153 | 10 | 51 | 2 |

The totals over the 57 levels: 28 lives and 170 through, against 37 and
204 on the same build without the lean — the lean made the boards heavier
per body and fewer in bodies, and the reference is better at few heavy
bodies than at many light ones. The instrument's noise is about eight
lives either way: read a row's TOTALS, never a band — a single edge board
(the Park's streaming Dawn, a Nest) flips on any change that reseeds the
crowd.

**Two numbers tuned on it the same day**: the Trader's threat bias is
−0.8 (at −0.5 the Park's cost the reference two lives on Easy, over that
tier's band); Medium's budget is ×1.3 (at ×1.4 the Park's seed drew the
tide on five of Medium's eleven levels at 116–202 bodies, the reference
lost safe levels 2, 6 and 7 there while Hard cleared eight of eleven, and
over eight campaign seeds Medium was otherwise always the middle rung —
94 % of safe levels cleared against Hard's 53 %).

**The reference that can miss** (`--human`, `sim/human.ts`): calibrated
on whole nights on the Standard and the Cordon so Halloway Street reaches
dawn about three nights in four on Easy, two in ten on Medium, never on
Hard. Its bands are the autopilot's; read its totals. Bare hands on it
(`--paddle hands --human`, Street Easy): at a catch 0.9 wide two of three
lives lost on Start; at 1.1 both bare-handed boards cleared with nothing
lost, and the boards after — met bare-handed only after a fall — cost 15
lives over the night against the Cordon's handful
([hands](hands.md)).

Before the lean, before the hp pass and before the levels became a table,
the same table read differently; that history is the log
([campaigns](../log/2026-09-18-campaigns.md),
[the roguelike](../log/2026-09-24-the-roguelike.md)).
