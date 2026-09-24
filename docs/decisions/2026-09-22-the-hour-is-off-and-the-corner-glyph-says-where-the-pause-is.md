---
kind: decision
title: The hour is off the margin, and the corner glyph says where the pause is
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/ui/icon.ts
  - src/app/dev.ts
---

# The hour is off the margin, and the corner glyph says where the pause is

**Decision.** The hour left the margin. Where it stood, top right, is a
THREE-BAR MENU GLYPH — a real `<button>` (*Pause*) that does exactly what
the top edge does, the one thing in the HUD that takes the pointer. The
margin is two anchors: the score left, the glyph right.

**Why.** Nothing in play acts on the hour: the sky says it, the board's
card names it at the opening, the map says how far the night has gone —
and a number is on screen only where the player does something with it
(the dev readout under `f` carries it now). The margin had been
score-left / hour-centre / lives-right until the lives went to the tray,
and a centred hour over an empty right column read as a caption for the
lane rather than as chrome. The edge was tappable chrome nobody could
see — [visible chrome is tappable chrome](2026-09-17-visible-chrome-is-tappable-chrome.md)
broken the other way round; the glyph gives a keyboard and a screen
reader something to land on, and the canvas under it never sees the tap,
so no drag starts from the worst place to start one.

**Not taken.** A visible timer ([rejected](2026-09-22-a-visible-timer.md)).
The hour as the rail's card (it is on the board's opening card already).

**Consequences.** `Hud.watch` lost its three wordings with the hour (the
watch is the tray's glyph). The edge still pauses
([no pause button](2026-09-15-no-pause-button.md)). Lives in [the HUD](../screens/hud.md).
