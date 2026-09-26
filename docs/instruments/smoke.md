---
kind: instrument
title: smoke — the whole app in real time, pressing what a player presses
status: current
updated: 2026-09-25
verified: 8f6fbfac38
command: node scripts/smoke.mjs
source:
  - scripts/smoke.mjs
  - scripts/lib/server.mjs
---

# smoke — time passing

**What it measures.** Everything the stills freeze on purpose: the frame
loop running, touch, mouse and keyboard, the screens in sequence, a save
across a reload, a whole night. It drives a real Chromium on the real GPU
against a dev server it starts, asserts through `window.__zb.state()` and
the DOM, and runs in REAL TIME — so anything about time passing is its to
prove and never the stills' ([decision](../decisions/2026-09-15-the-smoke-proves-time-passing.md)).

**How to run it.** `node scripts/smoke.mjs [--headless] [--url …]`. It asks
for `?place=street` on every route stretch and uses `?keep` where a shaped
run must be written down.

**What it claims.** Each stretch is an assertion; PASS is every one:
- the title: a newcomer's first tap is a ball; a board under a screen does
  NOT tick;
- Tonight: the card at rest is the choice, on the same layer at the same
  scroll; the tabs, Settings, the menu dolly;
- the loop: the margin dims in flight; touch, mouse and keys; the sound
  unlocked by the first gesture; the top edge and the corner glyph pause; a
  lost WebGL context pauses the board;
- a board finished, the ceremony's rolled score reaching the sim's, the
  score's cues playing on a live board;
- the map, the preview, a draft, a find; a night left mid-board and come
  back to tick for tick; one night at a time; a whole night to dawn;
- a sheet put away every way it says, in real time: a short drag springs
  back, one past its line goes the way it came and leaves nothing behind,
  Escape and a tap outside put it away, and the pause ignores a tap on the
  board behind it ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md));
- the profile outliving the tab; buying asks first; a night opening on the
  kit's ball with the bag handed to the board, and the HUD's ball switching
  it while it waits and back, nothing spent — counted by the sim's own bag
  (`state().bag`), since the run's is settled only when a board ends;
  giving up with nothing lost spending nothing and leaving whoever went out
  on the road with the bag, and the next night there clears their board and
  brings them home; the Relief driving and the thumb outranking it;
  starting over keeping the settings; `?unlock` and `?free` unable to touch
  the save; a siege note folded across a reload; bare hands on the first
  board.

A context with no save is a new game on a FIXED seed (`seedGames`: seed 7,
at the save's version), so the crew, and the trait of whoever goes out
first, is the same every run; a proof that rides on one board clearing plays
it with a plain Sentry.

**What it cannot feel.** The picture ([shots](shots.md)), a sound heard, a
thumb's feel — it drags a sheet with a mouse, never a finger down its list
— a phone's battery — `npm run dev` on the LAN and the `f`
readout on the device. It proves time passes, not that the pace is right.
