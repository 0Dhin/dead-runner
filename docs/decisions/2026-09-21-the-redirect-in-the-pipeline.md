---
kind: decision
title: Shipping the redirect Worker from the deploy pipeline
status: rejected
updated: 2026-09-24
decided: 2026-09-21
supersedes: 
superseded-by: 
source:
  - wrangler.redirect.jsonc
  - .github/workflows/deploy.yml
---

# The redirect in the pipeline — rejected

**Decision.** Not taken. `dead-runner-redirect` is shipped by hand
(`npm run deploy:redirect`) on the day it changes, which should be never;
the pipeline ASSERTS it instead.

**Why.** It has no reason to change when the game does, and a deploy step
that ships an unchanged ten-line Worker on every push to `main` is noise
in a pipeline whose whole job is to be a clear signal. But nothing else
ever looks at the old hostname, so the day it stops answering the only
way anyone finds out is a link that goes nowhere — hence the check, with
a retry, and a message saying to ship it or delete the step if the
hostname was retired on purpose.

**Consequences.** [deploy](../systems/deploy.md). The standings' server
follows the same shape: by hand, asserted by CI.
