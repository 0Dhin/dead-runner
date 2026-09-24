---
kind: decision
title: The shade has a hue, and everything cel-lit grounds
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/render/cel.ts
  - src/config/scenes.ts
---

# The shade has a hue, and everything cel-lit grounds

**Decision.** The toon ramp's dark end pulls toward the hour's own shadow
colour (`SkyDef.shadow`, hue only) and blends to white at the lit end,
on every cel thing at once; and everything cel-lit darkens toward that
hue over its last half-unit above the ground (`set.grounding`).

**Why.** Warm light, cool shadow — the Breath of the Wild move — is what
makes a painted world read as lit rather than tinted, and the sky table
already carried the colour. The grounding is painted contact occlusion,
free, on a road with no SSAO.

**Not taken.** A grey lift of the shade (flat). SSAO (a post pass). The
lamp and glow bounce terms through the same ramp (a lamp shaded blue).

**Consequences.** The character light of 2026-09-23 builds on it
([bodies](../systems/render-bodies.md)); the studio turns the grounding
off, having no road. Lives in [light](../systems/render-light.md).
