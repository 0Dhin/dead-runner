---
kind: decision
title: The title is the doorway, a first tap is a ball, and the logotype is a drawing
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/screens/start.ts
  - src/ui/screens/murk.ts
---

# The title is the doorway, a first tap is a ball, and the logotype is a drawing

**Decision.** The title is the logotype with the horde's eyes in its O, one
line, Play and How to play: Play opens Tonight, a waiting night is Continue, a
newcomer goes straight into the first board. The eye field is alive; the
wordmark is a drawing. Lives in [the title](../screens/title.md).

**Why.** The eyes ARE the zombies — you cannot see them, they can see you. The
tap is the gesture a browser wants before sound and fullscreen, so the screen is
not skipped. Typed in the platform's font stack the logo was a different logo
on every device and an Arial clone on Linux, and at 62 px it overflowed every
phone under 393; a drawing just scales. Inter is OFL, so its glyphs may be art.

**Not taken.**
- The real street behind the eyes (the dark is the idea, and the title draws 0 calls against 25).
- Device-tilt parallax (iOS asks permission, and a menu is the wrong place to ask).
- A status line of what is waiting (Tonight carries it).
- S3, the paddle serving on a title with no button (a screen with nothing to press).
- A webfont (a binary and a round trip); a CSS drop-shadow for the eyes.

**Consequences.** A shaped URL lands on Tonight, so every harness does; they
wait for the title to leave.
