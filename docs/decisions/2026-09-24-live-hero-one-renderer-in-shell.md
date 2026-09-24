---
kind: decision
title: The live hero is the one renderer in the shell
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes: 
superseded-by: 
source:
  - src/render/hero.ts
  - src/render/stage.ts
  - src/main.ts
---

# The live hero is the one renderer in the shell

**Decision.** A survivor's page and the loadout draw the rig LIVE into
their plate — the row in its look, the pack, the shield, the waiting ball,
breathing — through the studio's body lens on a camera that sees one layer
(`HERO_LAYER`), into a scissored corner of the game's canvas, copied to
the plate in the same task. Every other row keeps a photographed portrait.

**Why.** The user's call: "we want it as a live hero". A portrait cannot
show what is EQUIPPED, since the equipment is the player's, and a
character sheet is for seeing your build on your character. The cost is
what the portraits exist to avoid — a renderer in the shell — so it is
allowed for one plate and the frame pays little: under a pushed page the
street is not rendered at all, so the pass is the frame's whole cost.

**Not taken.** A second canvas and renderer for the plate (a second
context on a phone). Re-fitting the key's shadow box to the hero's lens
(a box fitted to it is wrong for the frame drawn right after, so the fit
skips any camera but the game's). Ending the hero on the first frame its
plate is not connected (a page is built before it is mounted; `seen` says
the plate has been in the document, and only then does its leaving end
the pass).

**Consequences.** The board under the page wears the page's row while the
plate is in the document and goes back to the run's after; the plate is
painted the card's own computed colour so the hero stands on a portrait's
plate; a portrait sits under the canvas for the frames before the first
lands. Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
