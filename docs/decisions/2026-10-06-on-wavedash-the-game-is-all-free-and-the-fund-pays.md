---
kind: decision
title: On Wavedash the game is all free, and the Creator Fund pays
status: accepted
updated: 2026-10-06
decided: 2026-10-06
supersedes: 2026-09-22-the-game-is-free-with-one-purchase.md
superseded-by:
source:
  - src/app/store.ts
  - src/config/economy.ts
---

# On Wavedash the game is all free, and the Creator Fund pays

**Decision.** The game ships on Wavedash as the web ships it: every place,
the Camp and the contracts open to everyone, places opening by cleared
tiers and rows by feats, and nothing for sale. Wavedash's Creator Fund, a
monthly pool split by each game's share of playtime with no cut taken, is
the income. The free-with-one-purchase seam (`Profile.full`, `Store`) stays
in the code, dormant, for a store build. Lives in
[economy](../systems/economy-and-contracts.md) and [the host](../systems/host-wavedash.md).

**Why.** The fund pays on playtime and the game is tuned as a pace over
weeks (the daily Lodge, the dailies, the contracts, a roster), so a free
game and the fund pull the same way, while a paywall after the Lodge caps
the very number the fund pays on. Wavedash takes 10% plus $0.50 a sale,
about a quarter of a cheap unlock. It has no ads, and its cross-origin
isolated frame would not load an ad network's frame anyway.

**Not taken.**
- A durable unlock of the full game at launch: it costs the playtime the fund counts, on a platform with no audience yet.
- Scrap or anything consumable for money: the economy is measured as a pace and every row a sidegrade, and a sold consumable makes those measurements lie.
- Ads: none on the platform, and none wanted in a rally.
- Places promised on the deck (*Still to come*): the four places are the game; a fifth is a pass, not a promise.

**Consequences.** `homePlace` still lands a newcomer at the Lodge, the free
place of the seam; whether the story's first place should be home now that
everyone is full is a decision still to take.
