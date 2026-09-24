---
kind: decision
title: A board ends in the voice it was played in
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/audio/finale.ts
  - src/audio/score.ts
  - src/config/audio.ts
  - src/ui/screens/run.ts
  - src/main.ts
  - test/audio.test.ts
---

# A board ends in the voice it was played in

**Decision.** The endings are played on the SCORE's own instruments
(`audio/finale.ts`, `FINALE`; `tineAt`, `bellAt`, `pluckAt`, `playBox`,
`playTheremin` exported from `score.ts`), every note an exact frequency
off the key's root folded into its register. THE COUNT IS A RUN: a
music-box note each time the rolling score reaches a new step of the key
(`tickStep`), a bell where a roll lands, and the total locking in — a low
pluck, a sub, the triad in bells. THE STARS CLIMB THE KEY'S OWN TRIAD
(`triad`: its third whichever the hour's scale holds), fuller at every
star, and a star not earned is its note MUTED, so a one-star board is
felt. THE VERDICT IS THE CADENCE: down in minor for one, up to a major
chord for two, the theremin rising over bells for three. A LOSS IS THE
BOX WINDING DOWN under the theremin's wail. THE DAWN is the box's line in
major over a warm swell, the chord in bells, and the birds. The air and
the player's music step back for all of it (`FINALE.hush`). A ceremony
landed by a tap hears only the total and the verdict.

**Why.** The endings were four rows of the shell's table — a chime per
star at a MAJOR triad, out of key over every minor night; a chime for the
verdict; four chimes at dawn; a tick every 45 ms and a chime for the
roll — and nothing at all on a loss. A tick a frame is a rattle, not a
count. The tally's cue hears the value now, so the last landing is known
to be the total.

**Not taken.** A stinger sample (the sound is synthesized); a loud loss
(defeat is quiet — the loss is the quietest ending, −13.5 dB on the sheet).

**Consequences.** The six ceremony rows (tick, land, star, perfect,
verdict, dawn) are gone from `UI` and a test holds it; the ceremony calls
`RunActions.finale` at its own beats and `main.ts` plays `overrun` as a
lost night's screen comes up, never for a night walked away from; levels
on the sheet's `finale:*` tiles, under the find's
([measurements/sounds.md](../measurements/sounds.md)). Lives in
[systems/audio-score-and-air.md](../systems/audio-score-and-air.md).
