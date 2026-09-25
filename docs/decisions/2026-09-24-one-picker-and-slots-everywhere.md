---
kind: decision
title: One picker, and slots everywhere
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/ui/screens/picker.ts
  - src/ui/kit/slots.ts
---

# One picker, and slots everywhere

**Decision.** A SLOT shows a picture, tapping it opens the PICKER, tapping a
picture picks it — one grammar for a survivor, a shield, the pack and a
board's ball, on the loadout, a survivor's page and the roster's dock. Lives
in [the picker](../screens/picker.md).

**Why.** The user's call: "easier to select the balls … in a consistent way".
Four grammars chose the same kinds of thing four ways — a row and a sheet, two
lists of steppers, a tile sheet — and a stepper counted a thing the player
wanted to SEE.

**Not taken.**
- A stepper per ball (the Stepper is Dread's alone); a picker that closes on every pack change.
- Equipping on the collection's tiles (a tile opens its page).

**Consequences.** A page's slot writes the PAGE's survivor's kit.
