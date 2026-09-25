---
kind: screen
title: A ball's page — W13
status: current
updated: 2026-09-25
verified: 55392ce5da
figma: W13
source:
  - src/ui/screens/item.ts#ballPage
---

# A ball's page

W13's product-page rhythm cut for a ball (`ballPage`, `itemScreen`), the
tab bar live. Opened from [the Camp](camp.md), [Contracts](contracts.md)
or [the pack page](item-pack.md), its back chevron and tab say which. A
hidden row is a question mark with the feat under it and nothing else.

**Top to bottom.**
- THE HERO: the row photographed big, a *Yours* or *Locked* chip.
- The name, the eyebrow (its stash count, *Never runs out*, the price, the
  feat), the line.
- THE ONE ACTION, in view before any scroll: yours — **Buy 1** beside *Buy
  5* (`CONFIG.stash.lots`), with no sheet; the Standard — *Never runs out*,
  disabled; not yet yours — *Buy* through the buy sheet, or the price
  disabled with a footnote naming where the rest would come from
  (`nearestPay`), or *Found on the road*.
- *What changes · against Standard*: PAIRED BARS, only the rows that
  differ, the delta in quiet ink; the Standard's own page is *The baseline*.
- *Good against*: the boards it is right for (`BallDef.good`).
- *What it does*: its verbs as rows.
- *With this ball*: its record (`meta/record.ts`).
- *Contracts with it*; *Marks*, the ladder (*Taken*, a price, *n boards to
  go*); *The way in*.

**What a tap does.** A lot bought → `buyBalls`; a mark → `buyMark`; Buy →
the buy sheet, then `spend`. Each rebuilds the stack under the page.

**Kit.** Nav bar, Chip, Section header, Row, Group, Button, Footnote; the
bars are `item.css`'s.

**Rules.** a page shows a TRADE, never a rating — the delta is never green
or red ([balls](../systems/balls.md)) ·
[buying asks first](../decisions/2026-09-17-what-costs-something-asks-first.md), except a
ball, small change whose count moves under the button · a ball is packed,
never equipped ([stash](../systems/stash-and-fallen.md)).
