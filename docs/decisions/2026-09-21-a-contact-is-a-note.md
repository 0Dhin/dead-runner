---
kind: decision
title: A contact is a note
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/key.ts
  - src/audio/plan.ts
  - src/audio/synth.ts
  - src/config/audio.ts
  - test/audio.test.ts
---

# A contact is a note

**Decision.** A board is in a KEY — a root per place (`MUSIC.roots`: the
Street in D, the Park in F, the Lodge in A) and a scale per hour, minor
pentatonic while the lamps are on and major once they are off — and every
ball row's `tone` layers are `tuned`: quantized onto the key's nearest
note and moved a scale step per ZONE across the lane (`MUSIC.zones`), so
the lane is a keyboard and a rally is a melody the shield writes. A tuned
layer drops its jitter and its velocity pitch; the material under it (the
shield's ring, the concrete's knock) keeps both. A tuned `pings` picks the
scale's notes inside its band (the Frost's shatter is an arpeggio, the
multi's catch a chord); the chimes and the shell's taps land in key. THE
RALLY CLIMBS: `Sim.streak` — the one counter the HUD and the music share —
lifts every tuned note three degrees (a fifth in both pentatonics) then
five (an octave) at `SCORE.rally.tiers` clean catches, two chime notes say
so, and a lost ball drops it. A KILL IS A CHORD: every ball row voices its
kill with a tuned note of its own (`BallVoice.kill`).

**Why.** The second pass (2026-09-21) heard ten ball rows as ten pitched
pings that clashed in a tide. Pentatonic both ways is five notes that
never clash, so a tide of contacts landing together is a chord and never
a wrong note; a note out of tune is worse than one that repeats, which is
why a tuned layer gives up its jitter. The dawn as a change of mode is the
morning heard, not only seen. Rows keep their timbre — a sine, a
triangle, a square, glass, a sub — which is how ten balls stay ten and
all of them in tune.

**Not taken.** A rally counter of the planner's own — it was one, and the
HUD would have counted it a second time; the sim's `streak` is the one
number (2026-09-22). The score's lines are NOT quantized to this
pentatonic: a lullaby needs its sixth and raised seventh, so they sit on
exact semitones in their own registers.

**Consequences.** `keyFor` is computed every frame by the engine and
handed to the planner, the wakes, the bed and the shell's cues; a tuned
wake slides when the key changes. Held by `test/audio.test.ts` (every ball
row has a tuned note; the lift and the drop; the zones). Lives in
[systems/audio.md](../systems/audio.md).
