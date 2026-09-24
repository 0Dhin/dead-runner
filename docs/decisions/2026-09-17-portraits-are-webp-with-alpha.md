---
kind: decision
title: A portrait is lossy WebP with alpha, encoded by the canvas
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/studio/studio.ts
  - src/ui/art.ts
---

# A portrait is lossy WebP with alpha, encoded by the canvas

**Decision.** A shot is `canvas.toDataURL('image/webp', 0.9)`, written
as `src/ui/art/<family>/<id>.webp` with an sRGB profile and nothing else;
a poster the same at 0.86 with no alpha.

**Why.** WebP keeps the alpha channel LOSSLESS whatever the quality, so
the silhouette's edge — the only edge that matters on a plate — is
bit-exact; measured on the first three bodies, 188 kB of PNG became
26 kB with an alpha RMSE of 0 and a colour RMSE of 0.0045, on pictures
the app downscales 2.6–12×. Quality 1 was measured and is NOT lossless.

**Not taken.** PNG (seven times the bytes for nothing the eye sees at a
tile's size). A lossless encoder as a dependency (the canvas already has
one). Quality 1 (not lossless, and bigger).

**Consequences.** A row in `ASSETS.md` per family; the smallest portrait
sits just over Vite's inline limit, so every one is a URL. Lives in
[the studio and the art](../systems/studio-and-art.md).
