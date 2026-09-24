---
kind: instrument
title: studio — the collection's art and the places' posters, photographed
status: current
updated: 2026-09-24
command: npm run studio
source:
  - scripts/studio.mjs
  - src/config/studio.ts
  - src/studio/subjects.ts
  - studio.html
  - ASSETS.md
---

# studio — the camera for a row

**What it measures.** A row's art is a capture ([studio and
art](../systems/studio-and-art.md)): `studio.html` stands one sitter at a
time — every horde, survivor, shield, ball and drop row, a table derived
off each family's config — in the game's own renderer, on one frame under
one light, and hands back a WebP with alpha. This writes those where the
app reads them (`src/ui/art/`) with a contact sheet at `shots/studio.png`
at the three sizes the app uses. It is the one thing in the repo that
makes a binary, and `ASSETS.md` records what they are.

AND THE PLACES' POSTERS: a place is the whole dressed board, so its card
on Tonight is shot in the REAL GAME on the same dev server —
`?place=…&tier=…&node=…&seed=…&play&hold` on the baseline rows, held
from the first frame, the reference playing, a frame scored every
`every` seconds (the crowd in the middle distance, a ball in flight out in
front, bodies down, nothing at the bearer's reach) and the best kept
through `__zb.photo(lens, exposure, quality)` — `CONFIG.studio.place`.

**How to run it.** `npm run studio` (every sitter); `-- --only walker,brute`
or `-- --only street,park,illuminati` picks sitters or posters by key;
`-- --dry` measures and writes nothing; `-- --dry --q "yaw=34&frames=140"`
sweeps the framing; `-- --out`, `--sheet`, `--url`, `--chrome`,
`--headless` as named. Shoot `--only` what changed and `git checkout` the
rest: the weather rows (fire, frost, sparks, the sigil) are `Math.random`
and re-shoot a little differently every run.

**What it claims.** THE FRAME IS MEASURED, not eyeballed: every shot
reports the ink it carries and its bounding box off the drawing buffer,
and a sitter that draws nothing or touches an edge fails the run — a
clipped head is invisible at the size the art is mostly seen. A poster
fails when no frame had a crowd and a ball in flight, or when its mean
luma is outside `POSTER_LUMA` (0.035–0.45). PASS is every shot in frame.

**What it cannot feel.** Whether the picture is RIGHT: the sheet is where
a change is looked at. And it has a hazard of its own: the portraits land
under `src/`, which the dev server watches, so a run that writes many
files reloads the studio page a moment after the last write — the
harness waits for that reload to land before it captures the sheet, and
the posters are shot before any file is written, because a write reloads
the game page too.
