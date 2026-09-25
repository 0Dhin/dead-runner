---
kind: log
title: The painterly pass, the road pass, and the street breathes
status: current
updated: 2026-09-24
date: 2026-09-17
source:
  - src/render/cel.ts
  - src/render/set/ground.ts
  - src/render/set/life.ts
  - src/render/set/props.ts
---

# The painterly pass, the road pass, and the street breathes (2026-09-17)

`a82a542` and `ee92d3a`.

- **The shade took a hue**: the toon ramp's dark end pulls toward the
  hour's shadow colour, and everything cel-lit grounds over its last
  half-unit ([decision](../decisions/2026-09-14-tone-map-is-neutral.md)).
- **The road reads as driven.** A streak grain, crisper grit at 512
  texels (256 magnified to mush in the near field), darker tracks and
  gutters, worn dashes; then TWO MAPS, a composed macro layer over the
  grit tile, because a tile was judged twice and lost twice — it can carry
  texture, never composition. Tar hairlines and repaving patches were
  tried as props and cut ([decision](../decisions/2026-09-13-a-scene-changes-the-set-never-the-game.md)).
- **The street breathes** (`render/set/life.ts`): rats, bats, steam, two
  lit windows. A gutter rat played to sandbags, so the rats run the inner
  pavement edge of the far half.

Systems: [light](../systems/render-light.md), [the set](../systems/render-set.md).
