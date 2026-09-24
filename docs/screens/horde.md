---
kind: screen
title: The horde — W14, and a body's page, W14b
status: current
updated: 2026-09-24
figma: W14, W14b
source:
  - src/ui/screens/horde.ts
  - src/ui/screens/item.ts
---

# The horde

The bestiary, off the collection's *More* group: a place to learn what a
rally never has time to teach. Everything is read off the row
(`CONFIG.zombies`), so a new body is a row and its page is free.

**W14, top to bottom.**
- *2 of 3* met (a body is met once one has been put down), *n put down*,
  a bar of the share.
- *What walks in*: a navigation row per kind in the table's order — the
  body photographed on a stand in its ring colour (`bodyArt`), its name,
  its role, a chip of its hits (*2 hits*), *n pts*. A hidden body not met
  is *Unknown body · Not yet met. Put one down and it is here.*, dim, never
  a dashed box.
- *How the horde works*: the four rules of the crowd as plain rows — *No
  formation*, *The mass*, *The commit*, *The shield, and the line*.

**W14b, a body's page** (`bodyPage`, `itemScreen`, *The horde* back).
- THE HERO: the body big, a chip of its hits, the eyebrow *Body · the mass
  · 50 points*, the line.
- *Against the walker* as paired bars (Pace, Hits to put down, Size, Comes
  for you — only what differs); the walker's own page is *The baseline*.
- *Holding the line against it*: *How to spot it* (`tell`) and *What to
  do* (`counter`).
- *What works against it*: `ZombieDef.counters` as navigation rows with a
  *Ball* / *Shield* / *Drop* / *Perk* chip, each opening the row's page; a
  counter naming a row the table no longer has is left out.
- *Your record*: *Put down · n · 40 % of everything*, *Worth · n points
  each*.
- A hidden body not met: *Unknown body*, a question mark, nothing else.

**What a tap does.** A roster row → the body's page. A counter row → the
ball's, shield's, perk's page or [Drops](drops.md).

**Kit.** Row, Group, Chip, Section header; the bars are `item.css`'s.

**Rules.** [a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md)
(one frame for the whole table, so the brute reads a head taller) ·
[the game never explains its own design](../decisions/2026-09-21-the-game-never-explains-its-own-design.md)
(a body's weight in the crowd and how far it wanders went) · the rows'
words live on the row ([horde](../systems/horde.md)).

**Replaced** six CSS boxes standing in for the rig (2026-09-18) and a first
bestiary without a page per body ([log](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md)).
