---
kind: decision
title: The tone map is Neutral, never filmic
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
  - src/config/render.ts
---

# The tone map is Neutral, never filmic

**Decision.** `renderer.toneMapping` is three's `NeutralToneMapping` at
`render.exposure`; no ACES, no grading.

**Why.** The set is painted, not rendered, and a filmic curve desaturates
toward grey — the opposite of a painted look. The cel material came from
the sibling kit without the tone map that goes with it, and under ACES
every warm hour came out brown: a 0xffb474 sunrise key at 3.6 read as
mud, the sodium pools with it, the horde's rot greens grey against them,
and the road's darks — where ACES has its steepest toe — lost their
shadow separation. It was not free the other way: ACES had been hiding
two things simply too bright (the backlight's radius, the lamps' ground
gain) and both came down with it.

**Not taken.** ACES (brown). A custom curve (the Neutral one is the
painted look's: it does not desaturate and it does not hide).

**Consequences.** Nothing may rely on the curve to hide an over-bright
light; the [ball test](../measurements/ball-test.md) reads the drawing
buffer after it. The character light is painted over the finished pixel
and never before the curve, whose shoulder undid it
([light](../systems/render-light.md)). Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
