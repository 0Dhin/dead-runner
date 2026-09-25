---
kind: log
title: The title as the doorway — the eye field alive, the logotype drawn, a first tap a ball
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/ui/screens/start.ts
  - src/ui/screens/murk.ts
  - src/ui/kit/logotype.ts
  - scripts/logo.mjs
  - src/main.ts
---

# The title as the doorway — 2026-09-23

`79efec4`. Tonight had been the home since the level select, and the start
menu still said *Play Night One*, named a place before anything was
chosen, showed a lifetime best that meant nothing and listed three
gestures under the logo ([decision](../decisions/2026-09-23-the-title-is-the-doorway.md)).

- **The eye field, alive.** The first was 24 pairs in the top 40 % of the
  frame that drifted two pixels and blinked — beautiful up close,
  wallpaper at a glance, too small on a phone and spread thin on a desktop.
  It fills the room above the title now, watches the finger, closes in and
  notices when Play is pressed. Not taken:
  [the real street behind the eyes, tilt parallax, a status line](../decisions/2026-09-23-the-title-is-the-doorway.md).
- **Three ways out of one button.** A waiting night had opened Tonight,
  which offered Continue again; now it is *Continue* straight in, and a
  newcomer's Play is a ball. `RunActions.onPress` is called in the tap
  because fullscreen needs the gesture; both harnesses wait for the title
  to leave rather than a fixed pause.
- **The logotype became a drawing.** Typed in `--font-ui` it was a
  different logo on every device, and on a Linux desktop an Arial clone at
  700 for the 900 asked — measured through the DevTools protocol. `npm run
  logo` reads Inter Black glyph by glyph (opentype.js has not got every
  GSUB lookup Inter uses) ([decision](../decisions/2026-09-23-the-title-is-the-doorway.md)).

Screen: [title](../screens/title.md).
