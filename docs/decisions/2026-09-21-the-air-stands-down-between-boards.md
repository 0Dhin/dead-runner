---
kind: decision
title: The air is the board's — between boards it stands down
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/audio.ts
  - src/main.ts
  - test/audio.test.ts
---

# The air is the board's — between boards it stands down

**Decision.** Under a screen over the street the air plays at
`mix.menus` (0.1) of itself — felt behind the glass, not heard — and under
the title not at all; on the road at `mix.air` (0.5). The score schedules
nothing while a track of the player's plays. Nothing tonal in the air (the
whistle, the score) may sit over the murmur, the one layer that is
information.

**Why.** The listen after the sixth pass heard the new air "playing when
it shouldn't, in the menus, when the regular music is playing", and
slightly loud on the road. `mix.menus` was 0.4, right for WEATHER behind a
screen and wrong for MUSIC: between boards the player's own track is
playing in a key of its own, and two tonal beds in two keys is the one
thing that cannot be mixed. So the air steps aside for the music exactly
as the music steps aside for the board (`mix.music.inPlay`). What the
loudness taught: tuned content carries further than noise at the same
level — the pad measured 6 dB under the drone it replaced and was heard
as louder — so a tonal air cannot inherit the levels of the noisy one it
replaces.

**Not taken.** Turning the air off under a screen (the street is still
seen through the scrim, and a trace of it belongs there); keeping the air
up and ducking the music (the wrong one yields).

**Consequences.** `test/audio.test.ts` holds `mix.menus` ≤ 0.15 and under
`mix.music.inPlay`, `mix.air` over three times it, and every whistle and
score under its place's murmur; `scripts/smoke.mjs` reads the engine's
`air` on the road and under a screen. Lives in
[systems/audio-score-and-air.md](../systems/audio-score-and-air.md).
