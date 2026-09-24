---
kind: decision
title: Scrap for places or difficulties
status: rejected
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/config/night.ts
---

# Scrap for places or difficulties

**Decision.** Rejected: a place, or a difficulty within a place, is never
bought with scrap.

**Why.** A place opens by BEATING the one before it on Easy, and a
difficulty by beating the one below it — a ladder whose next rung you can
see. Selling a rung would make scrap mean "a shortcut" where it has to
mean "a choice", and the map would stop being the record of how far you
have got.

**Taken instead.** [A place opens by beating the one before](2026-09-18-a-place-opens-by-beating-the-one-before.md);
`Profile.cleared` as the whole of progress.

**Consequences.** `CONFIG.unlocks` is `{ after }` and nothing else;
`placeOpen` and `tierOpen` read a bitmask, never the balance.
