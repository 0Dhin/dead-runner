---
kind: measurement
title: The traits, against none
status: current
updated: 2026-10-07
instrument: levels
source:
  - scripts/levels.ts
  - src/config/traits.ts
---

# The traits, against none

```
npm run levels -- --trait <id>
npm run levels -- --trait <id> --human
```

Run 2026-10-07: every level at every difficulty on the Standard and the
Cordon, the Sentry played by the autopilot and by the reference that can
miss, the trait folded as a night folds it (by each board's hour), the
TOTALS read against none, which is [the levels' baseline](levels-bands.md).
The noise is about eight lives either way; the reference that can miss has
its own on top, read across salts (`--salt`): none reads 96 · 296, 105 ·
318, 107 · 338, 96 · 282 and 102 · 325 on five, a mean of 101.

| Trait | Numbers | autopilot lost · through | can miss lost · through |
|---|---|---|---|
| none | — | 48 · 268 | 96 · 296 |
| Broad | width ×1.1, knock ×0.82 | 42 · 245 | 96 · 336 |
| Scrounger | drops ×1.35, knock ×0.85 | 44 · 249 | 98 · 328 |
| Sapper | a blast, drops ×0.85 | 43 · 227 | 97 · 318 |
| Deadeye | 3 s of pierce, width ×0.96 | 46 · 260 | 116 · 334 |
| Night owl | width ×0.93 → ×1.08 at midnight | 41 · 217 | 90 · 295 |
| Early riser | width ×1.08 → ×0.93 at midnight | 47 · 265 | 106 · 317 |
| Quick to mend | heals two a night; knock ×0.94 | 46 · 262 | 93 · 304 |
| Hard to kill | a night longer on the road; width ×0.98 | 47 · 260 | 105 · 310 |
| Steel arm | knock ×1.4, width ×0.95 | 40 · 249 | 116 · 337 |
| Optic | drops ×1.5, width ×0.94 | 37 · 209 | 95 · 289 |
| Core | a blast, knock ×0.82 | 42 · 233 | 97 · 334 |

On the autopilot every trait sits within eight lives of none but the Optic,
eleven under, and inside the spread on the reference that can miss, so its
plus is the autopilot's alone. On the reference that can miss the table's
one salt put the Deadeye and the Steel arm nine past none's worst; over
three salts they average 108 and 111 against 101, at the noise's edge.
Their width price was swept there (three salts each, the mean): the Deadeye
at ×0.97 reads 98, at ×0.98 104, at ×1.0 104; the Steel arm at ×0.97 106,
at ×0.98 106, at ×1.0 105. A wider bar buys each four to ten lives and no
more, so what the arm pays for on this reference is its knock, as the
autopilot found. Both stay as written.

What set the numbers:

- **Width is the dear dial.** At ×0.92–0.93 the price cost ten to sixteen
  lives, so every width price is small.
- **A harder shove is a cost to the reference**, not a plus: knock ×1.3
  alone cost ten lives, and a softer one (×0.5 alone) about three. A trait
  whose headline is a harder hit reads as a plus and measures as a price
  ([the roster log](../log/2026-09-25-the-roster.md) tells of one);
  the Steel arm keeps its knock and measures in band.
- **Fewer drops is a light price** (×0.85 alone, three lives), which is
  what Sapper pays for its blast.

The autopilot never misses a ball, so what it measures is the line held;
the reference that can miss measures the thumb's pace too, and its column
is the one a width price shows in.
