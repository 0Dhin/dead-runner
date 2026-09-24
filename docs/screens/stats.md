---
kind: screen
title: Stats — W17
status: current
updated: 2026-09-24
figma: W17
source:
  - src/ui/screens/between.ts
  - src/ui/screens/loadout.ts
---

# Stats

A page off [Settings](settings.md) (`stats`, *Settings* back, the tab bar
live): the nights, the horde, where it ends. Every number is a profile
counter that is salvage-safe, and an empty state is a sentence, never an
empty box.

**Top to bottom.**
- Four tiles: *Nights* (*n reached dawn*), *Best night* (*Deepest 04:00* /
  *Nowhere yet*), *Boards* (*n a night*), *Perfect boards* (*Not one
  through.*).
- YOUR NIGHTS: the last twenty scored as a spark of bars, the best lit
  amber, *Your last n nights. Amber is the best of them — and your best
  ever.* (from two nights on).
- *The pack*: *Balls played*, *Fallen put down* (*n balls lost with one*),
  *Longest walk* (*2 places*).
- *The horde*: THE HORDE LEDGER — the lifetime count, one proportional bar
  split by kind in the kinds' ring colours (`render.colors`), a legend row
  per kind wearing the same colour with its count and share, *n got
  through.* (*Kinds are counted from your next night on.* for an old save).
- *Drops caught*: the three drawn as themselves with their counts.
- *Where it ends*: overruns by band, the worst band lit, *The small hours
  is where the night ends for you.* — or *Nothing has overrun you yet.*
- *The night*: THE NIGHT DIAL — the ten hours as an arc, dusk left and
  morning right, each band lit once played (off `deepest`), the deepest
  hour in the middle like a watch face, the band names under it.
- *The long haul*: *Time on the boards*, *Hits landed*, *Balls lost*,
  *Nests cleared*.

**What a tap does.** Nothing to press; the back chevron and the tab bar.

**Kit.** Row, Group, Section header, Footnote, the stat tiles; the spark,
the ledger, the chart and the dial are the page's own layout
(`between.css`).

**Rules.** a count is derived off the profile and a keyed table rebuilt
from today's keys ([profile and save](../systems/profile-and-save.md)) ·
an empty state is a sentence ([log](../log/2026-09-15-the-shell.md)).

**Replaced** the fourth tab (2026-09-17, when Settings took its place) and a
three-row list where the dial is. The Figma still lists *days showed up*
and *surviving since* in the long haul; they are not on the page, and
*The pack* is (2026-09-24).
