---
kind: decision
title: A lost WebGL context pauses the board
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
  - src/main.ts
  - scripts/smoke.mjs
---

# A lost WebGL context pauses the board

**Decision.** The stage reports a context loss (`lost()`, `onContext`);
the app pauses a running board on it whatever `pauseOnLeave` says, and
the restore leaves it paused. The frame loop's `live` gate carries
`!stage.lost()` as well.

**Why.** three heals the picture on its own (it `preventDefault`s the
loss and re-uploads everything on the restore; `render()` is a no-op
between), but it cannot know this is a game: ungated, the loop goes on
walking the horde into a breach line nobody can see. `pauseOnLeave` is
about a player who looked away; this player is still here, looking at a
blank street. The picture coming back is not permission to resume a
rally, and the pause sheet is already the way back in.

**Not taken.** Trusting three's recovery alone (the sim kept ticking). A
hidden-tab rule (the tab is not hidden). Resuming on the restore (the
player did not ask to).

**Consequences.** A restore re-sizes the drawing buffer — unless the
canvas has left the document, which is how the studio ends a session
(sizing a disposed renderer took the page down mid-harness). Only a real
browser can prove it: `scripts/smoke.mjs` through `WEBGL_lose_context`.
Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
