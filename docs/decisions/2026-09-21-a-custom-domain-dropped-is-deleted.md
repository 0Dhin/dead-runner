---
kind: decision
title: A custom domain dropped from a config is deleted — ship its claimer next
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes: 
superseded-by: 
source:
  - wrangler.jsonc
  - wrangler.redirect.jsonc
  - .github/workflows/deploy.yml
---

# A custom domain dropped from a config is deleted

**Decision.** When a hostname leaves one wrangler config, the Worker that
claims it next is deployed IMMEDIATELY after, and anything asserted about
the hostname within a minute of the move sits in a retry loop.

**Why.** Measured 2026-09-21: removing `runner.dhin.dev` from
`wrangler.jsonc` and deploying did not leave the domain attached to be
reassigned later — it took the DNS record with it, and the hostname
stopped resolving until the redirect Worker claimed it. And for about a
minute after a custom domain changes hands the edge can answer a 500 from
a node caught mid-handover.

**Not taken.** Reassigning the domain in the dashboard first (the
account's token is `zone (read)`; the point of `custom_domain: true` is
that no dashboard trip is needed); leaving both configs naming it (two
Workers cannot own one hostname).

**Consequences.** The pipeline's redirect check retries ten times six
seconds apart for the same reason its bundle check does
([deploy](../systems/deploy.md)).
