---
kind: decision
title: An art slot is the live board while it is the board on screen; a place not dressed is a poster shot in the game
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/screens/run.ts
  - src/config/studio.ts
---

# An art slot is the live board while it is the board on screen; a place not dressed is a poster shot in the game

**Decision.** A screen that shows the place on screen sits on the live
renderer through a scrim. Tonight's deck, showing every place, uses a POSTER
each, shot in the real game while the reference plays, the best frame found by
score. Lives in [studio and art](../systems/studio-and-art.md).

**Why.** The street is live and already drawn, so a still of it is strictly
less and a row in `ASSETS.md`. But only one board can be live, and the board
under a screen is an empty street (it does not tick; its chrome hides), so a
card per place can only be a picture. Found, not posed: the crowd in the middle
distance, a ball out in front. Held from the first frame, or every run starts a
different board.

**Not taken.**
- A stored still of the board on screen; a posed poster (no crowd); the studio's room (no set).
- A live window onto a place's page (the board under the tabs is the chosen run's, so the Park's page would show the street).
