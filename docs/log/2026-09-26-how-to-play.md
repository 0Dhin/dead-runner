---
kind: log
title: How to play says what a board costs, a row each
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/ui/screens/briefing.ts
---

# How to play says what a board costs, a row each

The user asked for the How to play sheet to be accurate, minimal and
readable at a glance. Two of its four rows were wrong: *every board is
another hour of the night* (a Street board is two hours, a Park board about
fifty minutes), and *a ball lost past the shield is gone* (only a ball of
the bag is; the Standard never runs out), with the life a lost ball costs
left out. The two rules that end a night — one over the red line costs a
pip and then a life, a ball past the shield a life — were not on it at all,
and it taught the fallen, which a first night never meets.

First built as four drawn cards, each looping its moment (the thumb and the
shield sliding, a serve tipping one over, one over the line, a ball past
the shield); the user found the animation too much for things this simple.
It is now five plain rows in its own module (`briefing.ts`), each led by a
still glyph — the two gestures, the tray's pip and life, the Dawn token —
with the keys said only where there are keys.
[How to play](../screens/how-to-play.md).
