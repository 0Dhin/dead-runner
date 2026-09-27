---
kind: screen
title: The board preview — W6
status: current
updated: 2026-09-26
verified: 4ca358a3cd
figma: W6
source:
  - src/ui/screens/night.ts#nodePreview
  - src/ui/screens/level.ts
---

# The board preview

A sheet over the map (the map visible above it): what a road holds before
it is walked. Everything is read straight off the generated board, so the
horde named is the horde met; the parts are `level.ts`'s, shared with
[the place's level sheet](place.md), so two screens never disagree about
what a Nest is. A level is THREE FACTS at a glance, and a line only for
what is out of the ordinary.

**Top to bottom** (the head underlined toward danger on a hard road).
- The head, pinned (`levelChrome`, shared with the place's): the node as
  the map draws it, its label, the place and hour, the *Hard road* chip on
  the hard road and no other (what it pays is one of its facts), and the ×.
- THE FACTS (`levelFacts`): *Threat* as five pips; *Walks in* as the horde
  itself, each kind's portrait over its count; *Pays* as a word in its
  colour (*Perk*, *Find*, *+2 shield*, *Trader*, and *Dawn*, where the
  night banks) over a half-line — on the hard road *+30 scrap · 1.5×
  score*. A bare bearer's shelter pays a find (`paysFor`). Each road card
  is said to a reader once, as a whole.
- AT A FORK the facts are BOTH ROADS SIDE BY SIDE (`forkCards`), a card
  each with the same three facts and the special's name, the hard road's
  headed in red; the one this sheet is about is picked (the tint ring and
  a check), and a tap on the other puts its sheet in this one's place,
  quietly (`shell.replace`).
- THE NOTES (`notes`), only those that apply, one line each: the fallen
  first when they are down this road (*Lee is holding out here.* — clear it
  yourself to bring them home — or *Lee has turned.*), with their face;
  the special in its own words; *The lane.* with a *Weak* or *Drop* chip
  on a cordon or an open edge; *The Relief holds it.* when it does (it
  plays itself on the Standard and banks nothing); what the Scout saw
  (`Run.ahead`): the row found here, or the cache, or the scrap when
  nothing is left to find, *The trader's stall* and its wares at their
  prices, *Someone is sheltering here* with who they are, or *Nobody is
  sheltering here* — a draft is never scouted ([survivors](../systems/survivors.md));
  and *Good here: Frost, in the bag.* when a ball the bag holds suits the
  board — a fact, since the ball is switched on the shield before a serve
  ([hud](hud.md)). None of the bag on a siege.
- **Walk this road** (Filled), the road picked. The head's × is the way
  back to the map.

**What a tap does.** *Walk this road* opens the board. The other road's
card → this sheet for it. The ×, a drag, a tap outside, Escape or back →
the map ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).

**Kit.** Sheet head, Node, Chip, Button; the facts, the road cards and the
notes are the screen's own.

**Rules.** a hazard and a special are said before they are walked into
([night and board](../systems/night-and-board.md)) · a fork is chosen
between two things seen together, never one remembered · a sheet is felt
over what is beneath ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
