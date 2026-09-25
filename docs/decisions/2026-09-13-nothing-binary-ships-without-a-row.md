---
kind: decision
title: Nothing binary ships without a row in ASSETS.md
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - ASSETS.md
---

# Nothing binary ships without a row in ASSETS.md

**Decision.** Every binary that is not the repo's own needs a row in
[ASSETS.md](../../ASSETS.md) — source or grant, licence, permitted use,
modification rights, attribution, checksum — BEFORE it is copied in. A release
gate, not paperwork.

**Why.** The project this one learned from had zombie models whose metadata
forbade redistribution and music whose provenance was never recorded: useful to
look at, impossible to ship. The only way to stop that recurring is to refuse
the copy until the row exists.

**Not taken.**
- Reference assets as placeholders (a placeholder that ships is an asset); a rights review at release.

**Consequences.** Everything on screen is procedural and every sound
synthesized; the portraits and posters are renders of this repo's own geometry
with a row per family, and each of the player's own tracks has a row.
