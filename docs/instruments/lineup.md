---
kind: instrument
title: the line-up — every way a survivor varies, to look at
status: current
updated: 2026-09-25
verified: f11f606e4e
command: npm run dev, then /people.html
source:
  - src/studio/lineup.ts
  - people.html
---

# the line-up — the survivors, side by side

**What it shows.** `people.html` on the dev server: survivors drawn by the
app's own rig through the live hero's lens (`render/hero.ts`), in the
studio's room (`createRoom`), so a person looks here exactly as they do at
the Camp ([survivors](../systems/survivors.md), [studio and art](../systems/studio-and-art.md#people)).
- BY AXIS: a REFERENCE person (the controls: body, kind, role, augment and
  a seed, or *Another*) and one strip per thing that varies — body or
  chassis, role, kit, build, head, skin, hair, facial hair, the marks (a
  scar, glasses, a scalp plate), the augment. Each card changes that one
  thing through a `Pin` (`meta/look.ts`): the seed is drawn whole either
  way, so everything else on the card is the reference's. A body's strips
  hold only what its tables can draw, and the strips about a face (head,
  skin, hair, facial hair, marks) are drawn close (`HeroLens.frame`).
- DRAWN: a wall of people as the game draws them (`person(seed)`),
  *Another wall* for the next.
- A card opens its person LIVE beside the page: turning (or turned by
  hand), on show, braced, walking or as their FALLEN, in the studio's
  light, midnight's or noon's (`HeroLens`), in any shield and bag, whole or
  its *Face*. Its hover says what the seed chose.

**How to run it.** `npm run dev`, then `/people.html`; `?seed=` starts
the reference on a seed and `?wall=` the wall on another. Dev only: Vite
builds `index.html` alone, and nothing under `src/studio/` is imported by
the app.

**What it claims.** Nothing it can fail: it is for looking. A card is a
portrait's sitting (`Hero.still`, the Camp's own path), so what is wrong
here is wrong at the Camp; that a pin moves nothing but its feature is
`test/people.test.ts`'s.

**What it cannot feel.** The board: a person is seen in the studio's room,
not the street, at a distance the game never shows. The combinations: a
strip changes one thing, so two that clash only together (a crest under a
scalp plate) show only if the wall happens to draw them. Time: a pose is
the rig's, but how it moves in play is [the smoke's](smoke.md) to prove.
