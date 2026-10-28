---
kind: decision
title: dev is the test branch and ships the site; main is the release, pushes a Wavedash build, and the standings' server follows it
status: accepted
updated: 2026-10-27
decided: 2026-10-27
supersedes: 2026-10-27-dev-is-the-test-branch-and-main-the-release.md
superseded-by:
source:
  - .github/workflows/deploy.yml
  - src/sim/version.ts
---

# dev is the test branch, main the release, and the standings follow main

**Decision.** A push to `dev` runs the gate, deploys the site
(`breakout.dhin.dev`) and checks it live. A push to `main` runs the gate
and pushes the same build to Wavedash, unpublished; publishing stays a hand
step. The one standings' server (`breakout-api.dhin.dev`) FOLLOWS `main`: a
`SIM_VERSION` bump is shipped to it with `npm run api:deploy` when the bump
reaches `main`, never from `dev`. CI holds main to the server's sim and
fails on a mismatch; on dev it warns and says so in the Discord message.
Lives in [deploy](../systems/deploy.md).

**Why.** Zero's call: Wavedash is the game, and the site is only where a
change is played first, so its standings and its ladder do not matter. The
server replays on the one sim compiled into it and refuses any other with
409 `version`, so while dev carries a bump main does not, it can serve only
one of the two — and it serves the build players load. The branches split
as before: the Wavedash build is immutable and published by hand, so it
wants a branch that moves only when a build is meant for players; the site
deploys in a minute and is checked live.

**Not taken.**
- A bump lands on dev and main together, with `api:deploy` in the same
  breath ([superseded](2026-10-27-dev-is-the-test-branch-and-main-the-release.md)):
  a bump could not be played on the test site before it was released, and
  dev went red over a server that is main's.
- A second API for dev — its own Worker, database and hostname, the dev
  build pointed at it: Zero does not want one. It is a second Paid-plan
  Worker and split standings, for a ladder that does not matter.
- Failing dev on a mismatch: dev would stay red for as long as a bump waits
  for main, and red means a broken build.
- Both targets on `main`, two workflow files, publishing from CI — as
  before: nothing tried live first; the gate and the message written twice;
  a red check after the push is a reason not to publish.

**Consequences.** Whoever plays at `breakout.dhin.dev` plays `dev`. After a
`SIM_VERSION` bump on dev, the test site's runs get 409 until the bump
ships to main plus `npm run api:deploy`, and that is accepted. The server
is never shipped from dev: the published build's runs would be the ones
refused. The build main pushed is published right after `api:deploy`;
until then the published build is the version behind.
