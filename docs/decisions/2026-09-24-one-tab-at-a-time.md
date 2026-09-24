---
kind: decision
title: One tab at a time
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/app/save.ts
  - src/main.ts
---

# One tab at a time

**Decision.** The newest tab of the origin takes the save: it says so on
a `BroadcastChannel` (`claimTab`) before it reads the disk, and any other
tab stops writing on the spot, pauses its board and puts up a card whose
one button reloads it and takes the save back. A sealed session
(`?unlock`, `?free`) neither claims nor yields.

**Why.** Two tabs of the game on one origin share one disk and the last
to write wins — harmless while scrap was the only thing a night changed,
and a way to DUPLICATE the stash the day balls became a thing spent: play
a pack to its end in one tab and the other, still holding the old stash,
writes it back. Claiming BEFORE the read matters: claimed after it, a
night the old tab banked in between was written back over (found in
review).

**Not taken.** A merge by the larger number (the exploit itself); a lock
in storage (a killed tab never releases it).

**Consequences.** `save`, `writeKey` and `removeKey` all stop once
`elsewhere` is set; cloud save, when it comes, is this rule across
devices — a revision the server checks, never a merge. Lives in
[profile-and-save](../systems/profile-and-save.md).
