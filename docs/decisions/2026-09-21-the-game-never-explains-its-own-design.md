---
kind: decision
title: The game never explains its own design
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/item.ts
  - src/ui/screens/horde.ts
  - src/ui/screens/fullgame.ts
---

# The game never explains its own design

**Decision.** A footnote is one sentence, at most one a screen, and only
if it changes what the player does next. A number is on a page only where
the player acts on it. A trade shows only the rows that DIFFER from the
baseline, with one line for the rest (`trade`'s `baseName`: *Everything
else as Standard.*).

**Why.** "Scrap never buys power", "none is stronger", "every row is a
trade", "a place is never bought", "the road deals", "shows it working",
"a board spends its threat" were on six screens and are on none: the
player has no monetisation worry to be reassured about and no sim to be
told about. Ember's page drew seven bars and four of them said *same*; a
body's weight in the crowd, how far it wanders, the light a ball throws
and a perk's odds as a percentage all went, being the sim's dials. The
drops' page had a section on how a drop shows on the ball and the bearer,
which was the renderer explaining itself.

**Not taken.** Tooltips, an "about" per page.

**Consequences.** The one sentence the free side keeps — *A row changes
the skill being tested, never your strength.* — is on the locked
collection alone, where a player would otherwise have no way to learn it.
A perk's odds are words (*Offered often*, *Almost never offered*). Lives
in the item pages and [the horde](../screens/horde.md).
