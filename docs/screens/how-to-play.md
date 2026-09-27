---
kind: screen
title: How to play — the briefing sheet
status: current
updated: 2026-09-26
verified: 0a0ea6de62
figma: S2 (the gestures list)
source:
  - src/ui/screens/briefing.ts
  - src/ui/screens/briefing.css
---

# How to play

A sheet (`briefingSheet`) from the title's *How to play* and from
[Settings](settings.md): what a board asks and what it costs, a row each,
and nothing a night teaches where it happens — the bag, the fallen, a road
and a draft are said on [the loadout](loadout.md), [the map](map.md) and
[the rail](hud.md).

**Top to bottom.**
- *How to play*, and under it the sheet's line: *Put every one down with
  the ball to clear the board.*
- Five plain rows, each led by what it is about:
  - *Drag* — anywhere; the shield follows your thumb (a way either side
    over the shield, in the tint).
  - *Tap* — serve the ball off the shield (a thumb's tap, in the tint).
  - *Hold the line* — each one over the red line costs a pip; with none
    left, a life (the tray's pip, teal).
  - *Don't drop it* — a ball past the shield costs a life (the tray's
    life, ink).
  - *Reach dawn* — clear every board; out of lives, the night ends (the
    map's Dawn token, without its halo).
- Where there are keys (a fine pointer that hovers): *← → or A D to move ·
  Space to serve · P to pause*.
- **Got it** (Filled) → pop: its one control, the way back named at its
  foot, so its head has none ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).

**Kit.** Sheet head, Row, Group, Node, Footnote, Button.

**Rules.** the title carries one line, not a list
([the title is the doorway](../decisions/2026-09-23-the-title-is-the-doorway.md)) ·
[one word per thing](../decisions/2026-09-21-one-word-per-thing.md) · a cost
is led by the glyph the tray counts it in · nothing on it moves · the Figma
still lists three gestures.
