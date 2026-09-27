---
kind: screen
title: The horde — W14, and a body's page, W14b
status: current
updated: 2026-09-25
verified: ec32f55765
figma: W14, W14b
source:
  - src/ui/screens/horde.ts
---

# The horde

The bestiary, off *More* in [the Camp's Gear](camp.md): a place to learn what a
rally never has time to teach. Everything is read off the row
(`CONFIG.zombies`), so a new body is a row and its page is free.

**W14** (`hordePage`).
- The head: *2 of 4 met* (a body is met once one is put down), how many
  are put down, and a hairline of the met in the tint.
- *What walks in*: a row per kind — the body photographed (`bodyArt`),
  its name, role, hits and points; a hidden body not met is *Unknown body*.
- *How the horde works*: the crowd's four rules as plain rows.

**W14b, a body's page** (`bodyPage`).
- The body big, its hits, the eyebrow, the line.
- *Against the walker* as paired bars, only what differs; the walker's own
  page is *The baseline*.
- *How to spot it* (`tell`) and *What to do* (`counter`).
- *What works against it*: `ZombieDef.counters` as rows with a kind chip,
  each opening the row's page — a ball's, a shield's, a perk's or
  [Drops](drops.md) — whose back chevron names the body.
- *Your record*.

**What a tap does.** A roster row → the body's page, which backs to *The
horde*. A counter → the row's page or Drops.

**Kit.** Row, Group, Chip, Section header; the bars are `item.css`'s.

**Rules.** [a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md)
(one frame for the whole table, so the brute reads a head taller) ·
[the game never explains its own design](../decisions/2026-09-21-one-word-per-thing.md) ·
the words live on the row ([horde](../systems/horde.md)).
