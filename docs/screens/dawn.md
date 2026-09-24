---
kind: screen
title: Dawn — W11
status: current
updated: 2026-09-24
figma: W11
source:
  - src/ui/screens/run.ts
  - src/ui/screens/income.ts
  - src/main.ts
---

# Dawn

The win, on the live morning: the clock sweeps to full morning behind the
scrim (`Scenery.sweep`, kicked by `main.ts`) while the card lands as a
ceremony. Scrim 0.66 — the morning is the brightest picture the game has.
Red is not spent on it.

**Top to bottom, in cue order.**
- The eyebrow: *Halloway Street · Medium* (*· Dread n*, or *· the walk,
  place 2* on a walk's later leg), then *Dawn* stamping in.
- The score, rolled up from zero, then *★ 14 / 18* (stars earned over
  boards × 3), then *Your best night.* when it is.
- *Opened* FIRST of the lists, when the night opened anything: a place, a
  difficulty here, a rung of Dread, each a row with *New* in the tint.
- *Contracts done* beside it, each with its pay, *Take them on the
  Contracts tab.*
- *The road you walked*: a row per board with its stars.
- *What outlives it* — or *What you carry* when the dawn can walk on:
  *Scrap banked* (or *Scrap*) with where it came from (`incomeLine`, *120
  for 6 boards · 60 at dawn · 40 on a hard road … · half pay, beaten
  before*), *Back in the stash* / *Your pack*, *Put down*, *Time on the
  boards*, *Best night*; *Recovered from your fallen*.
- A footnote when walking on is offered: what it risks.
- The foot, pinned: **Walk on to the Park** over *Go home and bank it* —
  or **Play it again** (Filled) over *Home*.

**What a tap does.** *Play it again* → the same place at the same
difficulty, through [the loadout](loadout.md) over Tonight. *Home* →
Tonight. *Walk on* → `walkOn`: the carried scrap taken back out of the
balance, the next place's loadout over Tonight ([walk](walk.md)). All
three re-dress the board and put a screen straight back, which is a
replacement and does not animate.

**Sound.** *begin* ducks the air, *dawn* plays the box's dawn line, the
chord and the birds; the count rolls unheard under it ([audio](../systems/audio.md)).

**Kit.** Section header, Row, Group, Footnote, Button, the scrap glyph.

**Rules.** [an ending leads home](../decisions/2026-09-15-an-ending-leads-home.md) ·
[the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md) ·
[an art slot is the live board](../decisions/2026-09-15-an-art-slot-is-the-live-board.md) ·
what banks and what opens is [the run's](../systems/run.md) and
[the profile's](../systems/profile-and-save.md).

**Replaced** a *Play again* that dropped the player into board one of a new
night ([log](../log/2026-09-15-the-shell.md)); the sweep and the ceremony
landed 2026-09-17, the walk 2026-09-24.
