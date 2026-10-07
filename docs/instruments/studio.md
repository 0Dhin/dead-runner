---
kind: instrument
title: studio — the rows' art and the places' posters, photographed
status: current
updated: 2026-10-07
verified: 82a1cd5037
command: npm run studio
source:
  - scripts/studio.mjs
  - src/studio/studio.ts
---

# studio — the camera for a row

**What it measures.** `studio.html` stands one sitter at a time in the
game's own renderer ([studio and art](../systems/studio-and-art.md)) and
hands back a WebP with alpha; this writes them where the app reads them
(`src/ui/art/`) with a contact sheet at `shots/studio.png`. And the places'
posters, shot in the real game on the same dev server
(`CONFIG.studio.place`). It is the one thing in the repo that makes a
binary; `ASSETS.md` records what they are. A survivor is not shot: a person
is drawn from a seed, so their portrait is rendered in the app
([people](../systems/studio-and-art.md#people)), and every way one varies
is looked at in the same room by [the line-up](lineup.md).

**How to run it.** `npm run studio`; `--only walker,brute` or `--only
street,park,illuminati,carpark` picks sitters or posters; `--dry` writes nothing;
`--dry --q "yaw=34&frames=140"` sweeps the framing; `--out`, `--sheet`,
`--url`, `--chrome`, `--headless`. The weather rows are `Math.random` and
re-shoot differently every run: shoot `--only` what changed and
`git checkout` the rest.

**What it claims.** THE FRAME IS MEASURED: every shot reports its ink and
bounding box off the drawing buffer, and a sitter that inks too little of
its frame (nothing stood up in it), too much (the lens inside the subject)
or touches an edge fails — a clipped head is invisible at the size the art
is seen. A pack is shot on the tables' own bearer, never a seed's, so
re-shooting one is the same picture
([studio and art](../systems/studio-and-art.md)). A poster fails with no crowd or ball in flight, or a mean luma
outside 0.035–0.45.

**What it cannot feel.** Whether the picture is RIGHT: the sheet is where a
change is looked at. And its own hazard: the portraits land under `src/`,
which the dev server watches, so a run that writes reloads the page a
moment after the last write — the harness waits for the reload before the
sheet's capture, and shoots the posters before any file is written.
