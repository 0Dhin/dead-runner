---
kind: screen
title: Contracts — W15
status: current
updated: 2026-09-24
figma: W15
source:
  - src/ui/screens/between.ts
  - src/ui/screens/contracts.ts
  - src/ui/screens/fullgame.ts
---

# Contracts

The third tab, a HUB (`contractsPage`): Reminders-style task rows — a check
circle, the task, the pay in the tint as *+60*, a progress bar and *n of m*
— in sections. Progress is DERIVED off the profile's counters, never
incremented ([economy and contracts](../systems/economy-and-contracts.md)).

**Top to bottom.**
- *Today*: the day's three dailies with a *Day 4* chip beside the header
  (gold once today is kept), the first *Take* of the day carrying the
  streak's bonus (*Take 25 +15*), and a footnote on how the streak works.
- *Ready to take*: every standing contract done and unpaid, lifted to the
  top.
- The open contracts BY GROUP — *The night*, *The horde*, a section per
  open place, *Your kit*, *The collection* — each showing only the next
  step of its chains (`contractShown`).
- *Rows to earn*: the feat of every locked ball, shield and survivor as a
  task with no pay and a chevron, opening the row's page; a hidden row is
  *A ball not yet revealed*. *A feat opens a row in the collection. No
  scrap: the row is the pay.*
- *Done*: one navigation row, *Paid · 12 · 840 scrap taken*, opening the
  paid list.

**What a tap does.** *Take* → `onProfile(claim(...))`, the tab redrawn and
the balance rolling in the nav bar. A feat row → the row's page. *Paid* →
the *Paid* page (every claimed contract and the total). The tab's DOT
(`tabDots`) marks it from every page while something waits.

**The same rows elsewhere.** *Today* sits under Tonight's dock; *Contracts
here* on a place's page; *Contracts with it* on a row's page — `contracts.ts`
is a leaf so any page may draw them.

**On the free side** ([full game](full-game.md)): the gate card over the
first step of five chains as dim rows; no dailies (`dailiesReady` answers
none).

**Kit.** Chip, Button (small tinted), Section header, Row, Group, Footnote,
the scrap glyph; the task row is the screen's own layout (`between.css`).

**Rules.** a contract is said the board it happens ([cleared](cleared.md)) ·
the pay is the tint because it is the thing you can go and take
([the shell is a kit](../decisions/2026-09-15-the-shell-is-a-kit-and-a-colour-lives-once.md)) ·
[visible chrome is tappable chrome](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md).

**Replaced** one list of five contracts, on 2026-09-21
([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md)).
