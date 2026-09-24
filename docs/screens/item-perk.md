---
kind: screen
title: A perk's page — W13
status: current
updated: 2026-09-24
figma: W13
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
---

# A perk's page

`perkPage`: W13's rhythm for a row that has no object — a perk is six
floats, so its hero is its FOOTPRINT glyph, big. Inline nav bar (*Perks*
back), the tab bar live. No action: a perk is drafted on the road.

**Top to bottom.**
- THE HERO: the footprint (teal shield, white ball, violet night diamond,
  `perkGlyph`), a *Scarce* (perk) or *Prized* (gold) chip; a common none.
- The name, the eyebrow *Perk · Offered often · Shield* (the odds as words,
  the footprint as a word), the line.
- *What it changes*: a row per float of `RunMods` the perk writes, in the
  player's words — *Shield width ×1.2*, *Shield pips 4*, *Blasts armed at
  every opening +1*, *Pierce, from the first body 6 s*, *Kills that drop
  something ×1.5*, *Shove on every hit*, a ball's own verb (*How long and
  how far the fire burns*, *How long a body stays slow*, *Bodies the charge
  jumps*, *How hard it pulls*, *How high the charge builds*, *Every hit*),
  *Of every ball in your pack, on taking it +1*, *Dealt while your pack
  holds · Wildfire*, *A life, on taking it*, *Scrap, on taking it*.
- *With this perk*: *Dawns reached with it* (`stats.perks`).
- *Drafted on the road. Gone at dawn.*

**What a tap does.** Nothing to press; the back chevron and the tab bar.

**Kit.** Chip, Row, Group, Section header, Footnote, the scrap glyph.

**Rules.** the perks are NOT photographed — the glyph is the footprint
([a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md)) ·
a tier is a chip and a tone, never a border ([run](../systems/run.md)) ·
the odds as a percentage and a section explaining the footprint went
([the game never explains its own design](../decisions/2026-09-21-the-game-never-explains-its-own-design.md)).

**Replaced** nothing: built 2026-09-17 with the item pages
([log](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md)).
