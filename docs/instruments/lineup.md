---
kind: instrument
title: the line-up — every way a survivor and a body of the horde varies, to look at
status: current
updated: 2026-09-26
verified: 4b39abb689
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
A sidebar holds *Survivors* / *The horde*, the reference, how cards are
drawn — a size (S to XL), the studio's light, midnight's or noon's, the
bodies *Joined* or as *Boxes* — and an index of the sections, lit for the
one at the top of the page.
- SURVIVORS: THE REFERENCE (body, kind, role, augment, a seed stepped by
  *Previous*, *Next*, `[` and `]`, or drawn by *Another person* and `R`),
  whole and close; then one section per thing that varies — body or
  chassis, role, kit, build, head, skin, hair, facial hair, the marks, the
  augment, a person's extras or a machine's parts — each card changing that one thing through a `Pin`
  (`meta/look.ts`), the seed drawn whole either way. CROSSED lays any two
  of those against each other, every pair (hair against skin to start);
  where both are the face's, drawn close.
- THE HORDE: each kind's signature, every look of every kind (an outfit in
  each colourway, `looksOf`), the hair where an outfit leaves it natural,
  the bodies the slots give the chosen kind, and CROSSED, its looks against
  those bodies. A look is asked of the puppets' own roll (`rolledLook`,
  `rolledHair`): the page finds the tick that dresses a slot as it wants.
- THE CROWD: as many as the game draws (`person(seed)`, or bodies as a
  board walks them on), sixty at a time as its end nears the screen, to
  1,200; filtered by body, kind and role (the horde by kind); *Another
  crowd* draws the next.
- A card's hover says what was drawn. A card opens its subject LIVE, docked
  right: turning, in any light, whole or its *Face* — a survivor on show,
  braced, walking, cheering a board cleared over and over, or as their
  FALLEN, in any shield and bag; a body walking
  at the lens, lunging, alight, chilled or staggered, each set as the sim
  sets it, on a clock the page runs.
- Cards are drawn onto their own canvases in one pass on the card's ground
  (no matte), those near the screen first, 14 ms of each frame, and kept by
  what they depend on (subject, framing, light, joints, size). A card that
  comes out bare, as a rig's first dressing does, is drawn again. A body is
  framed by its kind's height and girth.
- The URL holds it all (`?horde`, `seed`, `body`, `kind`, `role`, `aug`,
  `kin`, `size`, `light`, `rows`, `cols`, `wall`, `only-*`, `boxes`).

**How to run it.** `npm run dev`, then `/people.html`. Dev only: Vite
builds `index.html` alone, and nothing under `src/studio/` is imported by
the app.

**What it claims.** Nothing it can fail: it is for looking. A survivor's
card is a portrait's sitting (the Camp's pose, settled) and a body's is its
puppet walked onto a mark, drawn by the live hero's pass, so what is wrong
here is wrong in the game; that a pin moves nothing but its feature is
`test/people.test.ts`'s, and that every look and hair is rolled,
`test/character.test.ts`'s.

**What it cannot feel.** The board: a subject is seen in the studio's
room, not the street, at a distance the game never shows; a burning body's
flames and a hit's flinch are the sprites' and the events', which the
page does not raise. The combinations: a
strip changes one thing, so two that clash only together (a crest under a
scalp plate) show only if the wall happens to draw them. Time: a pose is
the rig's, but how it moves in play is [the smoke's](smoke.md) to prove.
