---
kind: log
title: Lessons — how this repo learned to work, dated
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - scripts/lib/server.mjs
  - scripts/levels.ts
  - .github/workflows/deploy.yml
---

# Lessons

Working-method lessons, not game facts — what a pass taught about HOW to
build and check this game. A game fact lives in a [system](../systems/)
note; a number in a [measurement](../measurements/); a choice in a
[decision](../decisions/). `docs/lessons.md` (the lessons taken from
`../dead`) was carried here and removed on 2026-09-24
(`git show c5dc464:docs/lessons.md` has it).

## From `../dead` (2026-09-13 → 09-18)

- **2026-09-13 — Learn behaviour, never copy code.** The kit's bone
  table crossed over with the owner's approval; its animation clips did
  not — forward kinematics was run over them in a scratch directory and
  the JOINT ANGLES were measured and became a table here. Nothing of
  unrecorded provenance is read into the repo.
- **2026-09-13 — Enforce with a guard, not a comment.** The kit's
  determinism doc bans engine math by rule; here it became `sim/exact.ts`
  and [engines](../instruments/engines.md) once cross-engine replay
  mattered (09-23). A rule nothing checks is a wish.
- **2026-09-13 — Budget per class before measuring; the frame rate a
  player sees is not evidence of a frame's cost.** Hence `__zb.perf()`
  and the `f` readout, and no post chain.
- **2026-09-13 — Fullscreen only from a gesture; never block on it.**
- **2026-09-13 — Count visual bodies and bone work, not triangles.**
- **2026-09-13 — The asset gate is a release gate, not paperwork.**
  Nothing binary ships without a row ([decision](../decisions/2026-09-13-nothing-binary-ships-without-a-row.md)).
- **2026-09-14 — A ported material carries its kit's assumptions.** The
  cel material came without its tone map and ACES made every warm hour
  brown; read a kit's ADR beside its code. Three arguments transferred,
  two were inherited bugs.
- **2026-09-14 — A desktop technique is not a phone budget.** The
  raymarched volume named the night problem exactly and was not taken;
  the cheap analogue was written down as owed rather than built.
- **2026-09-18 — Read a kit for its ideas, not its draws.** Grown trees,
  surface normals on foliage, clumpy scatter crossed over; thousands of
  triangles and a compute pass did not.

## The harnesses

- **2026-09-13 — Make the still reproducible first.** A harness whose
  frame depends on wall time cannot compare two runs.
