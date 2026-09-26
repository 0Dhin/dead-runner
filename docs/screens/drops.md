---
kind: screen
title: Drops — W22
status: current
updated: 2026-09-25
verified: f330c55306
figma: W22
source:
  - src/ui/screens/item.ts#dropsPage
---

# Drops

The reference beside the item pages (`dropsPage`), off *More* in [the
Camp's Gear](camp.md), the tab bar live.

**Top to bottom.**
- A plain row per drop kind: the drop drawn AS ITSELF (`dropArt`), its
  name, its line, and *n caught*.
- A footnote: *About one kill in four drops one. A Lantern or a perk raises
  the odds.* — a fraction, because a percentage is a tuning number.

**What a tap does.** Nothing on the rows. A body's *What works against it*
row opens this page for a drop, its back chevron naming the body.

**Kit.** Row, Group, Footnote.

**Rules.** [a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md) ·
[the game never explains its own design](../decisions/2026-09-21-one-word-per-thing.md)
(the Figma's W22 still has a section on how a drop shows on the bearer;
it is not built).
