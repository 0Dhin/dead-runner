---
kind: decision
title: A SIM_VERSION bump ships the server with the game
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - src/sim/version.ts
  - test/version.test.ts
  - .github/workflows/deploy.yml
  - api/worker.ts
---

# A SIM_VERSION bump ships the server with the game

**Decision.** Whenever the sim, or a table it reads, plays differently —
a tuning change included — `SIM_VERSION` is bumped by hand, the new
fingerprint is recorded in `test/version.test.ts` (which fails until it
is, and never re-records an old number's), and `npm run api:deploy` goes
in the same breath as the push to `main`.

**Why.** The standings' server replays a run on the game's own sim and
refuses a run from another version, so a server a version behind refuses
every run the new game sends — silently, from the player's side. The
server ships by hand (it has no reason to change when the game does), so
the only thing that makes a forgotten deploy visible is the pipeline:
`/v1/health` answers the version it replays on, and CI fails a `main`
whose game plays another.

**Not taken.** Deploying the API from the pipeline on every push (a
replay server redeployed for a CSS change is noise, and a migration is
not a thing to run unattended); a server that accepts any version and
replays on the one it has (a hash it cannot reach would be refused as a
forgery).

**Consequences.** [deploy](../systems/deploy.md) has the order;
[engines](../instruments/engines.md) proves the sim computes alike where
it matters; the version is what makes an old tab and an app-store build
say "update" rather than "could not check".
