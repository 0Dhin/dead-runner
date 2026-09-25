---
kind: decision
title: The deploy runs from a workflow in the repo, and is verified by content type in a retry loop
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - .github/workflows/deploy.yml
  - wrangler.jsonc
---

# The deploy runs from a workflow in the repo, and is verified by content type in a retry loop

**Decision.** A workflow gated on `npm run check` runs the lockfile's
`wrangler deploy`, then checks in a retry loop that the live HTML names this
build's bundle and serves it as JavaScript, with a missing asset as the
negative control. Lives in [deploy](../systems/deploy.md).

**Why.** `not_found_handling` is `single-page-application`, so every missing
path answers 200 `text/html` and a status check always passes. The edge is
eventually consistent: the HTML can be new while the asset beside it still
falls through to the fallback, and an unlooped check reported an outage that
was not there. A missing secret FAILS the run rather than skipping the deploy.

**Not taken.**
- Workers Builds: no secret needed, but on the sibling project it silently did not fire for a push, and the cause could not be diagnosed from a terminal.
- `cloudflare/wrangler-action`: it installs its own wrangler, so CI and `npm run deploy` could drift.
- Status codes, a fixed sleep, or dropping the negative control.

**Consequences.** Every later live check (the redirect, the API's health) is
written the same way.
