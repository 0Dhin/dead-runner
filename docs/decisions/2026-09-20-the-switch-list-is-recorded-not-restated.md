---
kind: decision
title: The switch list is recorded, not restated
status: accepted
updated: 2026-09-24
decided: 2026-09-20
source:
  - src/app/params.ts
  - test/params.test.ts
---

# The switch list is recorded, not restated

**Decision.** Every URL switch is read in `app/params.ts` through one of
four helpers, each taking `SHAPES` or `SHOWS`, so a switch says whether
it shapes the run AS IT IS READ and `shaped()` is the set of those that
fired. A shaped run is not written down, not read back, banks nothing and
is never sent to the standings; `?keep` writes one down anyway. And
`window.__zb` is the dev server's alone.

**Why.** `shaped()` was a hand-written fifteen-term `||` a hundred lines
below the parsing, in a module no test could import because it booted a
renderer: a list you must remember to update twice will be wrong
eventually, and it was — `?node=6` on the live site plus one cleared
board was a dawn, which opened the next difficulty, the next place, three
contracts and every `deepest` feat (2026-09-18). `__zb.play(place, tier)`
was the same hole through a second door, and it shipped.

**Not taken.** Reading `location` inside the module (untestable);
compiling the run switches out (they are harmless once a shaped run banks
nothing, and the harnesses need them on the built game).

**Consequences.** `readParams` takes a query string, so `test/params.test.ts`
walks the published list; the picture switches (`?hour=`, `?pitch=`,
`?far=`, `?quality=`), `?layout` alone, `?node=0`, `?keep` and `?free`
shape nothing and say so; `bankNight`, `persist`, `restoreNight`,
`noteDone`, a find's keep and a walk's bank all ask `P.kept()`. Lives in
[params-and-dev](../systems/params-and-dev.md).
