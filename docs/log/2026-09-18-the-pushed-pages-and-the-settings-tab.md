---
kind: log
title: Tonight as the level select, the pushed pages, and the settings tab's switches
status: current
updated: 2026-09-24
date: 2026-09-18
source:
  - src/ui/screens/tonight.ts
  - src/ui/screens/night.ts
  - src/ui/screens/level.ts
  - src/ui/screens/item.ts
  - src/ui/screens/between.ts
  - src/ui/shell.css
---

# Tonight as the level select, and the settings tab — 2026-09-17 and 18

The screens followed the campaigns ([their log](2026-09-18-campaigns.md)).

- **Tonight became the level select**: a place picker and a difficulty
  Segmented, a shut difficulty shown and disabled, never hidden. The
  Practice screen (W20) went — every night is worth playing now. The
  endings' primary became *Try again* / *Play it again*; the dawn's
  *Opened* list says what a night opened.
- **The map got its second colour**: red for the hard road and nothing
  else; W6 leads with the hard road's price beside its pay, and a special
  is said in its own words.
- **A layer contains its own paint order** (`34de796`). Tonight's tab bar
  drew across the loadout's *Into the night* on a 375 × 667, because
  `.k-tabs`'s `z-index` resolved up in `.sh-root`; `.sh-layer` isolates
  ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)).
- **The survivors' pages** (`140a85d`): the loadout's survivor slot had
  asked how many rows were UNLOCKED, so the slot that teaches you a
  survivor exists stayed shut until you had earned one elsewhere.
- **The rows were photographed** ([the studio's log](2026-09-18-the-studio.md)).
- **The settings tab took the switches** (`140a85d`): pause when you
  leave, shake, drag feel, frame rate, quality — each read live.
  `?quality=` outranks the setting for the harnesses.
- `a8a7ec8` — say what a thing is now, not what it replaced.

System: [shell-and-kit](../systems/shell-and-kit.md).
