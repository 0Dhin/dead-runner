---
kind: screen
title: The walk — a dawn that walks on
status: current
updated: 2026-09-24
figma: none
source:
  - src/ui/screens/run.ts
  - src/ui/screens/tonight.ts
  - src/ui/screens/loadout.ts
  - src/main.ts
---

# The walk

Not a screen of its own: what a dawn that can walk on does to the screens
it touches. The rule — the next place along the chain at the same
difficulty, carrying lives, pips, perks, score, the pack and every scrap
the walk has earned, taken back OUT of the balance the dawn just banked
it into — is [the run's](../systems/run.md); this is where it shows.

**On the dawn** ([dawn](dawn.md)): the ledger is headed *What you carry*
(*Scrap*, *Your pack*), a footnote says what walking on risks (*Walk on and
all of it comes with you, with your lives and your perks. Bank it at a
later dawn, or fall and it stays with your fallen.*), and the foot is
**Walk on to the Park** (Filled) over *Go home and bank it* (Plain).
`View.walk` names the place, or null.

**What Walk on does** (`onWalkOn` in `main.ts`): `walkOn(profile, run)`
moves the carried scrap out of the balance (never on a shaped run, which
banked nothing), a new run is made for the next place at the same tier
with the leg and Dread capped at what that place has open, and [the
loadout](loadout.md) opens over Tonight like any night's first board.

**On the loadout**: the pack slot has no `onPack` on a later leg (the pack
is what is left), and the survivor is the night's.

**On Tonight**: a leg is BEGUN the moment it is made, so it is a night
waiting — Tonight's one card over *Continue* — and backing out of its
loadout cannot lose it.

**On the next dawn**: the eyebrow reads *The Park · Medium · the walk,
place 2*, the ledger says *120 carried in* beside the income line, and
`Run.scoreFrom` keeps each place's record to its own score.

**Kit.** Button, Row, Footnote — the dawn's and the loadout's.

**Rules.** [an ending leads home](../decisions/2026-09-15-an-ending-leads-home.md)
(the walk is the one primary that leads on instead, and going home is the
plain button under it).

**Replaced** nothing — built 2026-09-24 ([log](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)).
