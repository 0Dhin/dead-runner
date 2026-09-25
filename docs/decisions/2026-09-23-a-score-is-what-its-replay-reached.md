---
kind: decision
title: A score is only what its replay reached, and the sim has a version
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/meta/lodge.ts
  - src/sim/version.ts
---

# A score is only what its replay reached, and the sim has a version

**Decision.** The server replays a Lodge run's input log on the game's own sim
and ranks the REPLAY's score, refusing a hash it does not reach. `SIM_VERSION`
is bumped by hand whenever play changes, another version's run is refused, and
the API ships with that push. Lives in [standings](../systems/standings.md).

**Why.** A board a browser can post to fills with forged scores in days; a
replay is the only check a web game can make. A replay reaches the player's
hash only on the sim that played it, so a version says "update" instead of
"could not check"; `test/version.test.ts` folds the Lodge on every row into
one fingerprint and fails until a new version records it. The server ships by
hand, so CI holds `/v1/health` to the game's version.

**Not taken.**
- Trusting a posted score; Game Center or Play Games as the backend (they may mirror it).
- A version hashed from the source (a comment would bump it); a server keeping every old sim.
- Deploying the API on every push (a migration is not a thing to run unattended).
- W16's histogram of the day: a list with your row says the same, and a histogram needs a field of hundreds.

**Consequences.** The replay stops a forged score, not a bot-played one; the
log is dropped after the replay.
