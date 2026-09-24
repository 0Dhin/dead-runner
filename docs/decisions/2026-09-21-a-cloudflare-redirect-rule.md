---
kind: decision
title: A Cloudflare Redirect Rule for the old hostname
status: rejected
updated: 2026-09-24
decided: 2026-09-21
supersedes: 
superseded-by: 
source:
  - redirect/worker.js
---

# A Cloudflare Redirect Rule — rejected

**Decision.** Not taken. The old hostname is [a Worker](2026-09-21-the-redirect-is-a-second-worker.md),
which costs an invocation per request that a rule would not.

**Why.** A Redirect Rule needs a proxied DNS record for the hostname and
the rule itself, and this account's wrangler token is `zone (read)` with
no DNS write — so both are dashboard work, and neither would be in the
repo. A Worker custom domain creates its own record and certificate on
deploy, which keeps the whole redirect reproducible from
`npm run deploy:redirect`.

**Consequences.** [deploy](../systems/deploy.md).
