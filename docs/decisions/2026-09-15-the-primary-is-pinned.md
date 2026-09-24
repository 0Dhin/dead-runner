---
kind: decision
title: The primary is pinned, and the map's way out is the nav bar's
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/screens/run.ts
  - src/ui/screens/draft.ts
  - src/ui/screens/night.ts
---

# The primary is pinned, and the map's way out is the nav bar's

**Decision.** Every overlay's action sits at the FOOT of the screen, where
a thumb is; the map's *Leave* (now *Tonight*, since a night is kept rather
than left) is the nav bar's leading slot rather than a Gray bar at the
bottom.

**Why.** The primary sat under the content and so at a different height on
every screen of the night. On the map the one action you least want
pressed had the most reachable place on the screen; the map has no Filled
button at all — its action is a road.

**Consequences.** `.dr__foot`, `.run__foot` and `.lv-foot` are pinned
regions; the item pages put their one action under the name instead, in
view before any scroll. One Filled button per screen, never two.
Lives in [the shell and the kit](../systems/shell-and-kit.md).
