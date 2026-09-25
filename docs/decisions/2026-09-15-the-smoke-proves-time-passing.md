---
kind: decision
title: Anything about time passing is the smoke's to prove, and harnesses run headless, one at a time
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - scripts/smoke.mjs
  - scripts/shots.mjs
---

# Anything about time passing is the smoke's to prove, and harnesses run headless, one at a time

**Decision.** A claim about TIME is proved by the real-time
[smoke](../instruments/smoke.md), never the stills, and a tenth-of-a-second
reaction by a cropped frame sequence. Every browser harness takes
`--headless`, keeping the real GPU with no window, and one runs at a time.

**Why.** The stills hold the frame clock, blind to time by construction: the
first board ran under Tonight for as long as the player read, and every still
was correct. Chromium's new headless runs on the RTX through ANGLE (measured
2026-09-23); a headed one tiles in and takes focus, and two harnesses fail each
other, their Vite servers reloading each other's pages.

**Not taken.**
- A stills case with a wait (a still that took longer); time claims in vitest (the sim has no clock).
- One shared long-lived dev server; SwiftShader for headless (the picture is under test).
