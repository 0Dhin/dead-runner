---
kind: screen
title: Contracts — W15
status: current
updated: 2026-09-25
verified: 20f6604cf9
figma: W15
source:
  - src/ui/screens/between.ts#contractsPage
  - src/ui/screens/contracts.ts
---

# Contracts

The third tab, a HUB: task rows — a check circle, the task, the pay in the
tint, a progress bar and *n of m* — in sections. The rules are
[the economy's](../systems/economy-and-contracts.md).

**Top to bottom.**
- *Today*: the three dailies with the streak's chip, the first *Take* of
  the day carrying the streak's bonus.
- *Ready to take*: every standing contract done and unpaid.
- The open contracts BY GROUP — the night, the horde, a section per open
  place, your kit, the collection — each showing only the next step of its
  chains.
- *Gear to earn*: every locked ball's and shield's feat as a task with no
  pay and a chevron to its page, which backs to *Contracts*. *A feat opens
  it for good. No scrap: it is the pay.*
- *Done*: one row, the paid count and total, opening the paid list.

**What a tap does.** *Take* → `claim`, the balance rolling in the nav bar.
A feat row → the row's page. The tab's DOT marks it from every page while
something waits.

**The same rows elsewhere**: *Today* under Tonight's dock, *Contracts here*
on a place's page, *Contracts with it* on a row's page and a person's (their
role's) — `contracts.ts` is a
leaf any page may draw.

**On the free side** ([full game](full-game.md)): the gate card over the
first steps as dim rows; no dailies.

**Kit.** Chip, Button, Section header, Row, Group, Footnote; the task row is
the screen's own layout.

**Rules.** the pay is the tint because it is the thing you can go and take ·
[visible chrome is tappable chrome](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md).
