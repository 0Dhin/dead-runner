---
kind: log
title: The roadmap, as history — plan.md, 2026-09-13 to 2026-09-24
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - package.json
  - ASSETS.md
---

# The roadmap, as history

`plan.md` was the discovery plan, written before the first commit and
refined into `docs/brief.md`; its §8 was the build order for the app. It
is history, not an authority, and was removed on 2026-09-24 (`git show
c5dc464:plan.md` has it).

## What the plan said, and what happened

| The plan said | What happened | When |
|---|---|---|
| landscape | portrait, from the first commit | 09-13 |
| a fixed orthographic camera | ortho at 34°, then perspective, low, sliding and never turning | 09-16 |
| zombies never reach the paddle | the paddle is solid and the breach line is below it | 09-13 |
| a formation with telegraphed beats | no formation: every body owns its position, pace and commit | 09-13 |
| 8–24 live enemies | 96 live, streaming up to 600 a board | 09-18 |
| Rapier ragdolls, an M1.5 spike | never built; dismemberment is masks and a pool, a corpse a table of sprawls | 09-17/18 |
| sound placeholders with known rights | everything synthesized | 09-21 |
| the asset gate | held: the only binaries are renders of the repo's own geometry | throughout |
| a Capacitor wrapper, store builds | not built | — |
| hand-authored vs roguelite | both, in order: a daily route, campaigns as tables, a roguelike layer over them | 09-15 → 24 |
| the business model | free with one purchase; the seam only | 09-22 |

## §8 — the v3 app, in the order it shipped

| Phase | Shipped | Commit |
|---|---|---|
| P1 tokens and the kit, P2 the shell, P3 the start menu | 09-14 | `b7e1d09` |
| P4 the night, P5 its screens | 09-15 | `5c40c82` |
| P6 the profile | 09-15 | `b43eb6a` |
| P7 between-night screens | 09-15 | `3dd66c5` |
| P7b a night left and come back to, P7c the collection's pages | 09-17 | `434a101` |
| P8 the places | the Park 09-18 (`b291cc4`), the Last Lodge 09-22 (`72a64b6`); the Car Park, the Underpass and the Rooftop never built | |
| P9 the content tables | paddles 09-15, balls 09-16, survivors 09-18, four balls 09-20, ten shields 09-22, the marks 09-24 | |

Gone since: W20 Practice (with the daily route), the daily itself (it
seeds the title's eyes and the day's kit), and W16's histogram (the Lodge's
standings took its place). What came after §8 is the [log](./), a note
per pass.
