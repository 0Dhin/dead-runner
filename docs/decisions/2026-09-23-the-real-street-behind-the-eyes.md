---
kind: decision
title: The real street behind the title's eyes
status: rejected
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/screens/start.ts
  - src/ui/screens/murk.ts
---

# The real street behind the title's eyes

**Decision.** Not taken: the live diorama rendered behind the eye field,
as it is behind every tab.

**Why.** The dark IS the idea — you cannot see them, they can see you —
and this is the one screen where the renderer rests: the title is
`opaque`, measured at 0 draw calls against 25, which a phone's battery
notices. The bodies behind the nearer eyes are blurred shapes shown by a
flickering lamp, which is what fog does to a silhouette.

**Consequences.** `Chrome.opaque` and `Shell.covered()` exist for this
screen. See [the title is the doorway](2026-09-23-the-title-is-the-doorway.md).
