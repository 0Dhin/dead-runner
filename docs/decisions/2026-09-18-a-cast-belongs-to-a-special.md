---
kind: decision
title: A sky cast belongs to a special, never to the date
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 
superseded-by: 
source:
  - src/config/sky.ts
  - src/render/sky.ts
  - src/config/night.ts
---

# A sky cast belongs to a special, never to the date

**Decision.** `sky.variants` are per-channel casts over the hour's light
(`castSky`), applied by how far on the lamps are, and a cast is a field
of a SPECIAL round (`CONFIG.specials[].sky`): a clear night is clear.

**Why.** For a day the cast was drawn per DATE for a whole night,
weighted, so everyone on the same date saw the same moon. A level you can
learn cannot also be a different colour each time you walk it, and the
daily went with the seeded route; a cast is now a thing you walked into
with your eyes open, said twice before it is played.

**Not taken.** The weighted daily roll. A red blood moon (the first cut
went red and the road went with it; red is the breach line's and the
eyes', so `blood` is WINE).

**Consequences.** The blackout's lamp scale is applied BEFORE the cast so
both agree about how dark it is; the ball test measures every cast like
any hour; the blood moon was re-toned under the brighter moon of
2026-09-22. Lives in [light](../systems/render-light.md).
