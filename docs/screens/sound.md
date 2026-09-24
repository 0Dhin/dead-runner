---
kind: screen
title: Sound — W21c
status: current
updated: 2026-09-24
figma: W21c
source:
  - src/ui/screens/between.ts
  - src/meta/settings.ts
  - src/config/audio.ts
---

# Sound

A page off [Settings](settings.md) (`soundPage`, *Settings* back, the tab
bar live): a LEVEL PER BUS, and the one choice about the music that is not
a level.

**Top to bottom.**
- *Music*: a Segmented *Off · Quiet · Normal · Loud* (`LEVELS`; the gain
  behind each name is `CONFIG.audio.mix.levels`), and a Toggle *On the
  road* (*Plays under the board, quieter. Off, it waits between boards.*);
  a footnote naming the track playing (*Playing track 2.*) or *Ducks under
  a breach, a blast, a lost life.*
- *Effects*: the same four, *The shield, the ball, the horde.*
- *The street*: *The wind, what is still coming, a music box now and then.*
- *Interface*: *Taps, pages, the tally.*

**What a tap does.** Every choice → `onSettings(next, stackOf(here))`:
saved, applied live to the buses (`mix.levels`), the stack rebuilt in place.
The music is quiet and between boards by default.

**Kit.** Segmented, Row (toggle), Group, Section header, Footnote.

**Rules.** the levels, the buses and the duck are [the audio's](../systems/audio.md) ·
[Settings is a router](../decisions/2026-09-21-settings-is-a-router.md).

**Replaced** a three-way *Sound* Segmented on the Game page, the day the
music arrived (2026-09-21, [log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md)).
