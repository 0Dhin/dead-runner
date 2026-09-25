---
kind: decision
title: The set is painted — a Neutral tone map, a shade with a hue, and no post pass
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes:
superseded-by:
source:
  - src/render/stage.ts
  - src/render/cel.ts
---

# The set is painted — a Neutral tone map, a shade with a hue, and no post pass

**Decision.** Three's Neutral tone map; a toon shade pulled toward the hour's
shadow hue, with painted contact darkening; one draw of the scene, with no
bloom, SSAO, grading, outlines or heat haze. Lives in
[light](../systems/render-light.md).

**Why.** A filmic curve desaturates toward grey, the opposite of a painted
look: under ACES every warm hour came out brown. Warm light and cool shadow is
what makes a painted world read as lit. A post pass is another full screen read
and written, the first thing a phone feels.

**Not taken.**
- ACES (brown, and it hid two lights that were simply too bright); a custom curve.
- A grey lift of the shade (flat); the lamp and glow terms through the hued ramp (a blue lamp).
- Bloom on the balls, SSAO, outlines, heat haze (post, all of them).

**Consequences.** Nothing may rely on the curve to hide an over-bright light;
the [ball test](../measurements/ball-test.md) reads after it.
