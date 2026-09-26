---
kind: measurement
title: The traits, against none on the autopilot
status: current
updated: 2026-09-25
instrument: levels
source:
  - scripts/levels.ts
  - src/config/traits.ts
---

# The traits, against none on the autopilot

```
npm run levels -- --trait <id>
```

Run 2026-09-25: every level at every difficulty on the Standard and the
Cordon, the Sentry played by the autopilot, the trait folded as a night
folds it (by each board's hour), the TOTALS read against none, which is
[the levels' baseline](levels-bands.md). The noise is about eight lives
either way.

| Trait | Numbers | lives lost | through |
|---|---|---|---|
| none | — | 28 | 170 |
| Broad | width ×1.1, knock ×0.82 | 32 | 170 |
| Scrounger | drops ×1.35, knock ×0.85 | 27 | 164 |
| Sapper | a blast, drops ×0.85 | 32 | 163 |
| Deadeye | 3 s of pierce, width ×0.96 | 25 | 158 |
| Night owl | width ×0.93 → ×1.08 at midnight | 32 | 174 |
| Early riser | width ×1.08 → ×0.93 at midnight | 33 | 183 |
| Quick to mend | heals two a night; knock ×0.94 | 30 | 179 |
| Hard to kill | a night longer on the road; width ×0.98 | 34 | 189 |
| Steel arm | knock ×1.4, width ×0.95 | 25 | 146 |
| Optic | drops ×1.5, width ×0.94 | 30 | 152 |
| Core | a blast, knock ×0.82 | 33 | 176 |

Every trait is inside the band. What set the numbers:

- **Width is the dear dial.** At ×0.92–0.93 the price cost ten to sixteen
  lives, so every width price is small.
- **A harder shove is a cost to the reference**, not a plus: knock ×1.3
  alone cost ten lives, and a softer one (×0.5 alone) about three. A trait
  whose headline is a harder hit reads as a plus and measures as a price
  ([the roster log](../log/2026-09-25-the-roster.md) tells of one);
  the Steel arm keeps its knock and measures in band.
- **Fewer drops is a light price** (×0.85 alone, three lives), which is
  what Sapper pays for its blast.

The autopilot never misses a ball, so what it measures is the line held,
not a thumb's pace; `--human` has not been run on the traits.
