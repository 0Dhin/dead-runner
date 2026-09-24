---
kind: decision
title: Playwright's WebKit as the JavaScriptCore for the engine check
status: rejected
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - scripts/engines.mjs
---

# Playwright's WebKit for the engine check — rejected

**Decision.** Not taken. [engines](../instruments/engines.md) runs the
probe on Bun (JavaScriptCore, the TypeScript run directly) and on
WebKit's own `jsc` shell over a bundle Bun builds; Playwright's bundled
WebKit is not used.

**Why.** Playwright's WebKit will not start on this Arch box — it wants
Ubuntu's ICU 74. Bun is JavaScriptCore too, fetched once by `npx bun@1`
if none is on the PATH, and a shell needs no browser at all; `JSC` names
a system one (WebKitGTK's, macOS's) when there is one.

**Consequences.** The check fails if NO JavaScriptCore ran, so a machine
with neither Bun nor a shell cannot pass it silently. What it still
cannot say is anything about an iPhone's own maths library — and the sim
needs none of it.
