---
kind: log
title: The copy pass, the settings router, and buying that asks first
status: current
updated: 2026-09-24
date: 2026-09-21
source:
  - src/ui/screens/between.ts
  - src/ui/screens/contracts.ts
  - src/ui/screens/item.ts
  - src/ui/kit/scrap.ts
  - src/styles.css
---

# The copy pass and the settings router — 2026-09-21

- **One word per thing** (`6310888`). "11 levels" beside "8 boards" on one
  line; "in your loadout" on a tile and "Equipped" on its page; one field
  doing a hook's job and a line's and clipping mid-word on every shelf
  ([decision](../decisions/2026-09-21-one-word-per-thing.md)). The game's
  explanations of itself came off six screens
  ([decision](../decisions/2026-09-21-one-word-per-thing.md)):
  Ember's page had drawn seven bars with four saying *same*.
- **The contracts tab became the hub's** (`4108eb3`): *Today*, *Ready to
  take*, the open chains, *Rows to earn*, the paid behind one row; the same
  rows on a place's page, a row's page and under Tonight's dock; a dot on
  the tab while something waits. The rules are
  [the economy's log](2026-09-21-economy-and-contracts-hub.md).
- **Settings became a router** (`53a3058`): five switches on top of two
  rows was a page nobody could scan
  ([decision](../decisions/2026-09-21-settings-is-a-router.md)).
- **The card is the action** (`a91edc1`,
  [decision](../decisions/2026-09-15-the-primary-is-pinned.md)); **buying
  asks first**, a price out of reach naming where the rest would come from
  ([decision](../decisions/2026-09-17-what-costs-something-asks-first.md)); scrap got its
  component.
- **The hidden attribute wins** (`44eb9c6`). The tray's items are
  `display: flex`, which beats the UA's `[hidden]`, so the pierce lance and
  the Relief's glyph had been drawn dim in every still since the tray was
  built, and nobody read them as a bug because they were faint. The same
  look found the lives marks written as five (a Stitched and a Lifeline
  drew no sixth heart) and the road's scrap as an exit nobody reads as one.

Systems: [shell-and-kit](../systems/shell-and-kit.md); screens:
[settings](../screens/settings.md), [contracts](../screens/contracts.md).
