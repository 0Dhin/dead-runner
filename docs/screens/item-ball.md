---
kind: screen
title: A ball's page — W13
status: current
updated: 2026-09-24
figma: W13
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
  - src/ui/screens/contracts.ts
---

# A ball's page

W13's product-page rhythm cut for a ball (`ballPage`, `itemScreen`): an
inline nav bar (*Balls* back), the tab bar kept live, scrim 0.82. A hidden
row is a question mark with the feat under it and nothing else.

**Top to bottom.**
- THE HERO: the row photographed big on its plate, a chip in the corner —
  *Yours*, *Locked*, or none.
- The name, the eyebrow (*Ball · 3 in the stash*, *Ball · Never runs out*,
  *Ball · 500 scrap*, *Ball · Found on the road*, or the feat), the line.
- THE ONE ACTION, in view before any scroll: yours — **Buy 1 · ⬡ 45**
  (Filled while affordable) beside *Buy 5 · ⬡ 225* (`CONFIG.stash.lots`),
  no sheet first; the Standard — *Never runs out*, Gray and disabled; not
  yet yours — *Buy · ⬡ 500* (opens the buy sheet), or *⬡ 500 · 280 more*
  disabled with a footnote naming where the rest would come from
  (`nearestPay`), or *Found on the road*.
- *What changes · against Standard* as PAIRED BARS — only the rows that
  differ (Hit, Serve speed, Top speed, Faster per catch, Shove, Drops), the
  delta in quiet ink, *Everything else as Standard.*; the Standard's own
  page shows every number as *The baseline*.
- *Good against*: the boards it is right for (`BallDef.good`).
- *What it does*: its verbs as rows (a hit by kind, chill and the shatter,
  plough, burn and the panic, the arc's hops, the pull, the charge, the
  rift).
- *With this ball*: boards and cleared, put down, hits landed, balls lost,
  points (`meta/record.ts`), or *No boards yet.*
- *Contracts with it*, once yours.
- *Marks*: the ladder — *Mark II · name* with *Taken*, a small Tinted price,
  *n boards to go* or *n short*, *After the last*.
- *The way in* (the feat and its bar) for a row not yet yours; *A change is
  the next board's.* under a waiting night; *n of them packed for the night
  waiting.*

**What a tap does.** A lot bought → `buyBalls` and the whole stack under
the page is rebuilt (`stackOf`). A mark → `buyMark`, the same. Buy → the
buy sheet ([buying asks first](../decisions/2026-09-21-buying-asks-first.md)),
then `spend`.

**Kit.** Nav bar (inline), Chip, Section header, Row, Group, Button,
Footnote, the scrap glyph; the bars are the screen's own layout (`item.css`).

**Rules.** a page shows a TRADE, never a rating — the delta is never green
or red ([the collection is shelves and pages](../decisions/2026-09-17-the-collection-is-shelves-and-pages.md)) ·
[the game never explains its own design](../decisions/2026-09-21-the-game-never-explains-its-own-design.md) ·
a ball is packed, never equipped ([stash and the fallen](../systems/stash-and-fallen.md)).

**Replaced** an *Equip* foot and a page that drew seven bars with four
saying *same*, and the light a row throws ([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md)).
