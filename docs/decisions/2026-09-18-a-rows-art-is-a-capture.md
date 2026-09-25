---
kind: decision
title: A row's art is a photograph in the game's own renderer, one frame per family, each sitter shot as the player knows it
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 2026-09-18-shields-not-photographed.md
superseded-by:
source:
  - src/studio/studio.ts
  - src/studio/subjects.ts
---

# A row's art is a photograph in the game's own renderer, one frame per family, each sitter shot as the player knows it

**Decision.** A row is photographed by `npm run studio` in the game's own
renderer and ships as WebP with alpha, one frame per family: a survivor from
behind with no shield or pack, a shield turned to the lens, a pack unturned. A
perk is a glyph. Lives in [studio and art](../systems/studio-and-art.md).

**Why.** A row is not on screen while you read about it, and CSS lied: six
boxes could not say which body, four ball tiles were one orb in four hues, a
shield of seventeen boxes in perspective is a second renderer. Scale is
information: the brute fills 85 % of its frame, the walker 63 %. A player
knows a survivor's back, and a shelf wants a shield's face. WebP keeps alpha
LOSSLESS, so the edge is bit-exact at a seventh of PNG's bytes.

**Not taken.**
- A purpose-built portrait rig (drift); one frame for everything (a ball would be a dot).
- A fallback silhouette for a missing file (a hole would ship quietly).
- PNG; quality 1 (not lossless, and bigger); a front three-quarter survivor.
- An icon per perk; a numeral for a pack's tier.

**Consequences.** A frame moving re-shoots its family; a new row is a new
portrait for the price of the command.
