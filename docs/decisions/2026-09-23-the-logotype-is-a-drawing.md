---
kind: decision
title: The logotype is a drawing, not text
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/kit/logotype.ts
  - src/ui/kit/wordmark.ts
  - scripts/logo.mjs
---

# The logotype is a drawing, not text

**Decision.** The wordmark is Inter Black's outlines — ZOMBIE over
BREAKOUT at −0.03 em of tracking and 0.8 em of leading, the horde's eyes
seated in the O's counter by the generator — laid out once by `npm run
logo` into `kit/wordmark.ts` (generated, never edited by hand) and drawn as
one inline SVG (`role="img"`, *Zombie Breakout*): ZOMBIE in the ink,
BREAKOUT in the tint, the eyes' glow an SVG filter in the drawing's own
units. It is sized at a CAP (`--logo`, 68 on the title) and shrinks to its
column.

**Why.** Typed in the platform's font stack it was a different logo on
every device — SF Pro Black on an iPhone, Roboto on Android, Segoe on
Windows, and on a Linux desktop Liberation Sans Bold, an Arial clone at
700 standing in for the 900 asked for (measured through the DevTools
protocol). Inter is OFL, so its glyphs may be used as artwork, which SF
Pro's licence does not allow off Apple's platforms. Pinned at 62 px the
typed mark had overflowed the start menu's inset on every phone under 393
(341 px of BREAKOUT into a 335 px column at 375), which the stills never
caught because the harness photographs at 430; a drawing just scales, and
nothing is measured at run time.

**Not taken.** Loading a webfont (a binary, and a network round trip on
the first screen). A CSS drop-shadow for the eyes (read in user units by
one engine and screen pixels by another).

**Consequences.** `@fontsource/inter` and `opentype.js` are dev
dependencies that never ship; `LOGO_FITS` in `scripts/shots.mjs` measures
the drawing at 320, 375, 393 and 430 ([instrument](../instruments/kit-logo-icons.md)).
Lives in [the title](../screens/title.md).
