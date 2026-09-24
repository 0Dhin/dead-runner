---
kind: decision
title: Cloudflare Workers Builds for the deploy
status: rejected
updated: 2026-09-24
decided: 2026-09-13
supersedes: 
superseded-by: 
source:
  - .github/workflows/deploy.yml
---

# Cloudflare Workers Builds for the deploy — rejected

**Decision.** Not taken. The deploy runs from a GitHub Actions workflow
in the repo, gated on `npm run check`, with a Cloudflare API token as a
repository secret.

**Why.** Workers Builds would need no secret at all — and on the sibling
project in this same account it silently did not fire for one push: no
build, no version, nothing wrong with the commit, and because the Builds
API rejects the wrangler OAuth token the cause was never diagnosable from
a terminal. A deploy that can fail invisibly is worse than one that costs
a secret; in the repo, a failure is a red mark on the commit that caused
it, and a missing secret FAILS the run rather than skipping the deploy.

**Consequences.** [deploy](../systems/deploy.md).
