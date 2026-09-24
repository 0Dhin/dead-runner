---
kind: screen
title: The find — W8
status: current
updated: 2026-09-24
figma: W8
source:
  - src/ui/screens/draft.ts
  - src/ui/screens/loadout.ts
  - src/main.ts
---

# The find

The one permanent moment in a run, after a Cache board (`run.owed ===
'find'`), so it is the one with a flourish: a halo of two soft rings
(`dr-halo`, the `back` layer) and nothing else. Scrim 0.72.

**Top to bottom.**
- The eyebrow *A find* or *A cache*.
- THE THING FOUND: a shield or a ball row marked `find` that is not yet
  owned, photographed big, its name and a *Shield* / *Ball* chip in the
  state tone; with nothing left to find, A CACHE OF BALLS for the pack
  (*Frost ×3*, *Into the pack*) — or, for a player with no ball but the
  Standard, the duplicate's scrap.
- One line: *hook. Yours for good.* / *hook. Home with you at dawn.* /
  *Banked. Scrap outlives the night.*
- *Carry one into the next board*: a Segmented of the three drops (a
  Segmented, because these SELECT), the chosen drop drawn as itself with
  its line — pierce first.
- **Take it into the night** (Filled), pinned at the foot.

**What a tap does.** The button keeps the row (`run.keep`, and the profile
writes it down through `onKeep` — never on a shaped run), or takes the
cache, or banks the scrap; carries the drop (`run.carryDrop`, it FALLS at
the next board's opening); and walks on to the map. A shield found by a
bare bearer is worn at once and remembered, and taken off the lost list.

**Kit.** Chip, Segmented, Button, the scrap glyph.

**Rules.** [a row that selects is not a row that navigates](../decisions/2026-09-15-a-row-that-selects-is-not-a-row-that-navigates.md) ·
[a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md) ·
what a find pays and the cache are [the run's](../systems/run.md) and
[the stash's](../systems/stash-and-fallen.md).

**Replaced** three Navigation rows for the drops, each promising a screen
([log](../log/2026-09-15-the-shell.md)); the flat 30 scrap of an empty find
became a cache 2026-09-24.
