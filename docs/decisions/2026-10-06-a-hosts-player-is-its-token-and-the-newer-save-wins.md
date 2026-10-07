---
kind: decision
title: A host's player is its token, and the newer save wins
status: accepted
updated: 2026-10-06
decided: 2026-10-06
supersedes:
superseded-by:
source:
  - api/jwt.ts
  - api/players.ts#who
  - src/app/cloud.ts
---

# A host's player is its token, and the newer save wins

**Decision.** Under a host the standings' server knows a player by the
host's signed token, verified on every call, and never issues them a key;
the save is a file in the host's cloud, the disk first, and at boot the
copy with the newer `savedAt` is written over the other whole. Lives in
[the host](../systems/host-wavedash.md), [standings](../systems/standings.md)
and [profile and save](../systems/profile-and-save.md).

**Why.** The host's frame runs at a new origin for every build, so a key
or a save in `localStorage` lasts exactly one upload. A token the host
re-mints is nothing to lose, and one subject is one row however many
devices. One tab already wins the disk outright; two copies of a profile
have no sensible merge (a stash spent on one device and earned on another
is not a sum), so the newer copy wins the same way.

**Not taken.**
- A key re-issued to a host's player at each boot: it would invalidate the
  key on their other device, and still be one more thing to lose.
- Booting on the disk and swapping the cloud's profile in when it arrives:
  faster to the first frame, but everything that holds the profile would
  have to let go of it.
- Merging the two copies: no rule survives the stash.
- The suspended night in the cloud: a lost one costs a night, and an input
  log is not worth a conflict rule.
