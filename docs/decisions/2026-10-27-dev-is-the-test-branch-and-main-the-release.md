---
kind: decision
title: dev is the test branch and ships the site; main is the release and pushes a Wavedash build
status: superseded
updated: 2026-10-27
decided: 2026-10-27
supersedes:
superseded-by: 2026-10-27-the-standings-server-follows-main.md
source:
  - .github/workflows/deploy.yml
  - src/sim/version.ts
---

# dev is the test branch, and main the release

**Decision.** A push to `dev` runs the gate, deploys the site
(`breakout.dhin.dev`) and checks it live as before. A push to `main` runs
the gate and pushes the same build to Wavedash, unpublished; it never
touches the site and needs no Cloudflare secret. Publishing stays a hand
step, and nothing in CI runs `wavedash publish`. Lives in
[deploy](../systems/deploy.md).

**Why.** The Wavedash build is the release: immutable, published by hand,
and what the store page's players load, so it wants a branch that moves
only when a build is meant for them. The site deploys in a minute and is
checked live, so it is where a change is played first, before it is merged
up. One workflow, one gate and one message keep the two from drifting.

**Not taken.**
- Both targets on `main`, as before: every push was a release candidate,
  and nothing was tried live before Wavedash had it.
- Two workflow files: the checkout, the gate, the standings check and the
  message would be written twice.
- Publishing from CI: a published build is what players load, and a red
  check after the push is a reason not to.

**Consequences.** Whoever plays at `breakout.dhin.dev` plays `dev`.

The standings' server is one Worker on one database
(`breakout-api.dhin.dev`), shipped by hand with `npm run api:deploy`, and
it serves both the site's build and the Wavedash build. It replays on the
`SIM_VERSION` compiled into it and refuses any other with 409 `version`
(`api/lodge.ts`, `api/worker.ts`). So while dev carries a bump that main
does not, only one of the two can lodge runs, and the branch whose sim the
server does not serve goes red on its next push. **A `SIM_VERSION` bump
lands on dev and main together, with `api:deploy` in the same breath**, and
the build main pushed is published right after it: until then the
published build is the version behind.

**Open.** The other way out is a second API for dev — its own Worker,
database and hostname, and the dev lane's build pointed at it — which lets
a bump sit on dev alone. It costs a second Paid-plan Worker and splits the
standings, and is not built.
