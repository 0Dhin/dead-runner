---
kind: decision
title: A perk is a footprint glyph, never a photograph
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 
superseded-by: 
source:
  - src/ui/screens/loadout.ts
  - src/config/perks.ts
---

# A perk is a footprint glyph, never a photograph

**Decision.** Every surface that names a perk leads with `perkGlyph` —
one of three CSS glyphs for its footprint (shield · ball · night) — and
the studio has no perk sitter.

**Why.** A perk writes a bag of numbers; there is no object to
photograph, and a picture of nothing would be an icon pretending to be
one. The footprint is what a perk is: where its numbers land.

**Not taken.** An icon per row (twenty-odd drawings for fifteen floats).
A portrait of the thing the perk lands on (that thing has its own).

**Consequences.** A new perk costs no art. Lives in [the studio and the
art](../systems/studio-and-art.md).
