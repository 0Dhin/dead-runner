---
kind: decision
title: A scene changes the set, never the game, every prop serves the street's story, and the road stays plain
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - src/config/scenes.ts
  - src/render/set/dress.ts
---

# A scene changes the set, never the game, every prop serves the street's story, and the road stays plain

**Decision.** `CONFIG.scenes` is a row per place, dressed from the board's
seed; everything that plays is the same everywhere, and a place may change
only a row of the board's hazards. Every prop serves the story; nothing lies
in the lane but the road. Lives in [the set](../systems/render-set.md).

**Why.** A table and a seed scale where hand placement does not, and a set that
could change the game would make every place a second sim to tune. A story
tells a prop where to stand: barriers line the route, what fled is nosed toward
the player. The lane is where the phone looks, and anything on the road that
reads as a THING fails — surface, never signage.

**Not taken.**
- A place with its own physics or pace (the sim never learns a place's name).
- Lightning, a searchlight, red-and-blue strobes (readability; red is the breach's).
- Painted arrows and a crossing (clutter); police tape (read as broken yellow lines).
- Tar hairlines and repaving patches (a cel box on the road reads as a thing at some hour).
- A lit control band above the breach line (film at 0.22, a hard edge at 0.12; the drag needs no marked territory).
