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

**What it measures.** The leaderboard's whole trust is a server (a
Worker, V8) replaying a phone's run (an iPhone, JavaScriptCore) to the
same hash ([standings](../systems/standings.md)), and the engines' own
`Math.sin`, `cos` and `hypot` DIFFER — which is why [the
sim](../systems/sim.md) computes with `sim/exact.ts` (`+ − × ÷` and
`sqrt`, which IEEE 754 rounds exactly everywhere). The probe
(`engines-probe.ts`, no node and no DOM in it) plays the Last Lodge on
every ball, shield and survivor row with the SCRIPTED player (`follow` in
`test/helpers.ts` — comparisons and arithmetic, where the autopilot uses
`Math.atan2`) and prints each run's state hash every twenty-five seconds
of play, so a divergence says roughly when. `engines.mjs` runs it on

- `node` — V8, the TypeScript run directly; the Worker's engine;
- `bun` — JavaScriptCore, the TypeScript run directly (`BUN`, a `bun` on
  the PATH, or fetched once by `npx bun@1` into npx's own cache);
- `jsc` — WebKit's own shell, on the bundle Bun builds (`JSC`, a `jsc` on
  the PATH, WebKitGTK's or macOS's framework copy);

and compares the lines. About five seconds.

**How to run it.** `npm run engines`, whenever the sim changes how it
computes anything. Env: `BUN`, `JSC` to name the binaries.

**What it claims.** Every engine plays every run to the same hash. It
FAILS if any line of play differs between engines, or if no
JavaScriptCore ran at all (nothing was compared). The `Math` line — each
engine's own sin, cos, hypot and pow over the same inputs, beside
`exact.ts`'s — is printed per engine and not compared: the first may
differ, the second may not.

**What it cannot feel.** An iPhone's own maths library — only a device
can — and the sim needs none of it. Whether the SIM VERSION moved: a
tuning change that plays differently is `test/version.test.ts`'s to
catch (the fingerprint), and [the deploy](../systems/deploy.md) holds the
server to the game's number. Playwright's WebKit is not the shell used
because [it will not start on this
box](../decisions/2026-09-23-playwrights-webkit-for-the-engine-check.md).
