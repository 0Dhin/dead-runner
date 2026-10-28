---
kind: decision
title: Bare hands show where a tap throws the ball, off the sim's own path
status: superseded
updated: 2026-10-27
decided: 2026-10-27
supersedes:
superseded-by: 2026-10-27-the-guide-trails-off-and-a-serve-is-a-surprise.md
source:
  - src/sim/throw.ts
  - src/sim/aim.ts
  - src/render/aim.ts
---

# Bare hands show where a tap throws the ball, off the sim's own path

**Decision.** While a ball waits in bare hands, beads of its own light run
up the lane along the path a tap throws it on, to its first rebound and a
tail past it, or to the first body standing in it, whose ring lights. The
path is the sim's: `launch`'s rule and the seat are pure functions both
call (`throw.ts`), a fresh serve's spread is read off a copy of the stream
(`Sim.throws`), and the trace sweeps the sim's own walls, solids and doors
(`aim.ts`). Only a row that asks (`PaddleDef.guide`: hands), only while the
board is played. Lives in [ball and vfx](../systems/render-ball-and-vfx.md).
Seen in the stills: [a ball caught](../media/hands-guide-caught.webp) ·
[held at the end, off the wall](../media/hands-guide-wall.webp) ·
[at a body](../media/hands-guide-body.webp) · [at noon](../media/hands-guide-noon.webp) ·
[a shield, none](../media/shield-no-guide.webp).

**Why.** Players could not tell where a throw from bare hands would go,
and could with a shield. A shield returns the ball the instant it strikes,
off a wide object whose offset IS the angle, so the flight is the aim. Bare
hands HOLD it: the angle is fixed by where it was caught (`hold` ×
`maxAngle`, up to 49°) or, on a serve, drawn at random within 25°, but the
ball is drawn up over the head, so neither is ever seen, and moving the
hands moves the throw's start, never its angle. Shared code makes the guide
exact rather than close: a launch read is the launch made, bit for bit
(`test/aim.test.ts`), and `SIM_VERSION` did not move.

**Not taken.**
- A short arrow or reticle at the hands: says the angle, not where it lands or rebounds, which is what a 49° throw needs.
- Drawing the held ball at its offset, as a shield's free hand does: the offset still needs a ruler to read as an angle, and says nothing of a serve.
- An aim-assist snap toward a body, or aiming the hold with the thumb: changes how bare hands play, bumps `SIM_VERSION`, and makes the floor of the table a better shield than the Cordon.
- The whole path to the end of the lane: an aimbot past the horde; the reach stops at half the lane, where bodies pressing the line are the ones it names.
- A cone for a serve's spread instead of its draw: honest about chance but not the throw that comes.

**Consequences.** A serve's angle is known before the tap on bare hands
and not on a shield. The references cannot feel the guide (they read the
sim), so its price, if any, is a player's to feel, not an instrument's.
