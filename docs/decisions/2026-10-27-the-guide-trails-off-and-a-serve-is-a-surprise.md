---
kind: decision
title: The throw's guide trails off, comes in from the hands, and a serve is a surprise
status: accepted
updated: 2026-10-27
decided: 2026-10-27
supersedes: 2026-10-27-bare-hands-show-the-throw.md
superseded-by:
source:
  - src/render/aim.ts
  - src/config/balls.ts#BALL_FX
  - src/sim/aim.ts
  - src/sim/throw.ts
---

# The throw's guide trails off, comes in from the hands, and a serve is a surprise

**Decision.** While a ball bare hands CAUGHT waits, beads of its light run
up the lane along the sim's own path (`Sim.throws`, `tracePath`) to its
first rebound and a tail past it, or the first body in it, only while the
board is played; a FRESH SERVE draws nothing. Fewer, smaller beads trail
off up the path, a crisp core over a soft dark rim, a GLINT at a turn, none
in the stretch off the hands. A catch's path fades in and unrolls from the
hands, whole within 0.21 s; a swing of the bar dims it till the thumb
stops. Every bead of every frame is on the traced path, and once arrived
the path drawn is the throw's, whole. Lives in
[ball and vfx](../systems/render-ball-and-vfx.md); seen
[night and noon](../media/guide-polish-floors.webp) ·
[a catch](../media/guide-polish-catch.webp) · [a phone](../media/guide-polish-phone.webp).

**Why.**
- *The serve.* Its angle is drawn from the stream at the tap, within 25°,
  and the stream moves only at a launch or a kill's drop, so the guide drew
  the angle a waiting serve would leave at: on bare hands alone a random
  serve was an aimed one. The guide is for what bare hands hide, where a
  catch landed; a serve's angle is hidden on every row. Now the first line
  a player sees comes with their first catch, which is the lesson.
- *The look.* Zero asked for subtler: two dozen even blobs of glow, as
  bright at the bounce as at the hands, washed into the car park at noon.
  Now two-thirds the beads, trailing off, held on every floor in one draw,
  for less a frame ([performance](../measurements/performance.md)).
- *No easing between angles.* A held throw's angle never moves while it
  waits (`hold` is the catch's, `maxAngle` the board's), so the one change
  crosses a flight the guide is hidden for. The start follows the thumb as
  drawn; an end a body uncovers unrolls.

**Not taken.**
- A faint cone for a serve's spread: one 25° wedge every serve, new art
  for every floor, and in fairness owed to every row.
- A serve's draw shown, as before: a free aim the Cordon lacks.
- Easing between angles (a throw nobody has) or the start (it slides off
  the hands); lingering after the throw (the ball is the line then).
- A dark underlay in a second pass: a draw for what one premultiplied draw
  does. A glow skirt round a bead: on output-encoded colour it cancels the
  rim.
- Dimming hard on a swing (it is aimed while sliding); reading the touch
  point to clear the line (the thumb drags anywhere).

**Consequences.** Every serve is blind, bare hands' included.
