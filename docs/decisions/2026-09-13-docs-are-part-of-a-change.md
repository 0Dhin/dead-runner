---
kind: decision
title: Docs are part of a change, and the docs are a vault of typed notes a script checks
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - docs/Home.md
  - scripts/docs.ts
---

# Docs are part of a change, and the docs are a vault of typed notes a script checks

**Decision.** A change is not done until its notes are true. The docs are a
vault of six typed notes with frontmatter, caps and relative links, and `npm
run docs:check` fails a dead link, a missing source or property, or an
over-long note. No changelog. Lives in [Home](../Home.md).

**Why.** A repo whose docs lag its code teaches the next reader the wrong thing
with confidence. `CLAUDE.md` had reached 3,384 lines and the architecture note
5,090, each bullet a rule, its history and its numbers in one paragraph, and
nothing could say which claim was stale. A typed note has one job, a cap forces
a split, and `source:` makes staleness a list.

**Not taken.**
- A CHANGELOG (a second, unordered copy of git); docs written at release time.
- Wikilinks (GitHub and the checker cannot resolve them); a docs site generator.
- Keeping the monoliths beside the notes (two homes for one fact; they are in git).
