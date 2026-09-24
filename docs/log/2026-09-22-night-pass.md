---
kind: log
title: The night pass
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/config/sky.ts
  - src/render/shadowmap.ts
  - src/render/stage.ts
  - src/render/groundlight.ts
  - src/render/set/light.ts
---

# The night pass

The lane measured 12 of 255 at midnight and the same at sunrise, a third
of the temple's 40: a navy-black road with brown smudges on it and a
horde of silhouettes. The moon became the street's main light and the
dark hours came to read as an arc — 32, 30, 28, 34 into a morning of 68
([night luma](../measurements/night-luma.md),
[decision](../decisions/2026-09-22-night-is-a-colour.md)). The moon came
round to the lane's axis because a low key 25° off it laid the facades
over half the road; with the moon on the axis every body throws a long
crisp shadow down the lane at the player.

The "low quality" shadows turned out to be two faults hiding each other:
three's PCF rotated its taps by per-pixel noise, and the box was a fixed
56-unit square at 5.5 cm a texel on a phone. `render/shadowmap.ts` took a
fixed scouting pattern (nine scouts first, cut to five for 80 % fewer
taps at a 4 % miss) and `fitShadow` fitted the box to the view — lane-up,
texel-snapped, 2.4–2.7 cm on the Street — with `shadowSoft` moved to
world units ([decision](../decisions/2026-09-22-shadow-filter-fixed-and-fitted.md)).
That found the junction's shadow: a slab over the lower lane in every
midnight still, unnoticed while the moon was too weak to miss, so a set
box past the corridor's end is cut from the depth pass
([decision](../decisions/2026-09-22-the-junction-casts-nothing.md)).

The breach line's point light went — the bearer stood inside its red, a
maroon smear, and hiding it at every cleared board recompiled every
material — and was painted as a band in the road and a term on the bodies
([decision](../decisions/2026-09-22-the-breach-light-is-painted.md)).
The lamps' skirts were banded into two tones; stepping their cores drew
targets, so the cores stayed smooth. A second round the same day moved
every MOVING pool into the road — the balls', the drops', a fire's, the
Beacon's — joined and stepped by one rule with a smooth tail and a hot
core ([decision](../decisions/2026-09-22-ground-light-stepped-by-one-rule.md)),
and `SkyState.night` began gating a light that is not a lamp: a
blackout's ball had been lit at 12 %.

Review found three things: corner rays capped at `reach` clipped the
shadows under Tonight's dolly (the box is bounded by `fog.far` instead);
the red on the bodies came from above (from the line's side now); and the
temple's void floor needed `Stage.shadowFloor`. The blackout learned to
dim the moon and the fill by the root of its lamp scale; the blood moon
was re-toned under the brighter moon; the daytime frames went warm
key, sky-blue fill, saturated blue shadow (noon's lane 18 → 27 %
saturation).

A third round the same day: the bearer's own light
([bearer](../systems/render-bearer.md)), a ball lighting the set it
passes at 0.8 (1 out-lit the body in front of it), hit rings fading from
the balls ([ball](../systems/render-ball-and-vfx.md)), the temple's marble
and its polish, and the phone-freeze fixes
([log](2026-09-22-phone-freeze-pass.md)). `pre-night-pass` is the tag to
roll back to. The system is [light](../systems/render-light.md).
