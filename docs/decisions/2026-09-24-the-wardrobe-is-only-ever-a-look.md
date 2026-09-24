---
kind: decision
title: The wardrobe is only ever a look
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/config/wardrobe.ts
  - src/meta/profile.ts
---

# The wardrobe is only ever a look

**Decision.** Two outfits a survivor (their three palette slots, 400) and
two paints a shield (its body, 250), bought with scrap and worn from the
row's page; the rim stays the row's own, and nothing the sim copies
moves.

**Why.** The sink scrap needs past the shelf: `npm run economy` measured
8,630 idle by day 63 before the stash and still thousands with it, and a
look is the one thing scrap can buy that a player cannot play better
with. No two rows may share a rim colour (`test/paddles.test.ts`), so a
paint is the body alone; muted like everything worn on Halloway Street,
so the kind of body still reads first.

**Not taken.** A look with a number in it; a paint on the rim; a look on
the horde.

**Consequences.** `Profile.looks` and `worn`, salvaged to what is owned
and that row's own; `paletteOf` and `paintOf` are what the rig and the
fallen wear; `test/stash.test.ts` holds that a look moves nothing the
sim reads. Lives in [stash-and-fallen](../systems/stash-and-fallen.md).
