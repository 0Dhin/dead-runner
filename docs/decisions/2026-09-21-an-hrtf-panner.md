---
kind: decision
title: An HRTF panner for the lane
status: rejected
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/audio.ts
  - src/config/audio.ts
---

# An HRTF panner for the lane

**Decision.** Not taken: a head-related (`PannerNode` HRTF) spatializer.
The lane is heard from the bearer's place through a `StereoPanner` by x
and ONE lowpass by depth, with the gain and the room send following depth
(`mix.spatial`: pan `width`, `nearCut` → `farCut`, `farGain`,
`nearSend` → `farSend`).

**Why.** An HRTF panner is expensive on a phone — the whole budget is a
phone — and wrong for a camera that never turns: the lane has an x and a
distance, and nothing else about it moves. A lowpass by depth says
"further up the lane" the way the murk does for the eye.

**Where the alternative lives.** [systems/audio.md](../systems/audio.md),
the engine.
