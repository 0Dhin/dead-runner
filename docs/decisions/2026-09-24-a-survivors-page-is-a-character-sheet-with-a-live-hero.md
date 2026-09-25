---
kind: decision
title: A survivor's page is a character sheet, and its plate is the live hero — the one renderer in the shell
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/render/hero.ts
  - src/ui/screens/item.ts
---

# A survivor's page is a character sheet, and its plate is the live hero — the one renderer in the shell

**Decision.** A survivor's page, the loadout and the roster's middle card draw
THE RIG LIVE into their plate — look, pack, shield, the waiting ball —
rendered into a corner of the game's canvas and copied in the same task. Lives
in [a survivor's page](../screens/item-survivor.md).

**Why.** The user's call: "we want it as a live hero". A portrait cannot show
what is EQUIPPED — the equipment is the player's, so there is no finite set to
shoot — and a character sheet is for seeing your build on your character. It is
the renderer-in-the-shell the portraits avoid, so it is one plate, and under a
pushed page the street is not drawn at all.

**Not taken.**
- A portrait per row and kit; a second canvas and renderer (a second context on a phone).
- Re-fitting the shadow box to the hero's lens (wrong for the frame drawn after).

**Consequences.** The board under the page wears the page's row while the
plate is in the document.
