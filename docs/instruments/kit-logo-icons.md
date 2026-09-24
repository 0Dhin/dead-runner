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

## kit — `npm run kit`

**What it measures.** The kit ([shell and kit](../systems/shell-and-kit.md))
is the one part of the app whose correctness IS its picture: every screen
is instances of it, so a component that drifts from the Figma drifts on
twenty screens at once. This photographs `kit.html` (dev only) at 393 CSS
px — the width every v3 frame is drawn at — to `shots/kit.png`, so the PNG
can be held straight against the Figma kit stage. `-- --url`, `--out`,
`--width` as named; always headless.

**What it claims.** Nothing measured: the comparison to the Figma is by
eye.

## logo — `npm run logo`

**What it measures.** The WORDMARK, ZOMBIE over BREAKOUT: Inter Black's
glyph outlines read from `@fontsource/inter` (a dev dependency, never
shipped) with `opentype.js`, laid out at the logotype's own tracking and
leading, the counter of ZOMBIE's O found and the horde's eyes seated in
it, written as path data to `src/ui/kit/wordmark.ts` — GENERATED, never
edited by hand; this command is the master of record. `-- --dry` measures
and prints, writes nothing. Why a drawing: typed in the platform's stack
it was a different logo on every device (SF Pro, Roboto, Segoe, and an
Arial clone at 700 on a Linux desktop, measured through the DevTools
protocol). The OFL allows the outlines as artwork; `ASSETS.md` has the
row.

**What it claims.** One mark everywhere. The stills' `LOGO_FITS` check
([shots](shots.md)) holds it to its column.

## icons — `npm run icons`

**What it measures.** The app's icons and the link-preview card, drawn
from the start menu's eye field ([title](../screens/title.md)) as one SVG
and rasterised into `public/`: `favicon.svg`, `favicon.ico`,
`apple-touch-icon.png` (180), `icon-{192,512}.png`,
`icon-maskable-{192,512}.png`, `og.png` — every file generated from the
one SVG so none can drift — with a contact sheet at `shots/icons.png` at
every size an icon is actually seen at (16, 32, 48, 64, 128, 180, 256).
`-- --dry` writes nothing. Its rules are the field's own: one red, the
pupil a highlight, two soft shadows as gradients (a filter is the one SVG
feature a favicon rasteriser gets wrong), the air the murk's ramp.

**What it claims.** Nothing measured: the only test of an icon is looking
at that sheet. `ASSETS.md` records the provenance — the command is in the
repo and re-running it is the check.
