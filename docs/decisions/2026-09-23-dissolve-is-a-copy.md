---
kind: decision
title: The street dissolves between places, and the dissolve is a copy
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - src/render/dissolve.ts
  - src/config/render.ts
  - src/main.ts
---

# The street dissolves between places, and the dissolve is a copy

**Decision.** A card coming to rest on Tonight re-dresses the board under
the page; the picture as it stood is rendered once, copied onto a 2D
canvas over the scene, and faded off the new board over half a second as
a Web Animation.

**Why.** A re-dress is a cut — one frame the Street, the next the Park,
its set, sky and hour all at once — under a scrim that lets a fifth of it
through, and the one thing on the page meant to be felt rather than read
jumped every time a card landed. A copy, because the dresser rebuilds the
new set into the same meshes: once re-dressed, the old place exists
nowhere but in the pixels. The fade is opacity on a layer of its own, run
by the compositor, so the re-dress's long task (58–91 ms at a 4× throttle)
cannot stutter it. Half a second is a place changing under a page being
read; longer and the dock names the new place while the street shows the
old.

**Not taken.** Blending two boards in the renderer (there is no second
board). Copying the drawing buffer at device pixels (four times the copy
under a scrim for nothing anyone could see). Fading on the next frame (a
re-dress's first frame may be one the pace skips, so the veil waits two).

**Consequences.** A second choice inside a fade copies what is on screen
at the held picture's opacity. The trick — an unpreserved buffer is
intact until the task ends — is what the [live
hero](2026-09-24-live-hero-one-renderer-in-shell.md) reuses. Lives in
[the stage and the camera](../systems/render-stage-and-camera.md).
