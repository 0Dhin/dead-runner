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
not skipped. The renderer rests under it (`chrome.opaque`).

**Top to bottom.**
- THE EYE FIELD (`murk.ts`): layers of red eyes filling the room above the
  title, seeded by the date, turning toward the finger, closing in, shown
  as silhouettes when a lamp flickers — `translate`, `scale` and `opacity`
  only, off under reduced motion. The breach line at the foot.
- Where a waiting night stands, in the tint — only when one waits.
- THE LOGOTYPE, the horde's eyes in the O.
- One line.
- **Continue** or **Play** (Filled), then *How to play* (Plain).

**What a tap does.** Play: `onPress` runs in the tap (fullscreen needs the
gesture), the field notices (every eye flares, the crowd lunges), and 380 ms
later `onPlay`: a waiting night → `resume()`; a NEWCOMER on a plain URL →
straight into the first board of the first open route on Easy; otherwise →
Tonight. A URL that shapes the run lands on Tonight showing it, which is why
every harness waits for the title to leave (`fromTitle`). *How to play* →
[the briefing](how-to-play.md).

**Kit.** Logotype, Button; the field is the screen's own art.

**Rules.** [the title is the doorway, the logotype is a drawing](../decisions/2026-09-23-the-title-is-the-doorway.md) ·
not taken: [tilt parallax, the real street behind the eyes, a status line, S3, the paddle serves](../decisions/2026-09-23-the-title-is-the-doorway.md).
