---
kind: screen
title: Take one — the draft, W7
status: current
updated: 2026-09-24
figma: W7
source:
  - src/ui/screens/draft.ts
  - src/ui/screens/loadout.ts
  - src/main.ts
---

# Take one

The perk draft, between a cleared board and the map, when the node owed one
(`run.owed === 'perk'`). Scrim 0.62. It has NO FILLED BUTTON: there is no
default choice in a draft, so nothing may look like one.

**Top to bottom.**
- *Take one* and *Tap a card. It lasts until dawn.*
- THREE CARDS (`run.draft()`, seeded per run and node), each a `<button>`
  the whole of: the perk's FOOTPRINT glyph (teal shield, white ball, violet
  night diamond — `perkGlyph`), its name, a *Scarce* (perk violet) or
  *Prized* (gold) chip — a common carries no label — and its line.
- At the foot, Gray: **Skip · ⬡ 25** — skipping pays, and it is the one
  button on the screen.

**What a tap does.** A card takes it: it lifts, the other two fall back at
30 %, all three are disabled, and 260 ms later (at once under reduced
motion) `run.keep(id)` and the run walks on to the map. `data-quiet` keeps
the shell's tap sound off it; the take's own cue plays. Skip → `run.bank()`
and on.

**Kit.** Chip, Button; the cards are the screen's own layout (`draft.css`).

**Rules.** [the card is the action](../decisions/2026-09-21-the-card-is-the-action.md) ·
one Filled per screen and Gray the neutral role
([system](../systems/shell-and-kit.md)) · a tier is a chip, never a border
([run](../systems/run.md) for the perks' tiers and the draft's odds).

**Replaced** a Small Tinted *Take* in each card's header
([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md)), and
before that a *Perk* chip that said the same thing on every card
([log](../log/2026-09-15-the-shell.md)).
