---
kind: decision
title: A row's art is a capture, and the studio is the camera
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes:
superseded-by:
source:
  - src/ui/art.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/horde.ts
  - src/studio/studio.ts
---

# A row's art is a capture, and the studio is the camera

**Decision.** A ROW — a body, a survivor, a ball, a drop, and since
2026-09-22 a shield and since 2026-09-24 a pack — is PHOTOGRAPHED in the
game's own renderer by `npm run studio` and the picture ships
(`src/ui/art/`, WebP with alpha, read by key through one glob in
`ui/art.ts`), drawn on a plate the UI paints from tokens
(`portraitPlate`, `standColour`). One frame per FAMILY, never fitted per
row, so scale is information — the brute stands at 85 % of its frame and
the walker at 63 %, which is the claim its page makes in words. The perks
are NOT photographed: `perkGlyph` is a footprint, three glyphs for fifteen
rows, and a perk writes six floats.

**Why.** The rule that an art slot is the live board
([decision](2026-09-15-an-art-slot-is-the-live-board.md)) is about a
PLACE: the street is live and a still of it is strictly less. A row is the
other case — a body is not on screen while you read about it, and drawing
one live into a 30 px icon would put a renderer in the shell. The test is
whether the drawing LIES about the row: six CSS boxes could not say which
of three bodies you were looking at, four of five ball tiles were one orb
in four hues (the rows differ in finish and glow), a survivor's identity is
on her back, and a shield became an object CSS could not draw in
perspective. The drops' CSS had the silhouette right and went second, so
that photographed balls beside drawn drops would not break the claim the
two tables make together (a pickup glows, the ball shines).

**Not taken.** A fallback silhouette for a missing file (a hole would ship
quietly; `test/studio.test.ts` is the guard). One frame for everything
(nobody needs to see that a ball is a tenth of a brute). The shields
while they were a panel and a rim (CSS was honest then).

**Consequences.** A new row is a new portrait for the price of the
command; the portraits are the one thing in `ASSETS.md`, procedural one
step removed. The one place the rule is broken on purpose is the live hero
([decision](2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md)).
This is the SHELL's half — what a screen draws as a capture and why not
CSS; how the studio takes the picture, the frame per family and the lens
are the studio's own decisions ([a row is photographed](2026-09-17-a-row-is-photographed.md),
[perks are a glyph](2026-09-18-perks-are-a-glyph.md),
[shields photographed alone](2026-09-22-shields-photographed-alone.md),
[packs photographed alone](2026-09-24-packs-photographed-alone.md)) and
[studio and art](../systems/studio-and-art.md).
