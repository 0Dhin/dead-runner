---
kind: decision
title: Harnesses run headless on the real GPU, one at a time
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - scripts/lib/server.mjs
---

# Harnesses run headless on the real GPU, one at a time

**Decision.** Every browser harness ([shots](../instruments/shots.md),
[smoke](../instruments/smoke.md), [studio](../instruments/studio.md),
[sounds](../instruments/sounds.md), [lift](../instruments/lift.md)) takes
`--headless`, which keeps the REAL GPU and opens no window; that is how
one is run while someone is at the desktop. Headed stays the default.
Only one harness runs at a time.

**Why.** Measured 2026-09-23 on Chromium 152: the new headless runs on
the RTX 3070 through ANGLE — the smoke all clean, the Tonight stills 8/8.
Before that, headless meant SwiftShader, so every harness had to be
headed, and a headed Chromium tiles into the desktop and takes focus: two
headed harnesses fail each other, and one fails whoever is working beside
it. Every harness starts its own Vite (`startServer`, the URL parsed from
Vite's output so a server left behind by a killed run can never block
this one; the tree detached so it stops together), and two servers
watching one `src/` reload each other's pages.

**Not taken.** A shared long-lived dev server for all harnesses
(`--url` exists for a hand-run one, but a harness that assumes one is
running fails on a fresh machine); SwiftShader for headless (the picture
is the thing being tested).

**Consequences.** `browserOptions(exec, headless)` is the one launcher,
`ZB_CHROME` names the binary; `npm run kit` is always headless. A memory
note for the user's assistant says the same: harnesses one at a time,
headless.
