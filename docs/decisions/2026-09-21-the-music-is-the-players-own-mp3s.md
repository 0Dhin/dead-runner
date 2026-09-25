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
  - src/meta/settings.ts
---

# The music is the player's own MP3s, found by the build, on a level per bus

**Decision.** `src/audio/music/track-N.mp3` is found by one glob and streamed
on two crossfading decks behind media-element sources, on a bus of its own,
quieter on the road; the unlock blesses both decks. Sound is a level per bus;
the music opens quiet, between boards. Lives in [audio](../systems/audio.md).

**Why.** The user has tracks of their own; the game's own music stays events.
Decoding a five-minute track holds fifty megabytes of floats on a phone. A media
element starts only inside a gesture, per element on iOS. The duck and the
road's share fought on one param and the duck lost. A crossfade waiting on
`ended` stalled, because an MP3's duration is an estimate.

**Not taken.**
- Decoding tracks whole; one three-way sound switch (kept only as the salvage default).

**Consequences.** Every track needs a row in `ASSETS.md`; the score yields to
a playing track.
