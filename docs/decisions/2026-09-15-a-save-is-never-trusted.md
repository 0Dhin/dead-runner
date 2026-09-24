---
kind: decision
title: A save is never trusted
status: accepted
updated: 2026-09-24
decided: 2026-09-15
source:
  - src/meta/profile.ts
  - src/meta/salvage.ts
  - src/meta/run.ts
---

# A save is never trusted

**Decision.** `read(unknown)` always returns a valid Profile, validating
and SALVAGING field by field — never throwing, never null — so one corrupt
number costs one number and not the collection behind it; a keyed table
is rebuilt at today's keys and a band array at today's length. The saved
RUN is read the same way but REFUSED WHOLE where a field it cannot do
without is wrong, because a night with an unknown number of lives is not
a night and the loss is bounded to one unfinished night.

**Why.** A save comes back off a player's disk: from an older build, a
newer one rolled back, a hand edit, or half a write a killed tab left.
`NaN` and `Infinity` pass `typeof v === 'number'` and poison every sum
they reach; `v in table` walks the prototype chain and hands the sim a
Function for a paddle row; a list with one bad entry must lose the entry,
not the list.

**Not taken.** Parsing all-or-nothing (a parse error would be a fresh
profile — the one thing the profile must not do to a returning player);
salvaging the run field by field (a night salvaged into somebody else's
night is worse than no night).

**Consequences.** `meta/salvage.ts` is the one set of checks both saves
read with; `test/profile.test.ts` throws a hundred mangled saves at it;
the version is for RENAMES, not validation
([the version is not salvaged](2026-09-18-the-version-is-not-salvaged.md)).
Lives in [profile-and-save](../systems/profile-and-save.md).
