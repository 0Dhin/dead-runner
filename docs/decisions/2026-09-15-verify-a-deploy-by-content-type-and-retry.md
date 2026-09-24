---
kind: decision
title: Verify a deploy by content-type and bundle name, in a retry loop
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes: 
superseded-by: 
source:
  - .github/workflows/deploy.yml
  - wrangler.jsonc
---

# Verify a deploy by content-type and bundle name, in a retry loop

**Decision.** A deploy is verified by ONE proposition tested as one: the
live site serves THIS build's bundle (the filename the build emitted is
the filename in the live HTML) AS JavaScript (the asset's content-type),
with a negative control (a deliberately missing asset must come back as
HTML), and both halves inside a loop of ten tries six seconds apart.

**Why.** `not_found_handling` is `single-page-application`, so every
missing path — a typo'd filename included — answers 200 `text/html`; a
status-code check always passes. And Cloudflare's edge is eventually
consistent: on 2026-09-15 the HTML check passed on a node holding the new
deploy while the asset fetch 0.6 s later hit one that did not, fell
through to the fallback, and the pipeline reported an outage that was not
there. The retry used to cover only the HTML.

**Not taken.** Status codes; a fixed sleep before the check (a genuinely
broken deploy should still fail, it just takes a minute to say so);
skipping the negative control (without it the check could quietly start
passing for the wrong reason).

**Consequences.** Every later check the pipeline makes — the redirect,
the API's health — is written the same way. The Discord message says
THREE outcomes, because a failure after wrangler landed is the opposite
worry from a failure before it ([deploy](../systems/deploy.md)).
