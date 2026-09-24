---
kind: decision
title: The version is not salvaged
status: accepted
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/meta/profile.ts
  - test/profile.test.ts
---

# The version is not salvaged

**Decision.** A profile's `v` is read three ways and each answer is the
safe one: ABSENT is v0 (what a save from before there was a profile looks
like), a real count is itself, and ANYTHING ELSE — `"2"`, `null`, `true`,
`−1` — is read as THIS build's version, so no migration runs and the
salvage pass keeps every field it understands. A saved run's version is
compared exactly and another version's is dropped, never migrated.

**Why.** The version was read with `count(v, 0)`, which turns anything
that is not a finite non-negative number into ZERO — harmless while the
only migration was additive, destructive the day v1 → v2 landed, because
that one REPLACES `cleared` and empties `held`: a corrupt `v` then cost
the player the Park, every difficulty past Easy, every watch the Relief
had earned and the lifetime best. One corrupt field costing three
collections is the exact thing the profile exists to prevent. A run
lives a day or two, so a mismatch costs one unfinished night.

**Not taken.** Guessing the shape from the fields present (refusing to
guess is what keeps the damage to the one field that was corrupt).

**Consequences.** Migrations run only from a version we KNOW, in order;
a save from the future falls through to salvage; `test/profile.test.ts`
holds that a corrupt version runs no destructive migration
([profile-and-save](../systems/profile-and-save.md)).
