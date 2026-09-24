---
kind: screen
title: The title — S1 / S2
status: current
updated: 2026-09-24
figma: S1, S2
source:
  - src/ui/screens/start.ts
  - src/ui/screens/murk.ts
  - src/ui/kit/logotype.ts
  - src/main.ts
---

# The title

The doorway: the brand, the horde in the dark, one way in. Its tap is also
the gesture a browser wants before sound and fullscreen, which is why it is
not skipped. `chrome: { opaque: true }` — the renderer rests under it.

**Top to bottom.**
- THE EYE FIELD (`murk.ts`, the `back` layer): four layers of red eyes
  filling the room above the title's block, seeded by the date, turning
  toward the finger, closing in over 48 s, shown as silhouettes when a lamp
  flickers. `thin` for a newcomer (no near layer, no hot pupil). The board's
  red breach line at the foot (`start__breach`).
- Where a WAITING night stands, in the tint (*Halloway Street · board 2 of
  6*, or *· endless*) — only when one waits.
- The LOGOTYPE at a cap of 68, the horde's eyes in the O.
- One line: *The night is waiting where you left it.* / *Drag to move the
  shield. Tap to serve. Hold the line till dawn.* (a newcomer) / *Keep the
  ball in play. Hold the line until morning.*
- **Continue** or **Play** (Filled), then *How to play* (Plain).

**What a tap does.** Play: `onPress` runs synchronously (fullscreen, the
portrait lock), the field notices (`murk.notice`, every eye flares, the
crowd lunges), and 380 ms later `onPlay` — at once under reduced motion.
`onPlay` in `main.ts`: a waiting night → `resume()` (the pause sheet or the
map); a NEWCOMER (no night finished, none waiting) on a plain URL → straight
into the first board of the first open route on Easy, no Tonight, no
loadout; otherwise → Tonight. A URL that shapes the run lands on Tonight
showing it. *How to play* → the [briefing sheet](how-to-play.md).

**Kit.** Logotype, Button; the field and the breach line are the screen's
own art (one of the three screens allowed it).

**Rules.** [The title is the doorway](../decisions/2026-09-23-the-title-is-the-doorway.md) ·
[the logotype is a drawing](../decisions/2026-09-23-the-logotype-is-a-drawing.md) ·
not taken: [tilt parallax](../decisions/2026-09-23-tilt-parallax-on-the-title.md),
[the real street behind the eyes](../decisions/2026-09-23-the-real-street-behind-the-eyes.md),
[a status line](../decisions/2026-09-23-a-status-line-on-the-title.md),
[S3, the paddle serves](../decisions/2026-09-15-the-title-s3-the-paddle-serves.md).

**Replaced** a title with the place and hours over the logo, the lifetime
best and a three-row tutorial, and a static field in the top 40 % —
[log](../log/2026-09-23-the-title-is-the-doorway.md). Both harnesses wait
for the title to leave (`fromTitle`) rather than for a fixed pause.
