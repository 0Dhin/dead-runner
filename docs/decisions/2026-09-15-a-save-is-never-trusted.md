---
kind: decision
title: A save is never trusted, its version is not salvaged, and what is keyed by node id falls away
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/meta/profile.ts
  - src/meta/salvage.ts
---

# A save is never trusted, its version is not salvaged, and what is keyed by node id falls away

**Decision.** A profile is read field by field and is always valid; a saved
run is refused whole. A version that is not a real count reads as this
build's, so no migration runs on a guess; what is keyed by node id falls away
on a reshape. Lives in [profile-and-save](../systems/profile-and-save.md).

**Why.** A save comes back from an older build, a hand edit or half a write;
`NaN` passes `typeof`, and `v in table` walks the prototype. Read with
`count(v, 0)`, a corrupt version became zero and the destructive v1 → v2
migration cost the Park, every tier past Easy and every watch. An old path
still walks a legal route through a reshaped graph, so only a version catches
that the ids mean new levels.

**Not taken.**
- Parsing all-or-nothing (a fresh profile for a returning player); salvaging a run.
- Guessing the shape from the fields present; migrating old node bits by position.

**Consequences.** A bitwise OR is folded `>>> 0`, or bit 31 salvages to zero;
`test/profile.test.ts` throws a hundred mangled saves at it.
