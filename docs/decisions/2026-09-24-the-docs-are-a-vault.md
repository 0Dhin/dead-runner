---
kind: decision
title: The docs are an Obsidian vault of typed notes, checked by a script
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes: 
superseded-by: 
source:
  - docs/Home.md
  - scripts/docs.ts
  - .obsidian/app.json
---

# The docs are an Obsidian vault of typed notes, checked by a script

**Decided.** The repo root is an Obsidian vault. Under `docs/` a note is one
of six kinds — system, decision, screen, instrument, measurement, log — each
with frontmatter (`kind`, `title`, `status`, `updated`, `source:`) and a
line cap, linked by relative Markdown links, never wikilinks. `CLAUDE.md`
is the constitution: the commands, one line per invariant, each linked to
the system note that holds the whole rule. `npm run docs:check` fails a
dead link, a `source:` path that is gone, a missing property and a note
over its cap, and reports notes whose sources were committed after their
`updated`; it runs inside `npm run check`. The module canvas is generated
from the import graph (`npm run docs:canvas`).

**Why.** `CLAUDE.md` had reached 3,384 lines and `docs/architecture.md`
5,090, each bullet a rule, its history and its numbers in one paragraph.
Nothing could say which claim was stale, and the carve found dozens that
were (the [log](../log/2026-09-24-the-docs-vault.md) lists them). A typed
note has one job, a cap forces a split, `source:` makes staleness a list,
and Obsidian's graph and canvases make the shape visible.

**Not taken.** Wikilinks (GitHub and the checker cannot resolve them; the
vault is set to Markdown links). A docs site generator (a second build for
a repo of one reader). One decision file per pass with many decisions in it
(a decision is superseded one at a time, so it is one file). Keeping the
monoliths as "sources" beside the notes (two homes for one fact; they are
in git history — `git show c5dc464:docs/architecture.md`).

**Builds on** [docs are part of a change](2026-09-13-docs-are-part-of-a-change.md):
the rule that a change touches its notes stands; this is the shape the
notes take so that the rule can be checked.
