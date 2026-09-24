---
kind: instrument
title: smoke — the whole app in real time, pressing what a player presses
status: current
updated: 2026-09-24
command: node scripts/smoke.mjs
source:
  - scripts/smoke.mjs
  - scripts/lib/server.mjs
  - src/main.ts
  - src/app/save.ts
---

# smoke — time passing

**What it measures.** Everything the stills freeze on purpose: the frame
loop running, touch, mouse and keyboard, the screens in sequence, a save
across a reload, a whole night. It drives a real Chromium on the real GPU
against a dev server it starts itself, asserts through `window.__zb.state()`
and the DOM, and runs in REAL TIME — which is why anything about time
passing is its to prove and never the stills'
([decision](../decisions/2026-09-15-the-smoke-proves-time-passing.md)).
There is no npm script for it; run it as `node scripts/smoke.mjs`.

**How to run it.** `node scripts/smoke.mjs [--headless] [--url http://localhost:5173]`.
It boots shaped (`?place=street` on every route stretch — a fresh
profile boots on the Lodge, whose one board never clears) and uses
`?keep` where it needs a shaped run written down.

**What it claims.** Each stretch is an assertion; the run is PASS when
every one holds. As of this commit it walks:

- the title: a first tap is a ball for a newcomer, the horde notices,
  the screen leaves; a board under a screen does NOT tick;
- Tonight as a deck: the card at rest is the choice, re-dressed on the
  same layer at the same scroll, the dock following; the four tabs and
  the screens off the collection; Settings as a hub; the menu dolly;
- the loop in real time: the margin dims in flight; touch drag and tap;
  the sound unlocked by the first gesture, the air on, the music between
  boards by default; keyboard; the top edge is the pause and the corner
  glyph is that gesture; a lost WebGL context pauses the board; a mouse
  armed by a click;
- the autopilot finishing a board, the result landing, the score playing
  on a live board, the ceremony's rolled score reaching the sim's;
- the stretch that is not a board: the map, the preview, a draft, a find;
  a night left on the map and mid-board and come back to tick for tick;
  one night at a time; a whole night start to dawn through the real
  screens; the day breaking behind the dawn;
- the profile outliving the tab; a shield earned, equipped, remembered;
  the collection's pages, only what differs drawn; buying asks first;
  giving up behind its confirm (and, since the roguelike, a ball in play
  spent and a fallen left);
- the picker choosing a campaign and the board following; a new player's
  ladder opening on a beaten place; the Relief driving in real time and
  the thumb outranking it; starting over keeping the settings;
  `?unlock` and `?free` unable to touch the player's save; the
  contracts' dot and take; tabs scoped to the top layer; a siege note
  folded across a reload; the pack, a ball spent by being played, bare
  hands on the first board.

**What it cannot feel.** The picture (that is [shots](shots.md)), a sound
heard, a thumb's feel, a phone's battery — `npm run dev` on the LAN and
the `f` readout on the device. It proves time passes; it cannot say
whether the pace is right.