- **2026-09-15 — The stills hold the frame clock and are blind to time.**
  A board ticked under Tonight for as long as the player read; the stills
  could not see it by construction. Anything about time passing is [the
  smoke's](../instruments/smoke.md) to prove
  ([decision](../decisions/2026-09-15-the-smoke-proves-time-passing.md)).
- **2026-09-16 — Measure sight, never reason it.** The hazard-sight
  check found a 1.42-tall dumpster hid the ball completely (0.11).
- **2026-09-16 — The reference is a player, not a punching bag.** A test
  may not lean on the autopilot being bad, because the day it improves
  the rule it proved looks broken
  ([decision](../decisions/2026-09-16-the-reference-never-misses.md)).
- **2026-09-19 — A one-sided band walks past its ceiling unnoticed.**
  Hard's band asked only for damage; raising the horde's hp took the tier
  from clearing every level to losing eight of ten with every band green.
  Hard gained "still clears half".
- **2026-09-20 — Read the totals, not the bands.** A single edge board
  flips on any change that reseeds the crowd; the noise is about eight
  lives either way; a row is a band around the baseline, never a number
  ([decision](../decisions/2026-09-20-read-the-totals-not-the-bands.md)).
- **2026-09-20 — A script outside every tsconfig drifts.** `levels.ts`
  imports the game's own tables and was typechecked by nothing; a
  reshaped CONFIG has to break it at `npm run check`, not at 2 a.m.
  ([decision](../decisions/2026-09-20-every-script-is-typechecked.md)).
- **2026-09-20 — A dev handle ships unless it is gated.** `window.__zb`
  was in the deploy build and `__zb.play()` banked an unearned campaign;
  it is behind `import.meta.env.DEV` now. And the switch list is
  RECORDED as it is read (`shaped()`), never restated in a hand-written
  `||` a hundred lines away — the shape of the 09-18 hole.
- **2026-09-21 — The only test of a sound is hearing it.** The sheet says
  whether the layers are there and whether it clips; it cannot say it is
  right. And STATIC IS A NUMBER: what every listen called static measured
  0.5 on spectral flatness and what did not read under 0.1 — framed at
  8192 points, or a low throat's comb reads as noise.
- **2026-09-21 — The economy's player is a model, not a measurement.**
  What a board yields is measured; what a player does with a night is
  assumed and PRINTED. Move a price and run it before believing it.
- **2026-09-22 — A write under `src/` reloads the page being shot.** The
  studio's sheet hung over a page mid-reload three runs in four; the
  harness waits for the reload, and the posters are shot before any write.
  Random rows re-shoot differently every run: shoot `--only`, checkout
  the rest.
- **2026-09-22 — A harness that assumes the Street has to ask for it.**
  A fresh profile boots on the Lodge, whose one board never clears; every
  route case says `place=street`.
- **2026-09-23 — Headless keeps the real GPU, and opens no window.**
  Chromium's new headless runs on the RTX through ANGLE; a headed harness
  tiles in and takes focus, so run one at a time, headless, beside
  someone working ([decision](../decisions/2026-09-23-harnesses-run-headless-one-at-a-time.md)).
- **2026-09-23 — Typed text is a different logo on every device.** Draw
  it; the font is a build input. The only test of an icon is the sheet at
  every size it is seen at.
- **2026-09-23 — Hold a poster from the first frame.** Or every run
  started a different board.
- **2026-09-23 — Run `engines` whenever the sim changes how it computes
  anything.** V8's and JavaScriptCore's own `sin`, `cos` and `hypot`
  differ, measured.
- **2026-09-24 — The autopilot never pays for pace.** A ball at four
  damage to everything read as parity for a week and measured 65 % strong
  on the reference that can miss; parity is measured on that one now
  ([decision](../decisions/2026-09-24-a-reference-that-can-miss.md)).
- **2026-09-24 — A small probe swings a row by half its cost.** Two
  dozen human-played boards read the Rift 62 % stronger against the
  instrument's 13 %; a test holds what the instrument FOUND, not a
  re-measurement.

## The deploy

- **2026-09-13 — Verify by content-type, never by status code.** The SPA
  fallback answers 200 `text/html` for anything.
- **2026-09-13 — A deploy that can fail invisibly is worse than one that
  costs a secret.** Workers Builds silently did not fire on a sibling
  project; the pipeline lives in the repo where a failure is a red mark,
  and a missing secret FAILS rather than skips.
- **2026-09-15 — The edge is eventually consistent; retry BOTH halves.**
  The HTML check passed on a node with the new deploy and the asset fetch
  half a second later hit one without: a red mark on a live site. And
  say THREE outcomes, not two — "deployed but the pipeline failed after
  it" is the opposite worry from "not deployed"
  ([decision](../decisions/2026-09-15-verify-a-deploy-by-content-type-and-retry.md)).
- **2026-09-21 — A custom domain dropped from a config is deleted on the
  next deploy.** Ship the thing that claims the hostname next,
  immediately; a moved hostname can 500 for a minute
  ([decision](../decisions/2026-09-21-a-custom-domain-dropped-is-deleted.md)).
- **2026-09-21 — The pipeline asserts what nothing else looks at.** The
  redirect ships by hand, so CI is the only thing that would notice it
  gone.
- **2026-09-21 — A save does not move with a site.** `localStorage` is
  per origin; the players on `runner` started over.
- **2026-09-23 — Bump `SIM_VERSION` and `api:deploy` in the same
  breath.** Or every run the new game sends is refused; CI holds the
  server's health to the game's number. And never point `api:smoke` at
  the live server.

## The docs

- **2026-09-13 — Docs are part of a change, and there are no
  changelogs** ([decision](../decisions/2026-09-13-docs-are-part-of-a-change.md)).
- **2026-09-24 — One fact has one home.** The monoliths were carved into
  typed notes (`docs/Home.md`); a claim the code does not bear out is
  history or gone, never restated.
