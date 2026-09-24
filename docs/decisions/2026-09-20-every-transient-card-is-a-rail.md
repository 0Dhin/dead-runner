---
kind: decision
title: Every transient card is a rail under the margin
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/styles.css
---

# Every transient card is a rail under the margin

**Decision.** Every transient card sits in a RAIL under the margin: small
type, three deep, each card's kind carried by a 4 px dot (danger, state,
info), a repeat bumping a COUNT rather than taking a slot, and the LOWEST
RANK dropped when a fourth arrives — never the newest. It does not dim in
flight. The board's name is the rail's WIDE card at its opening, the name
leading and the place, the special and the watch beneath, said when the
board is first SEEN (`announceBoard`).

**Why.** It replaced ONE line at 38 % of the screen's height in 26 px
letterspaced caps — across the lane at the height the ball and the horde
are, at full opacity while the margin dimmed around it, one slot deep so
the newest wiped whatever was still being read, and `nowrap` so a
special's sentence ran off both edges. Measured over every level of both
places: a hard board raises 8–13 cards and 25–39 % of them landed on one
nobody had finished. Not dimming is the margin's rule applied: the margin
is reference checked between rallies, a card is an EVENT, and an event you
cannot read during the rally it belongs to is not worth drawing. A card
fired under Tonight has faded before anyone can read it, which is why the
board is announced when seen.

**What gets a card, and what does not.** A drop caught IS carded, quietly
and last in rank, leading with its own silhouette — cutting it was right
about blast and pierce, which the tray counts, and never right about
MULTI, which is not a held thing at all. The barricade going down is
carded (its consequence cannot be seen coming); `gapCrack` is not (the
planks are the count). A life is ONE card however it went.

**Not taken.** A stack whose nodes are reused (a card's text rewritten
when the one above expires reads as a glitch — a node per card instead).

**Consequences.** `RAIL` is 3, what fits under the margin on the shortest
phone without reaching the lane. Lives in [the HUD](../screens/hud.md).
