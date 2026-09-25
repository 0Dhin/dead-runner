---
kind: screen
title: Sound — W21c
status: current
updated: 2026-09-24
verified: 98bdd6d278
figma: W21c
source:
  - src/ui/screens/between.ts#soundPage
  - src/meta/settings.ts
---

# Sound

A page off [Settings](settings.md) (`soundPage`): a LEVEL PER BUS, and the
one choice about the music that is not a level.

**Top to bottom.**
- *Music*: *Off · Quiet · Normal · Loud*, and a Toggle *On the road*
  (*Plays under the board, quieter. Off, it waits between boards.*); a
  footnote naming the track playing.
- *Effects*, *The street*, *Interface*: the same four levels each.

**What a tap does.** Every choice → `onSettings`: saved, applied live to
the buses (`mix.levels`), the stack rebuilt in place. The music is quiet
and between boards by default.

**Kit.** Segmented, Row, Group, Section header, Footnote.

**Rules.** the buses and the duck are [the audio's](../systems/audio.md).
