---
kind: decision
title: Nothing in flight is static
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/wake.ts
  - src/config/audio.ts
  - src/studio/sounds.ts
  - test/audio.test.ts
---

# Nothing in flight is static

**Decision.** A wake's noise is brown or lowpassed under 500 Hz — a roar,
a rumble, a breath. Fire is POPS (`WakePops`: short bandpassed bursts at
an uneven rate that rises with speed, over a low roar). Glass and lanterns
are TUNED shimmers (`WakeTone.tuned` with a `detune` pair that beats and
stays a pair). The Standard is SILENT in flight: the contacts are its
sound. Every slow modulator is baked slow noise (`bake.wobble`), never a
biquad at 8–14 Hz, which leaks hiss into the thing it modulates.

**Why.** The third pass (2026-09-21, after the second listen): "ember in
flight, frost in flight, standard in flight, wildfire in flight, park
buzz, park rustle" were every steady filtered noise in the table — the
Standard a bandpassed white, the Frost a highpassed white, the Ember and
the Wildfire bandpassed pinks — and every one was heard as static,
because a filtered noise held still is static whatever it is called. A
crackle is impulses, never a hiss. The sheet had also played every bed
layer at full and been heard as a wall the game never plays: the sheet
renders a bed at `mix.air × gain` now — the sheet is the mix.

**Not taken.** A held tone as a wake's body — kept for a day and undone by
[a flight is a flourish](2026-09-22-a-flight-is-a-flourish.md), which
rests a held tone near silence between contacts.

**Consequences.** `test/audio.test.ts` holds a wake's noise brown or under
500 Hz and its gain under 0.3; the sheet's `static` holds every held row
under 0.2. `audio/wake.ts` is one module the engine and the sheet share,
so what is measured is what plays. Lives in [systems/audio.md](../systems/audio.md).
