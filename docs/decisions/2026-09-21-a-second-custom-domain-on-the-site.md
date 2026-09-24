---
kind: decision
title: The old hostname as a second custom domain on the site's Worker
status: rejected
updated: 2026-09-24
decided: 2026-09-21
supersedes: 
superseded-by: 
source:
  - wrangler.jsonc
---

# A second custom domain on the site's Worker — rejected

**Decision.** Not taken. `runner.dhin.dev` is [a redirect Worker of its
own](2026-09-21-the-redirect-is-a-second-worker.md), never a second
`routes` entry on `dead-runner`.

**Why.** Two hostnames serving the same files is the same site twice: the
canonical tag, `sitemap.xml` and `robots.txt` can each name only one, and
search and links split between them. One canonical host, one redirect.

**Consequences.** `index.html`, `robots.txt` and `sitemap.xml` all name
`breakout.dhin.dev`; [deploy](../systems/deploy.md).
