---
kind: decision
title: The horde does not all speak
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/plan.ts
  - test/audio.test.ts
---

# The horde does not all speak

**Decision.** A body is heard by the odds of what it did and what it is
(`THROATS`, `SoundDef.chance`), rolled BEFORE the coalescing so a silent
one counts for nothing: a walker walking in is never heard, a body
deciding on the line moans a third of the time — the moan that means
"coming for you" — and a brute is heard arriving, always, because a brute
arriving is an event. A flinch (`near`) is silent. The murmur carries the
crowd; a moan means one body.

**Why.** A board opens with thirty bodies walking in, and the first cut
groaned for every one: a chorus, not a sound (2026-09-21, `a81db18`).

**Not taken.** A voice cap alone (it would drop the wrong ones); rolling
the odds after the coalescing (a silent body would still fold the next
heard one).

**Consequences.** The seventh pass kept the table and said WHICH voice
each row is ([two voices](2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md)).
Held by `test/audio.test.ts`. Lives in [systems/audio.md](../systems/audio.md).
