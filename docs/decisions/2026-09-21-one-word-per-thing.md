---
kind: decision
title: One word per thing, copy is the player's, and the game never explains its own design
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
---

# One word per thing, copy is the player's, and the game never explains its own design

**Decision.** One word per thing — *boards*, *Equipped*, *cleared*,
*standings*, *Picked*, SHIELD on screen where the code says paddle — and every
row has a five-word hook and a two-sentence line. A footnote must change what
the player does; a number shows only where the player acts.

**Why.** "Rows", "the config" and a lamp's hex colour were on screen; the same
thing had three names on one line, and one field doing a hook's and a line's job
clipped mid-word on every shelf. "Scrap never buys power", "every row is a
trade" and "the road deals" were on six screens: the player has no sim to be
told about. A trade shows only the rows that DIFFER from the baseline.

**Not taken.**
- Renaming `paddle` in the code and the saves (a migration for nothing).
- Tooltips, an "about" per page.
