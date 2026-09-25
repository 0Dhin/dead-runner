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
---

# The night pass (2026-09-22)

`b20a49f`, then `6079f1f`; `pre-night-pass` is the tag to roll back to.

- **Night became a colour.** The lane measured 12 of 255 at midnight and
  at sunrise, a third of the temple's: a navy-black road with a horde of
  silhouettes. The moon became the street's main light, on the lane's axis
  because a low key 25° off it laid the facades over half the road
  ([night luma](../measurements/night-luma.md),
  [decision](../decisions/2026-09-22-night-is-a-colour.md)).
- **The shadows' "low quality" was two faults hiding each other**: three's
  PCF rotating its taps by per-pixel noise, and a fixed 56-unit box at
  5.5 cm a texel on a phone. A fixed scouting pattern and a box fitted to
  the view ([decision](../decisions/2026-09-14-the-key-has-a-real-shadow-map.md)).
  That found the junction's shadow, a slab over the lower lane in every
  midnight still, unnoticed while the moon was too weak
  ([decision](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md)).
- **The breach line's point light went** — the bearer stood inside its
  red, a maroon smear — and was painted
  ([decision](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md)). The
  lamps' skirts were banded (stepped cores drew targets), and then every
  MOVING pool went into the road under one rule
  ([decision](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md));
  a blackout's ball had been lit at 12 %.
- **Review found three things**: corner rays capped at `reach` clipped the
  shadows under Tonight's dolly, the red on the bodies came from above, and
  the temple's void floor needed `Stage.shadowFloor`. The blackout and the
  blood moon were re-toned under the brighter moon; the day went warm key,
  sky-blue fill (noon's lane 18 → 27 % saturation).
- **A third round** (`6079f1f`): the bearer's own light, a ball lighting
  the set at 0.8 (1 out-lit the body in front of it), rings where they are
  read, the temple's marble, and the [phone's freezes](2026-09-22-phone-freeze-pass.md).

System: [light](../systems/render-light.md).
