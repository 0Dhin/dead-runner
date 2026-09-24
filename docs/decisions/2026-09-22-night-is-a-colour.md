---
kind: decision
title: Night is a colour, not darkness, and the moon carries it
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/config/sky.ts
  - src/render/set/scenery.ts
---

# Night is a colour, not darkness, and the moon carries it

**Decision.** `NIGHT_LOOK`: the moon is the street's main light — 5.0, a
cool blue, on the lane's axis (352°, 356° in the small hours) — over a
fill lifted to 0.85 in a bluer sky, so the lane sits at a moonlit
mid-dark blue with the sodium pools warm against it; the murk at the far
end stays black. The day went warm the same day: a golden key over a
sky-blue fill and saturated blue shadows, the SUN carrying the frame.

**Why.** The lane measured 12 of 255 at midnight and the same at sunrise,
a third of the temple's 40 with a third of its spread — a navy-black
road with brown smudges and a horde of silhouettes. Every daytime frame
measured 11–18 % saturation, each colour a grey with a lean, because the
Street's asphalt is a blue-grey that pulls warm light back to grey. With
the moon carrying the night every body throws a long crisp shadow down
the lane at the player — the creepiest thing in the picture, and free
([night luma](../measurements/night-luma.md)).

**Not taken.** A warmer road (the asphalt's blue-grey is on purpose). A
brighter murk (the dark is the reveal at the ceiling, not across the
lane). A lamps-only blackout (a moonlit street made "the ball is the only
light you have" false — the blackout dims the key and fill by the root
of its lamp scale).

**Consequences.** The blood moon keeps more of the moon's blue and less
of its strength; the junction had to stop casting; the bearer needed a
light of his own. Lives in [light](../systems/render-light.md).
