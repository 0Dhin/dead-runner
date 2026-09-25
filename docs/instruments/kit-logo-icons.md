---
kind: instrument
title: kit, logo, icons — the three drawings whose test is looking
status: current
updated: 2026-09-24
command: npm run kit · npm run logo · npm run icons
source:
  - scripts/kit.mjs
  - scripts/logo.mjs
  - scripts/icons.mjs
  - kit.html
  - src/ui/kit/wordmark.ts
  - public/favicon.svg
---

# kit, logo, icons

Three commands with one shape: each makes a picture, and the only test of
the picture is an eye on it. None of them says PASS.

- **`npm run kit`** photographs `kit.html` (dev only) at 393 CSS px — the
  width every v3 frame is drawn at — to `shots/kit.png`, to hold against
  the Figma kit stage. The kit is the one part of the app whose correctness
  IS its picture: a component that drifts drifts on twenty screens at once
  ([shell and kit](../systems/shell-and-kit.md)). `--url`, `--out`,
  `--width`; always headless.
- **`npm run logo`** draws the WORDMARK: Inter Black's outlines read from
  `@fontsource/inter` (a dev dependency, never shipped) with `opentype.js`,
  set at the logotype's tracking and leading, the horde's eyes seated in the
  O's counter, written as path data to `src/ui/kit/wordmark.ts` — generated,
  never edited by hand. `--dry` measures and writes nothing. A drawing,
  because typed in the platform's stack it was a different logo on every
  device. The stills' `LOGO_FITS` holds it to its column ([shots](shots.md)).
- **`npm run icons`** draws the app's icons and the link card from the
  title's eye field as one SVG, rasterised into `public/` so no file can
  drift from it, with a contact sheet at `shots/icons.png` at every size an
  icon is seen at. `--dry` writes nothing. Two soft shadows are gradients,
  because a filter is the one SVG feature a favicon rasteriser gets wrong.

`ASSETS.md` records the provenance of each; re-running the command is the
check.
