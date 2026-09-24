---
kind: decision
title: The music is the player's own MP3s, found by the build, on a level per bus
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/music.ts
  - src/audio/music/README.md
  - src/audio/audio.ts
  - src/meta/settings.ts
  - src/config/audio.ts
  - ASSETS.md
---

# The music is the player's own MP3s, found by the build, on a level per bus

**Decision.** `src/audio/music/track-N.mp3`, found by one
`import.meta.glob` (the portraits' pattern), sorted by N, played in order
on a loop with a crossfade of `mix.music.fade` between TWO DECKS — an
`<audio>` element each behind a `MediaElementAudioSourceNode`, streamed —
on a bus of its own into the master through the limiter, ducked with the
air, quieter on the road (`mix.music.inPlay`) on a node of its own
(`musicIn`). The engine's unlock BLESSES both decks on a generated instant
of silence. Every track needs a row in `ASSETS.md`. The one three-way
`sound` switch became a LEVEL PER BUS (`Settings.effects / air / music /
shell`: off · quiet · normal · loud, `mix.levels`, loud over unity with the
limiter as the ceiling) plus `musicInPlay`; the music opens QUIET and
BETWEEN BOARDS by default.

**Why.** The user has tracks of their own (Suno); the game's own music
stays events ([silence is the default](2026-09-21-silence-is-the-default-and-music-is-an-event.md)).
`decodeAudioData` would hold a five-minute track as fifty megabytes of
floats on a phone. A media element may only start inside a gesture, and
on iOS that is per element — hence the blessing. The duck and the road's
share on one param fought and the duck lost — hence `musicIn`. A
crossfade waiting on `ended` stalled after one crossover, because an
MP3's duration is an estimate and the fade-out pauses the old deck a hair
early — so a crossfade is a span of time. Under the game, not over it:
the road is the sounds', and a player who wants the music there turns
it on (2026-09-21, `a81db18`).

**Not taken.** One `sound` switch (kept only as the salvage default the
four levels read once); decoding tracks whole; a wait on `ended`.

**Consequences.** The first binary in the repo that is not the repo's own,
and the release gate for it is `ASSETS.md`'s row; a hidden page pauses the
decks as well as the context; the score yields to a playing track and the
air stands down between boards ([decision](2026-09-21-the-air-stands-down-between-boards.md)).
Lives in [systems/audio.md](../systems/audio.md) and
[screens/sound.md](../screens/sound.md).
