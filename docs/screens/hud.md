---
kind: screen
title: The HUD — the margin, the rail and the tray
status: current
updated: 2026-09-24
figma: HUD page 29:2
source:
  - src/app/hud.ts
  - src/styles.css
  - src/ui/icon.ts
  - src/config/night.ts
---

# The HUD

What sits over the board while it is played. Not a screen: it is the
board's chrome, hidden by `html[data-screen]` the moment anything is on the
stack ([system](../systems/shell-and-kit.md)). What
changes DURING a rally is drawn on the bearer ([render bearer](../systems/render-bearer.md));
what is up here is checked between rallies, or is a count.

**Top to bottom.**
- THE MARGIN, at the top edge, capped at `--app-max`: the score left, a
  three-bar MENU GLYPH right (a real button, *Pause*), a hairline of the
  board's progress along the edge (bodies still to come over the total;
  gone on a siege). Dims to 30 % while a ball is in flight (`hud--flight`,
  out over 120 ms, back over 180).
- THE RALLY, centred under the edge: the count of clean catches from three,
  popping on each, `--state` at six and `--gold` at fourteen (the tiers the
  music climbs at), red and falling on a lost ball. Never dims.
- THE RAIL under the margin: small cards three deep with a 4 px dot in the
  event's tone — *Shield breached* (danger), *Life lost* (danger, one card
  however it went), *Saved* (the dive), *Pierce over*, a caught drop
  leading with its own silhouette, *The barricade is down*, *Wave 6*,
  *Shield restored*, *Your fallen Keeper · Carrying Frost ×2*, *Your pack is
  back* / *Your fallen got through*; the board's name as the WIDE card at
  its opening with the place, the special, Dread and the watch under it. A
  repeat bumps a count; the lowest rank goes first. Never dims.
- THE MARK: `×3` floating at the body that made a multi-kill, one per
  throw, 0.8 s.
- THE PULSES: a red bloom up from the line for a pip, the whole edge for a
  life.
- THE TRAY in the apron under the breach line: hearts (lives, `--ink`) and
  shield pips (`--state`) left; right, everything that is ON — the pierce
  lance (armed alone, running over an emptying fuse), blast canisters, an
  active's shove charges, the Relief's unit glyph (lit while it drives). A
  spent glyph stays at 16 %; `pointer-events: none`.

**What a tap does.** Only the menu glyph takes the pointer: `togglePause`,
exactly what the top edge does ([pause](pause.md)). The canvas under it
never sees the tap.

**Kit.** None — the HUD is `styles.css`'s, drawn with `icon.ts`'s glyphs at
13 px; its colours are tokens.

**Rules.** [the paddle is the HUD](../decisions/2026-09-15-the-paddle-is-the-hud.md) ·
[the counting is the tray's](../decisions/2026-09-20-the-counting-is-the-trays.md) ·
[every transient card is a rail](../decisions/2026-09-20-every-transient-card-is-a-rail.md) ·
[the hour is off](../decisions/2026-09-22-the-hour-is-off-and-the-corner-glyph-says-where-the-pause-is.md) ·
[the rally pays nothing yet](../decisions/2026-09-22-the-rally-is-the-combo-and-pays-nothing-yet.md) ·
[a multi-kill is marked at the spot](../decisions/2026-09-22-a-multi-kill-is-marked-at-the-spot.md) ·
[no pause button](../decisions/2026-09-15-no-pause-button.md).

**Replaced** a HUD with the best score, the board's title, *N left*, pierce
and blast chips and emoji hearts ([log](../log/2026-09-15-the-shell.md));
one transient line at 38 % of the screen ([log](../log/2026-09-20-the-tray-the-rail-and-the-hud.md));
the hour in the margin ([log](../log/2026-09-22-the-hud-juice-pass.md)).
