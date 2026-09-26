---
kind: instrument
title: the line-up — every way a survivor and a body of the horde varies, to look at
status: current
updated: 2026-09-26
verified: 6e259dc7bf
command: npm run dev, then /people.html
source:
  - src/studio/lineup.ts
  - people.html
---

# the line-up — the survivors and the horde, side by side

**What it shows.** `people.html` on the dev server: survivors drawn by the
app's own rig, and the horde by its own puppets, through the live hero's
lens (`render/hero.ts`) in the studio's room (`createRoom`), so each looks
here exactly as in the game ([survivors](../systems/survivors.md),
[bodies](../systems/render-bodies.md), [studio and art](../systems/studio-and-art.md#people)).
*Survivors* and *The horde* switch between the two (`?horde` opens on it);
*Joined* redraws every card with the bodies welded and round, or as the
rigid boxes (`?boxes` opens on those).
- BY AXIS: a REFERENCE person (the controls: body, kind, role, augment and
  a seed, or *Another*) and one strip per thing that varies — body or
  chassis, role, kit, build, head, skin, hair, facial hair, the marks (a
  scar, glasses, a scalp plate), the augment. Each card changes that one
  thing through a `Pin` (`meta/look.ts`): the seed is drawn whole either
  way, so everything else on the card is the reference's. A body's strips
  hold only what its tables can draw, and the strips about a face (head,
  skin, hair, facial hair, marks) are drawn close (`HeroLens.frame`).
- THE HORDE, by axis: each kind's signature; every look the chosen kind
  rolls (an outfit in each of its colourways, `looksOf`); the colours of
  hair where an outfit leaves it natural; and the body a slot gives it
  (height, tone, warmth, gait). A look is asked of the puppets' own roll
  (`rolledLook`, `rolledHair`): the page finds the tick that dresses a
  slot as it wants, so the two can never disagree.
- DRAWN: a wall of people as the game draws them (`person(seed)`), or of
  bodies as a board walks them on (the kinds in a board's mix, each slot
  and tick hashed), *Another wall* for the next.
- A card opens its subject LIVE beside the page, turning (or turned by
  hand), in the studio's light, midnight's or noon's (`HeroLens`), whole or
  its *Face*: a survivor on show, braced, walking or as their FALLEN, in
  any shield and bag; a body walking at the lens, lunging, alight, chilled
  or staggered — each state set as the sim sets it, on a clock the page
  runs. Its hover says what was drawn.

**How to run it.** `npm run dev`, then `/people.html`; `?seed=` starts
the reference on a seed and `?wall=` the wall on another. Dev only: Vite
builds `index.html` alone, and nothing under `src/studio/` is imported by
the app.

**What it claims.** Nothing it can fail: it is for looking. A survivor's
card is a portrait's sitting (`Hero.still`, the Camp's own path) and a
body's is its puppet walked onto a mark, so what is wrong here is wrong in
the game; that a pin moves nothing but its feature is
`test/people.test.ts`'s, and that every look and hair is rolled,
`test/character.test.ts`'s.

**What it cannot feel.** The board: a subject is seen in the studio's
room, not the street, at a distance the game never shows; a burning body's
flames and a hit's flinch are the sprites' and the events', which the
page does not raise. The combinations: a
strip changes one thing, so two that clash only together (a crest under a
scalp plate) show only if the wall happens to draw them. Time: a pose is
the rig's, but how it moves in play is [the smoke's](smoke.md) to prove.
