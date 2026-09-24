---
kind: decision
title: The draft's card is the action
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/draft.ts
  - src/ui/screens/draft.css
---

# The draft's card is the action

**Decision.** Each of the draft's three cards is a `<button>` the whole
of: a tap anywhere on one takes it — it lifts, the other two fall back at
30 %, and the run walks on after the beat (at once under reduced motion).
The subtitle says so (*Tap a card. It lasts until dawn.*), the card
presses in under the thumb and takes the keyboard focus ring, its cue is
the equip's and the shell's tap sound is kept off it (`data-quiet`).

**Why.** It carried a Small Tinted *Take* in its header until then — a
two-step on a target a few millimetres wide beside the thing being chosen,
when the whole card is what the eye had already picked. The card's
anatomy from 2026-09-16 stays: the footprint glyph leads, a Scarce or
Prized row carries its tier as a chip, a common carries no label (*Common*
on two of three cards is noise), and the old *Perk* chip that said the
same thing on every card is gone.

**Not taken.** A Filled button on the draft (there is no default choice).
A *Take* per card.

**Consequences.** Skip stays Gray at the foot and pays; the only button on
the screen. Lives in [the draft](../screens/draft.md).
