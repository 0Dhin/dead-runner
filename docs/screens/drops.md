---
kind: screen
title: Drops — W22
status: current
updated: 2026-09-24
figma: W22
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
---

# Drops

The reference beside the item pages (`dropsPage`), off the collection's
*More* group: a between-night page (*Collection* back, the tab bar live).

**Top to bottom.**
- One group, a plain row per drop kind in the table's order: the drop
  drawn AS ITSELF (`dropArt`, the studio's photograph in the balls' frame),
  its name, its line, and *n caught* (`stats.drops`).
- A footnote: *About one kill in four drops one. A Lantern or a perk raises
  the odds.* — the chance as a fraction, because a percentage is a tuning
  number.

**What a tap does.** Nothing on the rows; the same `dropsPage` is what a
body's *What works against it* row opens for a drop.

**Kit.** Row, Group, Footnote.

**Rules.** [a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md)
(the CSS had the silhouette right; the picture adds the finish, which is
the ball's own) · [the game never explains its own design](../decisions/2026-09-21-the-game-never-explains-its-own-design.md).

**Replaced** a section on how a drop shows on the ball and the bearer,
which was the renderer explaining itself, on 2026-09-21
([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md)) —
the Figma's W22 still lists it. Built 2026-09-17, photographed 2026-09-18.
