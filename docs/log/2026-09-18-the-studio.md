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

# The studio — how a row got its picture (2026-09-17 → 22)

- **09-17** (`e48a24d`, `a5ee972`). Built for the horde alone: the game's
  stage and view over a headless `Sim`, one frame, one light, every shot
  measured off the drawing buffer. The first pass caught the brute's
  shoulder cropped, and three things only the pictures could say went into
  `CONFIG.studio`: a body is WALKED onto its mark (its legs arrived
  together), the grounding is off (blue paint up the shins read as wet
  trousers), and the camera aims off a body's axis (the arms are held out
  front). It also found the horde's head-watch inverted since it was
  written. The PNGs became WebP: 188 → 26 kB for three bodies, alpha RMSE 0
  ([decision](../decisions/2026-09-18-a-rows-art-is-a-capture.md)).
- **09-18** (`34de796`). Every table the CSS lied about joined. The
  survivors from behind with `PaddleRig.bare` (the Cordon cropped the first
  shots); a first survivor at 0.0 % ink until `only` walked visibility up
  to the scene; balls at a crawl; the energy box cut three times before the
  union held. `--only relief` and a full run disagreed by half a percent
  until `PaddleRig.reset` and `View.reset`; the slot went to 6. The harness
  learned Vite's dependency-optimise reload and that a sheet cannot be
  captured over a live WebGL context. Shields and perks were declared not
  photographed ([shields](../decisions/2026-09-18-shields-not-photographed.md),
  [perks](../decisions/2026-09-18-a-rows-art-is-a-capture.md)).
- **09-22** (`12a0429`, `400d4bb`). Every shield became an object and was
  photographed alone ([decision](../decisions/2026-09-18-a-rows-art-is-a-capture.md)).
  Writing ten shields reloaded the dev server under the sheet's screenshot
  (three hangs in four runs that wrote, none dry); the harness waits for
  the reload before `close()` and the capture.

Later: [the places' posters](2026-09-23-the-tonight-deck.md) and
[the packs](2026-09-24-bare-hands-the-marks-and-the-packs.md). System:
[the studio and the art](../systems/studio-and-art.md).
