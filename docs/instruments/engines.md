---
kind: instrument
title: engines — does every JavaScript engine play the same game
status: current
updated: 2026-09-24
command: npm run engines
source:
  - scripts/engines.mjs
  - scripts/engines-probe.ts
  - src/sim/exact.ts
  - test/helpers.ts
---

# engines — one sim on V8 and JavaScriptCore

**What it measures.** The standings' trust is a server (a Worker, V8)
replaying a phone's run (an iPhone, JavaScriptCore) to the same hash, and
the engines' own `Math.sin`, `cos` and `hypot` differ — which is why
[the sim](../systems/sim.md) computes with `sim/exact.ts`. The probe
(`engines-probe.ts`, no node and no DOM) plays the Lodge on every ball,
shield and survivor row with the SCRIPTED player (`follow` in
`test/helpers.ts`, arithmetic where the autopilot uses `Math.atan2`) and
prints each run's hash every twenty-five seconds of play, so a divergence
says roughly when. It runs on `node` (V8), `bun` (JavaScriptCore; `BUN`, a
`bun` on the PATH, or fetched once by `npx bun@1`) and `jsc` (WebKit's own
shell; `JSC` or one on the PATH), and compares. About five seconds.

**How to run it.** `npm run engines`, whenever the sim changes how it
computes anything.

**What it claims.** Every engine plays every run to the same hash; it FAILS
on any difference, or if no JavaScriptCore ran. Each engine's own `Math`
line is printed beside `exact.ts`'s and not compared.

**What it cannot feel.** An iPhone's own maths library, which the sim needs
none of. Whether the play moved — that is `test/version.test.ts`'s
fingerprint. Playwright's WebKit is not the shell used because
[it will not start on this box](../decisions/2026-09-13-the-sim-never-imports-three.md).
