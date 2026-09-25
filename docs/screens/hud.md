---
kind: screen
title: The HUD — the margin, the rail and the tray
status: current
updated: 2026-09-25
verified: 1e808f6678
figma: HUD page 29:2
source:
  - src/app/hud.ts
  - src/styles.css
---

# The HUD

What sits over the board while it is played (`app/hud.ts`). Not a screen:
it is the board's chrome, hidden by `html[data-screen]` the moment anything
is on the stack ([shell](../systems/shell-and-kit.md)). One rule places
everything: on the bearer if it changes DURING a rally
([render bearer](../systems/render-bearer.md)), in the margin if it is only
checked between rallies, in the tray if it is a COUNT — so every fact has
one home. Built once, read off the sim once a frame, touching the DOM only
when a value changed.

**Top to bottom.**
- THE MARGIN, capped at `--app-max`: the score left (grouped, KICKED on an
  award), a three-bar MENU GLYPH right — a real button doing what the top
  edge does — and a hairline of the board's progress (gone on a siege).
  Dims to 30 % while a ball is in flight (`Sim.inFlight`).
- THE RALLY (`Sim.streak`, `SCORE.rally`): the count of clean catches,
  centred, from three, popping on each, `--state` and then `--gold` at the
  tiers the music climbs at, red and falling on a loss. It pays nothing yet.
- THE RAIL: small cards three deep, a 4 px dot for the kind; a repeat bumps
  a count; the lowest rank goes when a fourth arrives, never the newest; a
  caught drop leads with its own silhouette; the board's name is the WIDE
  card at its opening, saying too when someone is holding out on this
  board and clearing it brings them home. The turned fallen are said as they
  walk on (*Lee has turned*, put them down, what they carry), as they are
  put down (*Lee can rest now*, the pack back) and as they get through
  (*Lee got through*). Never dims — a card is an event.
- THE MARK: `×3` at the body that made a multi-kill (`Sim.flightKills`),
  projected once through `Stage.screen`, the one number that floats in the
  lane.
- THE PULSES: a red bloom up from the line for a pip, the whole edge for a
  life.
- THE TRAY, in the apron under the breach line — the one band never played
  in: lives (`--ink`) and pips (`--state`, since red is the line's) left;
  right, what is ON — the pierce lance (over an emptying fuse while
  running), blast canisters, an active's charges, the Relief's glyph. A
  spent glyph stays at 16 % so the row does not reflow.

Pops, the fall and the flash go through the Web Animations API and honour
reduced motion. A brute down holds the world, and the HUD's clocks run on
([performance](../systems/performance.md)).

**What a tap does.** Only the menu glyph takes the pointer: `togglePause`,
exactly what the top edge does ([pause](pause.md)).

**Kit.** None — `styles.css`, with `icon.ts`'s glyphs filled at 13 px.

**Rules.** [the paddle is the HUD](../decisions/2026-09-15-the-paddle-is-a-shield-bearer.md) ·
[the counting is the tray's, every transient card is a rail](../decisions/2026-09-20-the-counting-is-the-trays.md) ·
[the hour is off](../decisions/2026-09-15-no-pause-button.md) ·
[the rally pays nothing yet, a multi-kill is marked at the spot](../decisions/2026-09-22-the-rally-is-the-combo-and-pays-nothing-yet.md) ·
[no pause button](../decisions/2026-09-15-no-pause-button.md).
