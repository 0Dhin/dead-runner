---
kind: screen
title: Stats — W17
status: current
updated: 2026-09-25
verified: cc5aa3c695
figma: W17
source:
  - src/ui/screens/between.ts#statsPage
---

# Stats

A page off [Settings](settings.md) (`stats`): the nights, the horde, where
it ends. Every number is a profile counter, and an empty state is a
sentence, never an empty box.

**Top to bottom.**
- Four tiles: nights, best night, boards, perfect boards.
- YOUR NIGHTS: the last twenty as a spark of bars, the best lit amber.
- *The bag*: *Balls lost* (balls of the bag lost past the shield),
  *Fallen put down* (with the balls lost with one), *Longest walk*.
- *The horde*: THE HORDE LEDGER — one proportional bar split by kind in
  the kinds' ring colours, a legend row per kind.
- *Drops caught*: the three drawn as themselves.
- *Where it ends*: overruns by hour band, the worst lit.
- *The night*: THE NIGHT DIAL — the hours as an arc, each band lit once
  played, the deepest hour in the middle like a watch face.
- *The long haul*: time on the boards, hits landed, *Rallies lost* (every
  rally lost, on any ball), nests cleared.

**Kit.** Row, Group, Section header, Footnote, the stat tiles; the spark,
the ledger and the dial are the page's own layout.

**Rules.** a keyed count is rebuilt from today's keys
([profile](../systems/profile-and-save.md)) · the Figma's *days showed up*
and *surviving since* are not on the page.
