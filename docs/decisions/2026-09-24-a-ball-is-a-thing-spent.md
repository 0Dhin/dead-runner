---
kind: decision
title: A ball is a thing spent
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/config/stash.ts
  - src/meta/profile.ts
  - src/meta/run.ts
---

# A ball is a thing spent

**Decision.** A ball row is unlocked once, as it always was; every row but
the Standard is then a COUNT in the stash, handed over three at a time
when a row becomes yours and bought a ball at a time with scrap (40–55).
A night packs a few in a pack the bearer wears, each board is played on
the Standard — free, never running out — or on a packed ball picked on
the board's preview, and a ball is spent by being played, won or lost;
the board after goes back to the Standard.

**Why.** Scrap had run out of a job — the shelf bought out in about twenty
nights and 8,630 idle by day 63 — and nothing was ever at stake between
nights. A spent ball gives scrap upkeep, a pack gives a night a plan, and
being the RIGHT ball for a kind of board (`BallDef.good`, measured on the
reference that can miss) is the premise a pack rests on. The Standard
being free for ever is what keeps a broke player playing.

**Not taken.** A ball as a charge that regenerates (no stake); spending
by default on every board (a ball is spent on purpose); a pack chosen
mid-night (the pack is the night's, packed before it begins and repacked
never after).

**Consequences.** `Profile.stock`, `granted`, a kit's `pack`;
`Run.reserved` and `carried`, `spendBoard` off the sim's own row at the
fold; the trader, the cache, the ball perks dealt only while the pack
holds the ball; the fallen ([decision](2026-09-24-a-night-that-ends-early-leaves-a-fallen.md));
the stash settled only at bank ([decision](2026-09-24-the-stash-is-settled-at-bank.md));
`SIM_VERSION` bumped for the fallen. Lives in [stash-and-fallen](../systems/stash-and-fallen.md).
