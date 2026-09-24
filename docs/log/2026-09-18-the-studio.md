---
kind: log
title: The studio — how a row got its picture
status: current
updated: 2026-09-24
date: 2026-09-18
source:
  - src/studio/studio.ts
  - src/studio/subjects.ts
  - scripts/studio.mjs
---

# The studio — how a row got its picture

**2026-09-17.** The studio was built for the horde alone: the game's
stage and view over a headless `Sim`, one frame, one light, every shot
measured off the drawing buffer (ink and bounding box). The first pass
caught the brute's shoulder cropped. Three things only the pictures could
say went into `CONFIG.studio`: a body has to be WALKED onto its mark (its
legs arrived together at the first guess), the grounding has to be off
(blue paint up the shins read as wet trousers), and the camera aims off
a body's own axis (the silhouette sat at 41 % of the width because the
arms are held out front). It also found the horde's head-watch inverted
since it was written. The same day the PNGs became WebP: 188 → 26 kB for
three bodies, alpha RMSE 0 measured, quality 1 measured not lossless
([decision](../decisions/2026-09-17-portraits-are-webp-with-alpha.md)).

**2026-09-18.** Every table the CSS lied about joined. The survivors were
shot from behind with `PaddleRig.bare` — the first shots came back
cropped at the Cordon's 2.2 against the body box; the first survivor
portrait was 0.0 % ink until `only` walked visibility up to the scene;
the body box grew 0.09 in `h` and `floor` so the brace's feet fit. Balls
at a crawl, drops in the balls' box — the energy box was cut three times
by the pierce lance and the Lantern's halo before the union held.
`PaddleRig.reset` and `View.reset` were added because `--only relief`
and a full run disagreed by half a percent of pixels: the rigs' clocks
ran on between sitters. The slot a body stands in went to 6, since slot
0 draws dark and short on the horde's per-body jitter. The harness
learned Vite's dependency-optimise reload (re-shoot on a destroyed
context) and that a sheet cannot be captured over a live WebGL context
(`close()` first, a grid, a grown viewport). Shields and perks were
declared not photographed
([shields](../decisions/2026-09-18-shields-not-photographed.md),
[perks](../decisions/2026-09-18-perks-are-a-glyph.md)).

**2026-09-22.** Every shield became an object and was photographed
alone, turned by π, in a frame of its own sized so the Mattress's
thickness fits at the yaw ([decision](../decisions/2026-09-22-shields-photographed-alone.md)).
Writing ten shields provoked the dev server's reload under the sheet's
screenshot: three hangs in four runs that wrote, none dry. The harness
waits 1.5 s, then ready and network idle, before `close()` and the
capture. The balls and drops were re-shot the same morning.

What it left: [the places' posters](2026-09-23-places-posters.md) and
[the packs](2026-09-24-packs-and-live-hero.md). The system as it stands
is [the studio and the art](../systems/studio-and-art.md).
