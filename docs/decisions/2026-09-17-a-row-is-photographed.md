---
kind: decision
title: A row's art is a photograph in the game's own renderer, one frame per family
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/studio/studio.ts
  - src/studio/subjects.ts
  - src/config/studio.ts
---

# A row's art is a photograph in the game's own renderer, one frame per family

**Decision.** Every row the CSS would lie about is photographed by the
studio — the real stage, the real view, a headless `Sim` — through the
stage's own camera re-aimed, on a transparent clear, with what is in the
shot stated by mesh name, and ONE frame per family (`STUDIO.frame`), never
fitted per row.

**Why.** A row is not on screen while the player reads about it, and
drawing one live into a tile puts a renderer in the shell. Six CSS boxes
cannot say which body you are looking at, and a second rig drawn for
portraits drifts from the one in the street. One frame per family
because SCALE IS INFORMATION: a brute fills more of its box than a
walker, which is the claim its page makes in words; the rule is a row
against its own TABLE, so a ball is not framed against a brute. The
stage's own camera because the halos turn to face it and the lift rides
the ray to it. A missing mesh name throws, since a silent miss is someone
else's shadow in the frame.

**Not taken.** A purpose-built portrait rig (drift). One box for
everything (a ball would be a dot). A baked card colour in the file (it
would live in every portrait; the plate is the UI's, from tokens). A
studio camera the rigs never heard of.

**Consequences.** A frame moving re-shoots its whole family; a new row is
a new portrait for the price of the command; the grounding is off in the
room and the rigs' clocks reset between sitters. Lives in [the studio
and the art](../systems/studio-and-art.md).
