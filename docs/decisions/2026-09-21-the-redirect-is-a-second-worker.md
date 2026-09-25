---
kind: decision
title: The old hostname is a second Worker that only redirects, shipped by hand and asserted by CI
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - wrangler.redirect.jsonc
  - redirect/worker.js
---

# The old hostname is a second Worker that only redirects, shipped by hand and asserted by CI

**Decision.** `runner.dhin.dev` is a ten-line Worker that 301s to
`breakout.dhin.dev` with the path and query, shipped by hand and asserted by
CI; a hostname's next claimer deploys right after it leaves a config. Lives in
[deploy](../systems/deploy.md).

**Why.** Old links must answer, and the game reads its options off the query,
so a shared `?place=park&tier=hard` must arrive intact. A Worker custom domain
makes its own DNS record and certificate, so the redirect is reproducible from
one command on a token that cannot write DNS. Dropping a custom domain from a
config DELETED its DNS record on the next deploy (measured), and for about a
minute after a handover the edge can answer 500 — so the check retries.

**Not taken.**
- A second custom domain on the site's Worker: the same site twice, and the canonical tag, sitemap and robots can name only one.
- A Cloudflare Redirect Rule: a proxied record and a rule, both dashboard work on a `zone (read)` token, neither in the repo.
- Shipping it from the pipeline: an unchanged Worker redeployed on every push is noise.
- A TypeScript Worker: ten lines with no imports do not earn a project.

**Consequences.** The player's save did not move with the site and cannot
(`localStorage` is per origin).
