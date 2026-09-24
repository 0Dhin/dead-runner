---
kind: decision
title: cloudflare/wrangler-action for the deploy step
status: rejected
updated: 2026-09-24
decided: 2026-09-13
supersedes: 
superseded-by: 
source:
  - .github/workflows/deploy.yml
  - package.json
---

# cloudflare/wrangler-action — rejected

**Decision.** Not taken. The pipeline's deploy step is `npx wrangler
deploy`, the wrangler pinned in `package-lock.json`.

**Why.** The action installs its own wrangler, so CI could ship through a
different version than `npm run deploy` uses locally — two paths that can
drift. Running the lockfile's makes them one path.

**Consequences.** [deploy](../systems/deploy.md): `npm run deploy`
remains the manual path and is the same command.
