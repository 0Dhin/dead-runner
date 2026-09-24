---
kind: log
title: The places' posters
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - scripts/studio.mjs
  - src/config/studio.ts
  - src/main.ts
---

# The places' posters

Tonight became a deck of tall cards, one per place, and a card needs a
picture of a place that is not the one dressed — so each place was shot
in the real game rather than the studio's room
([decision](../decisions/2026-09-23-a-places-poster-is-shot-in-the-game.md)).

The harness opened `?place&tier&node&seed&play&hold` on the baseline rows
(without `hold` every run started a different board), let the reference
play, stepped the sim in chunks and scored a frame every half second —
the crowd in the middle distance, a ball in flight out in front, bodies
down, nothing at the bearer's reach — and kept the best through
`__zb.photo`: `stage.update(0, 0, 0)` first so the breach red is out and
the camera re-solved, then the poster lens leaning half way to the
bearer, the exposure raised for one render, the mean luma read back off
the whole buffer. Three lenses were tried by looking: the game's own
(the crowd unreadable), a low camera behind the bearer (backlit), and
the one shipped between them. 900 × 1200 at quality 0.86, no alpha,
since a poster is the whole picture.

Two rules came out of the first runs: posters are shot FIRST and in
memory, before any sitter and before any file is written, because a
write reloads the poster's page as it does the studio's; and a poster
with fewer than four in the crowd, no ball, or a mean luma outside
0.035–0.45 fails the run. The contact sheet shows each poster on the
kit's own Poster at a phone's card and an SE's.

The horde was re-shot that afternoon after the character pass reshaped
every plan. The system is [the studio and the art](../systems/studio-and-art.md);
the deck is [tonight](../screens/tonight.md).
