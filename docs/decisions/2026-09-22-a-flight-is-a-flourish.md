---
kind: decision
title: A flight is a flourish, not a drone
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/audio/wake.ts
  - src/audio/audio.ts
  - src/audio/plan.ts
  - src/config/audio.ts
  - test/audio.test.ts
---

# A flight is a flourish, not a drone

**Decision.** A wake's BODY swells after every launch and contact over
`mix.wake.attack` (so the hit's own transient is heard first) and falls
back over the row's `tail` to `rest` of itself (`WakeDef`): a held tone
rests near silence (the Frost and the Arc at 0), a fire or a rolling
rumble keeps a floor because it does not go out between hits. What TICKS
— the Frost's GLINTS (tuned sine pings on the key's notes), the Arc's
SNAPS (its own pops) — is heard all through, thicker after a hit. Over
it, a level the engine sets per frame: quieter up the lane (`far`),
fuller coming at the shield and thinner going away (`approach`,
`recede`), only the ball nearest the shield in full (`others`), and the
wakes stepping back as a rally runs long (`fatigue`). THE ARC'S CHAIN IS
A RUN: hop `n` a scale step over the last and `mix.arcStep` after it,
folded only against its own hop. A CONTACT HAS A HAND IN IT
(`mix.contact`): a row that answers force is heard through a lowpass from
`soft` at a crawl to `hard` at the cap, every secondary layer at its own
level within ±`vary`, and a WALL takes the ball's pace as its force
(`wallTrim` keeping the walls where the old constant had them).

**Why.** The eighth pass (2026-09-22): "the arc ball and the frost ball
sound good but it is too constant". Five rows HELD a tone for as long as
the ball flew — the Frost a beating pair at 2.6 kHz, where the ear is
sharpest, the Arc a sawtooth buzz whose level barely followed speed, the
Lantern, the Comet and the Rift a hum — and a rally is a minute: the
pad's mistake again. A chain's hops were emitted on one tick and folded
to one zap. A wall's force was the hit's normal over the cap, a constant.
Measured on the sheet with a contact every 0.9 s, the Frost's flight is
5.7 dB under what it was and the Arc's 6.4, both near silence between hits.

**Not taken.** Cutting the wakes outright (a fire that stops between hits
is not a fire); a drone quieter (still a drone).

**Consequences.** `kick` in the engine stamps each ball's last contact —
the first cut stamped it AHEAD of the clock and crashed the game
([a sound never stops the game](2026-09-22-a-sound-never-stops-the-game.md)).
The sheet's wake tiles are struck every 0.9 s, since a held tile is a
sound the game no longer plays. Held by `test/audio.test.ts` (a held tone
rests ≤ 0.2; the chain's degrees; a soft hit duller). Lives in
[systems/audio.md](../systems/audio.md).
