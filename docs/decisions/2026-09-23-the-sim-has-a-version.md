---
kind: decision
title: The sim has a version, bumped whenever it plays differently
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/sim/version.ts
  - test/version.test.ts
---

# The sim has a version, bumped whenever it plays differently

**Decision.** `SIM_VERSION` is a number a run on the wire carries. It is
bumped BY HAND whenever the sim, or a table it reads, plays differently — a
tuning change included — and `test/version.test.ts` fails until the new
fingerprint is recorded under the new number. An old number's fingerprint
is never re-recorded.

**Why.** A replay lands on the player's hash only on the sim that played
it, so the standings' server refuses a run from another version with a
refusal of its own and the game says to update, rather than that the run
could not be checked. A tab left open across a deploy and an app-store
build weeks behind the server are the everyday cases. The test plays the
Lodge on every ball, shield and survivor row and folds the hashes into one
fingerprint, so a change that moves play anywhere on the tables is caught
without anyone remembering to look.

**Not taken.** A version derived from a hash of the source (a comment
would bump it); a server that replays on every version it has ever
shipped (a table of sims to keep).

**Consequences.** A bumped version means `npm run api:deploy` in the same
breath as the push, or every run the new game sends is refused; the
version has moved four times on 2026-09-24 alone. Lives in
[the sim](../systems/sim.md) and [standings](../systems/standings.md).
