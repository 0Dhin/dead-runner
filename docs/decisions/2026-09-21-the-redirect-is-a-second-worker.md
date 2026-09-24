---
kind: decision
title: The old hostname is a second Worker that only redirects
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes: 
superseded-by: 
source:
  - wrangler.redirect.jsonc
  - redirect/worker.js
  - wrangler.jsonc
---

# The old hostname is a second Worker

**Decision.** `runner.dhin.dev`, the site's hostname until 2026-09-21,
belongs to `dead-runner-redirect` (`wrangler.redirect.jsonc`,
`redirect/worker.js`): ten lines that 301 every request to
`breakout.dhin.dev` with the path and the QUERY carried over, no assets,
no bindings, shipped by hand with `npm run deploy:redirect`.

**Why.** Links, bookmarks and whatever Google indexed point at the old
name, so it has to answer. The query has to survive because the game
reads its options off it: a shared `?place=park&tier=hard` link that
arrived without its query would land on a different night than it named.
A Worker custom domain makes its own DNS record and certificate on
deploy, which keeps the whole redirect reproducible from one command on
an account whose token cannot write DNS.

**Not taken.** [A second custom domain on the site's
Worker](2026-09-21-a-second-custom-domain-on-the-site.md); [a Cloudflare
redirect rule](2026-09-21-a-cloudflare-redirect-rule.md); [shipping the
redirect from the pipeline](2026-09-21-the-redirect-in-the-pipeline.md);
a TypeScript Worker (neither tsconfig covers a Worker, and ten lines with
no imports do not earn a third project).

**Consequences.** CI asserts the redirect still answers 301 with the
query intact, because nothing else ever looks at it; the player's save
did not move with the site and cannot ([deploy](../systems/deploy.md)).
