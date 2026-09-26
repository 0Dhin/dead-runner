---
kind: log
title: Survivors move their own way, and the robot's feet stop whining
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/render/bearer.ts
  - src/render/paddle.ts
  - src/config/audio.ts
---

# Survivors move their own way, and the robot's feet stop whining

The user asked for survivors that move differently and carry character
traits, and for the robot's sound, annoying as it moved, to be greatly
improved. Looked at first: every role ran the same pose generators with
other numbers; the Camp's display pose was one pose for everyone; traits and
builds moved nothing. The robot's step was a rising whine, a hiss and a
steel clank on every stride. Five ideas and three sounds were proposed; the
user took all five and the tuned step.

Built: a step style, a show idle and a cheer per role on `Motion`; a manner
per person off their build's weight and their traits (`mannerOf`, the look
now keyed on the traits); the idles between the ball's tosses, the role's
and a trait's habit on alternate tosses, with the free right hand; the
cheers with the free left arm on a cleared board; the machine's stop-motion
and its jolt; `PaddleRig.hour` for the owl and the lark.

Probed headless on the line-up, each role on show and walking: the Keeper's
pat, the Brawler's guard, the Scout's hand to the brow and the machine's
self-test read; the Sentry's tap first landed as a fist by the face and was
brought across to the chest. The robot's old step measured 0.54 s long
(the clank ringing), the new one 0.09 s and 3 dB down, the most tonal of the
feet (`npm run sounds`). A still cannot see a step style or a cheer; those
are the eye's on the dev server. [Bearer](../systems/render-bearer.md) ·
[decision, movement](../decisions/2026-09-26-a-survivor-moves-as-who-they-are.md) ·
[decision, the feet](../decisions/2026-09-26-a-machines-footfall-is-a-note.md).
