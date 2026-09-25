---
kind: screen
title: The walk — a dawn that walks on
status: current
updated: 2026-09-25
verified: 6cedb6de09
figma: none
source:
  - src/ui/screens/run.ts#dawn
  - src/meta/profile.ts#walkOn
  - src/meta/profile.ts#walkTo
---

# The walk

Not a screen of its own: what a dawn that can walk on does to the screens
it touches. The rule is [the stash's](../systems/stash-and-fallen.md); this
is where it shows.

- **On the dawn** ([dawn](dawn.md)): the ledger is *What you carry*, a
  footnote says what walking on risks, and the foot is **Walk on to the
  Park** over *Go home and bank it*.
- **Walk on** (`onWalkOn` in `main.ts`): the carried scrap moves out of the
  balance (never on a shaped run), a run is made for the next place at the
  same tier with Dread capped at what it has open, and [the loadout](loadout.md)
  opens over Tonight.
- **On the loadout**: the pack is what is left, and the survivor is the
  night's.
- **On Tonight**: a leg is BEGUN the moment it is made, so it is a night
  waiting, and backing out of its loadout cannot lose it.
- **On the next dawn**: the eyebrow names the walk's leg, the ledger says
  what was carried in, and each place's record keeps its own score.

**Kit.** the dawn's and the loadout's.

**Rules.** [an ending leads home](../decisions/2026-09-15-an-ending-leads-home.md)
— the walk is the one primary that leads on, with going home the plain
button under it.
