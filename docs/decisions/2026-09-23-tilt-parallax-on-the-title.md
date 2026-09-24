---
kind: decision
title: Device-tilt parallax on the title's eye field
status: rejected
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/screens/murk.ts
---

# Device-tilt parallax on the title's eye field

**Decision.** Not taken: the eye field's layers moving with the phone's
tilt.

**Why.** iOS asks permission for the motion sensors, and a menu is the
wrong place to ask. The field is alive without it: the eyes turn toward
the finger or the cursor (two custom properties written once a frame, the
turn worked out in CSS), the layers close in over 48 s, a lamp flickers.

**Consequences.** See [the title is the doorway](2026-09-23-the-title-is-the-doorway.md).
