---
kind: decision
title: One word per thing, and copy is the player's
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/loadout.ts
  - src/ui/screens/item.ts
  - src/ui/screens/place.ts
  - src/ui/screens/night.ts
  - src/ui/screens/standings.ts
---

# One word per thing, and copy is the player's

**Decision.** A night is so many BOARDS deep and the map's nodes are
boards too ("level" is the code's word, `NightNode`, never the player's);
a row is *Equipped* — on the tile, the chip, the page's button and its
eyebrow — never "in your loadout" or "taken in"; a board is *cleared*,
never "held by hand"; a fork's other side is *The other road* on the
preview and the level sheet alike; the standings are *standings*, never a
"leaderboard" or a "board"; a ball is *Picked* for a board, never
equipped. One glossary: *Score*, *Best night*, *put down*, *Scarce* ·
*Prized* (a common unlabelled), Night · The small hours · Morning, and
the verdicts. PADDLE is the code's word and SHIELD the player's,
everywhere on screen. Every ball, shield and survivor carries a `hook`
(five words or fewer, never truncates: a tile, a slot, a list) and a
`line` (at most two sentences, the page).

**Why.** "Rows", "the config", "tuned against", a lamp's hex colour and
the lane's dimensions were all on screen (2026-09-15): the Figma's amber
notes are for us, nothing a player reads may say how the game is built.
And by 2026-09-21 the same thing had three names — "11 levels" beside "8
boards" on one line, "in your loadout" on a tile and "Equipped" on its
page — and one field did a hook's job and a line's, clipping mid-word on
every shelf ("What is left of the checkpoint. The baseli…").

**Not taken.** Renaming `paddle` in the code and the saves (a migration
for nothing).

**Consequences.** `test/profile.test.ts` holds the contracts' copy; the
copy pass ([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md))
is where the words were fixed. Lives in every screen note.
