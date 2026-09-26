---
kind: decision
title: A shield answers a catch as its object would, and wears as its pips go
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/paddles.ts#PADDLES
  - src/render/bearer.ts#shieldReact
  - src/render/paddle.ts
---

# A shield answers a catch as its object would, and wears as its pips go

**Decision.** Each shield is built as its object: its own outline from
this camera, shaped by the set's finishes. The end caps are kept only for a
row with an active, whose charges they light. A catch moves the object as
it would move: the Cordon, the Blade and the Ram RING, the Net BULGES where
the ball landed, the Mattress SQUASHES and comes back slowly, the Barrier,
the Gate, the Frame and the Door RATTLE, and the Beacon FLICKERS, with the
light it throws. As the pips go, it WEARS: parts crack, tear, split, bend
and fall away, each at its own share of the pips lost. None of it is felt;
the sim's box does not move. Lives in [the bearer](../systems/render-bearer.md).

**Why.** Every shield already played differently, but ten of them drew as
one wide slab with dark ends and a strip on top, and every catch looked
alike. What a row does is now something the player sees it do, and its
wear tells the pips without reading the rim. It is all presentation, so it
changes nothing a level measures, and no row is re-balanced.

**Not taken.**
- New sim numbers per row to make them feel apart: re-measured sidegrades and a bumped sim, for a difference the rows already have in their verbs. Held until the rows have been played this way.
- A part out past the shield's width (a wing mirror sticking out): the ball bounces off the sim's box, and would be seen to pass through it.
- The held ball seen in the Net's mesh: a waiting ball is drawn in the bearer's hand, where this camera sees it.
- A shiver of a centimetre: a pixel on a phone. Every reaction moves at least three.
- Caps on every row: the same dark ends were most of why the rows looked alike.

**Consequences.** A shield has up to half a hundred parts, and the rig's
mesh is sized to the largest. A run's pieces widen with the shield, and a
gate's links flatten as it opens. The shields' portraits were shot again,
whole.
