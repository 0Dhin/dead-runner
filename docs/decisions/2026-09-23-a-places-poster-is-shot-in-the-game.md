---
kind: decision
title: A place under the tab is the live board; its poster is shot in the game
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - scripts/studio.mjs
  - src/config/studio.ts
  - src/main.ts
---

# A place under the tab is the live board; its poster is shot in the game

**Decision.** The screens that show "the place" (the preview, the
endings) sit on the live renderer through a scrim. Tonight's deck, which
shows every place at once, uses a POSTER per place — shot in the REAL
GAME by `npm run studio` (`STUDIO.place`): the reference playing a named
board, a frame FOUND by scoring every half second, `__zb.photo` with the
breach red out and a poster grade on the exposure, 900 × 1200, no alpha.

**Why.** The street is live and already drawn, so a still of it under a
screen is strictly less. But only one board can be live, and the live
board under a screen is an empty street (it does not tick; its chrome
hides), so a card for every place could only ever be a picture. Shot in
the game and not the studio's room because a poster is a whole dressed
board. Found, not posed: the crowd in the middle distance, a ball out in
front, bodies down. Held from the first frame, or every run started a
different board.

**Not taken.** A stored PNG of the live slots (a worse picture of the
same thing and a row in `ASSETS.md`). A posed frame (no crowd). The
game's own camera (the crowd unreadable). A low camera behind the bearer
(backlit). The studio's room (no set).

**Consequences.** A poster fails the run without a crowd or a ball or
outside its luma band; posters are shot before any file is written,
since a write reloads their page. Lives in [the studio and the
art](../systems/studio-and-art.md); the deck in
[tonight](../screens/tonight.md).
