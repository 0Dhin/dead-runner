---
kind: decision
title: A role's verb is played where its kind says, and paid for on the board
status: accepted
updated: 2026-09-25
decided: 2026-09-25
supersedes:
superseded-by:
source:
  - src/config/roles.ts
  - src/meta/run.ts#Run.mods
---

# A role's verb is played where its kind says, and paid for on the board

**Decision.** A role carries at most one verb, typed (`RoleVerb`): its kind
says where it is played — the sim's tick, the hand's input or the night's
map — and whether it has anything to do on a siege (`VERBS`). A role's
price is a bag of `RunMods` folded where a trait's is, and a verb played off
the board is paid for ON the board, so the price can be measured on the
levels even when the plus cannot. A new role is a row; a new kind of verb
is a decision, then a member of the union, a row in `VERBS` and its code.
Lives in [the survivors](../systems/survivors.md).

**Why.** The user asked for the Brawler and the Scout, and for "a good
system for adding new ones in the future". Before, each verb was a field of
its own on the row (`dive`, `relief`), so "one verb" was a test's count and
where each was played was written in four places; the daily kit's pool
named the Relief. Typed, one verb is the type's, and the pool reads
`VERBS`. The Scout was offered as paying in scrap; it pays in width
instead, because the traits already follow the rule — a plus off the board,
paid on it ([the traits](../measurements/traits.md)) — and scrap would be
a price the levels cannot see ([the roles](../measurements/roles.md)).

It changes two clauses of [a survivor is a person in a role](2026-09-25-a-survivor-is-a-person-in-a-role.md):
the roles are five, and a role's one verb is played where its kind says,
not always by the sim (the Relief's is input, the Scout's the map's); and a
human or a cyborg may be a Brawler or a Scout as well as a Sentry or a
Keeper.

**Not taken.**
- A verb per field, kept: every new role would add a field the sim, the
  pool and the page each learn by name.
- The Scout paying in scrap: unmeasured, and the night's pay is the
  economy's dial, not a role's.
- The Scout seeing the horde: the preview already says what walks in.
- The Scout seeing a draft: its cards are dealt off what the board spends,
  so what it saw would not be what it got.
- The Brawler's price inside its verb (as the dive's `down` is): `pace` is
  a dial a perk or a trait may use too.
