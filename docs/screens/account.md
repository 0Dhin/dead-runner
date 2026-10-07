---
kind: screen
title: Account — W21b
status: current
updated: 2026-10-07
verified: 73b1fa74cc
figma: W21b
source:
  - src/ui/screens/between.ts#accountPage
---

# Account

What the save HOLDS, where it lives, and how to put it down — a page off
[Settings](settings.md), the tab bar live. There is no account to sign in
to; the word means the save.

**Top to bottom.**
- Under a host, first: who it says you are — your picture there in a face,
  your Wavedash name, *Signed in with Wavedash*, *Saved there*
  ([the host](../systems/host-wavedash.md)).
- *What you have*: four tiles — nights, collected (balls and shields),
  survivors (at the Camp, and how many remembered), beaten.
- *The full game*: *Not yet*, a row to [the unlock sheet](full-game.md), only
  while there is a full game to buy — everyone is full today and the seam
  sleeps, so the row is not drawn ([economy](../systems/economy-and-contracts.md)).
- *Your progress lives in this browser, and nowhere else.* — or under a
  host, *Your progress is saved to your Wavedash account.*
  ([the host](../systems/host-wavedash.md)).
- *The standings* (only with a server): *Your name* (the name sheet), a
  Toggle *Post my Lodge runs*, and, once you are on them, a Destructive
  **Leave the standings** behind [its sheet](standings.md), which turns
  posting off with it.
- *Start over*: one Destructive **Start over**.

**What a tap does.** Start over → the start-over sheet, which names what
goes (everything earned) and what is kept (the settings, the full game — a
purchase is not progress), a Destructive *Start over* and a Gray *Keep my
progress*; confirmed, `startOver()` in `main.ts` lands on a fresh Tonight.
Posting → `onSettings` with the trail. The name row → the name sheet.

**Kit.** Row (with a face), Group, Section header, Button, Footnote, the stat tiles.

**Rules.** [a destructive button must buy something](../decisions/2026-09-17-what-costs-something-asks-first.md)
· starting over takes the legacy key ([profile and save](../systems/profile-and-save.md))
· leaving turns posting off ([standings](../systems/standings.md)).
