---
kind: decision
title: Docs are part of a change, and there are no changelogs
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes: 
superseded-by: 
source:
  - package.json
  - scripts/docs.ts
---

# Docs are part of a change, and there are no changelogs

**Decision.** A change is not done until the notes that describe what it
changed are true again: the player's README for controls, a
[system](../systems/) note when a module or invariant changes, a
[decision](../decisions/) when a choice does, a
[measurement](../measurements/) when a number does. No changelog: history
is a dated [log](../log/) note, and `git log` is the record.

**Why.** Comments explain WHY — tuning history, the constraint a rule
works around — and a repo whose docs lag its code teaches the next reader
the wrong thing with confidence. A changelog is a second, unordered copy
of what git already holds.

**Not taken.** A CHANGELOG.md; docs written at release time.

**Consequences.** Since 2026-09-24 the docs are a vault of typed notes
(`docs/Home.md`) with a checker (`npm run docs:check`, `scripts/docs.ts`)
that fails a dead link, a missing `source` path or a note over its cap
and reports notes whose sources changed after their `updated` date —
stale is a list, not a feeling. `CLAUDE.md` stays the constitution and
points here.
