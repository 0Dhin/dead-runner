---
kind: screen
title: Overrun — W10
status: current
updated: 2026-09-24
figma: W10
source:
  - src/ui/screens/run.ts
  - src/ui/screens/income.ts
  - src/main.ts
---

# Overrun

The loss, on the live street it happened on (scrim 0.6), and the same
screen for a night given up — which says *You walked away* and spends no
red. A loss spends red EXACTLY TWICE: the title and the *You lost* header.
What you KEEP comes before what you lost.

**Top to bottom.**
- *Overrun* (or *You walked away*), then *Halloway Street · Hard · 03:00*.
- *You keep*: *Scrap banked* (with *Half of what the night earned · …*
  when the rest stays on the fallen), *Reached* (the hour), *Boards
  survived · 3 of 6*, *Best night*.
- *Recovered from your fallen* when one was put down tonight.
- *Contracts done* with their pay.
- *Your fallen*: *Halloway Street · board 4*, *Your Keeper walks with them
  now, carrying The Cordon · Frost ×2 · 60 scrap. Reach this board again and
  put them down to take it back.*, *Waiting* in the tint.
- *You lost* (danger) or *You left behind*: *Score*, *Perks held*.
- The foot, pinned: **Try again** (Filled) over *Home*.

**A siege** (the Lodge) is read against the day instead: *Overrun* or *You
stood down*, *The Last Lodge · Endless · Wave 27*; *You keep*: *Score*
(*Your best ever.* / *Your best today.*), *Reached · Wave 27*, *Put down*,
*Scrap banked* (the waves' pay); *The day*: *Your place today* (*#35 of
49 · up 3 places*, filled in when the server has replayed the run —
*Checking your run…* until then; *Not sent yet* / *Played on an older
version* / *could not be checked* otherwise), *Best today*, *Runs today*,
*Best ever*. *Try again* is the same siege.

**What a tap does.** *Try again* → the same place at the same difficulty
through [the loadout](loadout.md) over Tonight. *Home* → Tonight. Both are
replacements and do not animate.

**Kit.** Section header (with the `danger` tone), Row, Group, Button, the
scrap glyph.

**Rules.** [an ending leads home](../decisions/2026-09-15-an-ending-leads-home.md) ·
[the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md) ·
[an art slot is the live board](../decisions/2026-09-15-an-art-slot-is-the-live-board.md) ·
giving up is falling ([stash and the fallen](../systems/stash-and-fallen.md)) ·
the placing row is [the standings'](../systems/standings.md).

**Replaced** *Walk it again* while there was a daily attempt to spend, and a
screen that led into a new night unannounced ([log](../log/2026-09-15-the-shell.md),
[log](../log/2026-09-18-the-pushed-pages-and-the-settings-tab.md)).
