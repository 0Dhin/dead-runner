---
kind: decision
title: A sound never stops the game
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/audio/audio.ts
  - src/audio/synth.ts
---

# A sound never stops the game

**Decision.** Presentation may fail and never take the game with it:
`flourish()` clamps, every source starts through `startAt`/`stopAt`, a
scheduling loop is bounded, and every entry point of the engine is `guarded`.
Lives in [audio](../systems/audio.md).

**Why.** A crash in play: a contact is stamped `mix.lookahead` ahead of the
clock, so for a frame after every hit the flourish read a negative time, and a
loop counted backwards until a source started at a negative time and THREW, up
through the frame loop onto the fatal screen. The sheet could not see it.

**Not taken.**
- Catching only that one throw (the next is elsewhere); a try around the frame loop (the sim would tick on silently).

**Consequences.** Every future source starts through `startAt` and every
scheduling loop is bounded.
