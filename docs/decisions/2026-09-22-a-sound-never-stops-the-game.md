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
  - src/audio/wake.ts
  - test/audio.test.ts
---

# A sound never stops the game

**Decision.** Presentation may fail; it may not take the game with it.
Four guards, each enough alone: `flourish()` clamps its input (pure,
tested at negative, zero, NaN and infinite times); every source in the
engine starts and stops through `startAt`/`stopAt`, which turn a bad time
into now and a bad offset into zero; the pop and glint loops schedule at
most `MAX_TICKS` a frame; and the engine's facade is `guarded` — every
entry point in a try, a failure skipped and said once in the console, the
board playing on in whatever sound is left.

**Why.** A crash in play: "Failed to execute 'start' on
'AudioBufferSourceNode'". The eighth pass's flourish read seconds since
the ball's last contact, and a contact is stamped `mix.lookahead` AHEAD of
the clock, so for a frame after every hit it was negative — a negative
envelope, a negative rate of pops and glints, and a loop that counted
backwards in time until a source was started at a negative time, which
THROWS. Nothing caught it before the frame loop, and the fatal screen
came up over a working game, on the Arc and the Frost. The sheet could
not see it: its wake tiles never ask for a time before a contact.

**Not taken.** Catching only the one throw (the next one is somewhere
else); a try around the frame loop (the sim would tick on with the sound
gone and nobody told).

**Consequences.** Every future source in `src/audio/` starts through
`startAt`; every loop that schedules is bounded. Lives in
[systems/audio.md](../systems/audio.md).
