---
kind: decision
title: Every survivor holds their own kit
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/meta/profile.ts
  - src/meta/run.ts
  - test/stash.test.ts
---

# Every survivor holds their own kit

**Decision.** The profile's one shield, pack tier and packed set became a
`SurvivorKit` per survivor (`Profile.kits`, `kitOf`, `withKit` the one
writer); every accessor a night is made from — `paddleFor`,
`packKindFor`, `packSlots`, `packFor`, `kitForRun` — takes a survivor and
defaults to the one equipped, and `Run.takeKit` carries a survivor's kit
into a night when they are picked before it begins. The stash of balls
is shared, and only the survivor who goes out draws on it.

**Why.** The user's call: different characters holding different items,
so the Keeper can stand ready with the Net and two Frosts while the
Sentry holds the Ram and Embers, and picking a survivor is picking a
loadout — the roster becomes the picker of pickers.

**Not taken.** A stash per survivor (a count is a count); a kit that
changes on a night under way (`takeKit` and `repack` refuse once a board
has been played, on a later leg, and on a siege).

**Consequences.** The v4 → v5 migration hands the old kit to every
survivor, so nothing changes on the morning of it; `Profile.paddle`,
`packKind` and `pack` are gone; a shield may be named by several kits at
once ([decision](2026-09-24-a-shield-may-be-held-by-several.md)); the
loadout's pickers write the run's survivor's kit and a page's slot the
page's. Lives in [profile-and-save](../systems/profile-and-save.md); the
screens are [collection](../screens/collection.md) and [picker](../screens/picker.md).
