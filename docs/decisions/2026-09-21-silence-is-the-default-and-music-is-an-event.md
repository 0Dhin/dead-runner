---
kind: decision
title: Silence is the default, and music is an event
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/score.ts
  - src/audio/beds.ts
---

# Silence is the default, and music is an event

**Decision.** No bed of music, in play or out of it. The game's own
musical things are events: a struck chime for a find and a contract done
(`UI.find`, `UI.done`), the score's sparse cues on a live board (a phrase
every half-minute or so, never a loop — [the score](2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md)),
and the endings on the score's instruments ([the finale](2026-09-22-a-board-ends-in-the-voice-it-was-played-in.md)).
Between boards the only music is the player's own tracks.

**Why.** Sound here is information — a ball about to be lost, a body at
the line, planks going — and a bed competes for the same channel. Breath
of the Wild's field is silence with a few notes in it; its piano behaves
as a sound effect. The seventh pass measured the other way round: four
held tonal beds under every second of a board were what a listen called
"not pleasant", and a random walk on a scale has no tune.

**Not taken.** A bed of music — [rejected](2026-09-21-a-bed-of-music.md).
Held tonal airs (a pad, a hum, crickets, a shimmer, a field piano) — built
in the sixth pass and cut in the seventh
([superseded](2026-09-21-the-air-is-in-key.md)).

**Consequences.** The air is mostly silence and stands down between
boards ([decision](2026-09-21-the-air-stands-down-between-boards.md));
the score's conductor schedules nothing under a screen or while a track
plays; the shell's sounds are the Sheikah slate's manner — glassy, short,
pitched, reverberant. Lives in [systems/audio-score-and-air.md](../systems/audio-score-and-air.md).
