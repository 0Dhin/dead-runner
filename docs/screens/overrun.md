---
kind: screen
title: Overrun — W10
status: current
updated: 2026-09-25
verified: 3fe5d4252d
figma: W10
source:
  - src/ui/screens/run.ts#overrun
  - src/ui/screens/income.ts
---

# Overrun

The loss, on the live street it happened on, and the same screen for a
night given up — which says *You walked away* and spends no red. A loss
spends red EXACTLY TWICE: the title and the *You lost* header. What you
KEEP comes before what you lost.

**Top to bottom.**
- *Overrun* (or *You walked away*), the place, tier and hour.
- *You keep*: the scrap banked (half, when the rest stays on the fallen),
  the hour reached, boards survived, best night.
- *Recovered from your fallen*, when one was put down tonight.
- *Contracts done*.
- *Survivors* (`newsOf`, [the survivors](../systems/survivors.md)): who is
  MISSING now and how many nights there are to bring them home; anyone
  brought home, turned, laid to rest, lost or *Scrapped* tonight; and,
  with nobody left at the Camp, the newcomer *Off the road*.
- *On the road*: the board they fell on and what they have — the shield,
  the bag, the scrap — *Waiting*.
- *You lost* (danger): the score, the perks. A night given up says *You
  left behind* over the same two, in no red.
- The foot, pinned: **Try again** over *Home*.

**A siege** is read against the day: *Overrun* or *You stood down*, the
wave; *You keep* the score (*Your best today.*) and the waves' pay; *The
day*: *Your place today*, filled in when the server has replayed the run,
the day's best and runs.

**What a tap does.** *Try again* → [the loadout](loadout.md) for the same
night over Tonight. *Home* → Tonight. Both are replacements.

**Kit.** Section header (with `danger`), Row, Group, Button, the scrap glyph.

**Rules.** [an ending leads home](../decisions/2026-09-15-an-ending-leads-home.md) ·
[the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md) ·
defeat is quiet · giving up is falling ([stash](../systems/stash-and-fallen.md)) ·
the placing row is [the standings'](../systems/standings.md).
