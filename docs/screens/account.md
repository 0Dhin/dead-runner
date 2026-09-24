---
kind: screen
title: Account — W21b
status: current
updated: 2026-09-24
figma: W21b
source:
  - src/ui/screens/between.ts
  - src/ui/screens/standings.ts
  - src/ui/screens/fullgame.ts
  - src/main.ts
---

# Account

What the save HOLDS, where it lives, and how to put it down — off
[Settings](settings.md), *Settings* back, the tab bar live. There is no
account to sign in to; the word means the save.

**Top to bottom.**
- *What you have*: four tiles — *Nights* (*n reached dawn*), *Collected*
  (*7 of 24 · balls, shields, survivors*), *Scrap* (*to spend*), *Beaten*
  (*n of 9 · places at a difficulty*, `beatable()`).
- *The full game*: *Yours* in gold as a value row, or *Not yet* as a
  navigation row to [the unlock sheet](full-game.md).
- *Your progress lives in this browser, and nowhere else.*
- *The standings* (only with a server): *Your name* (the name sheet), a
  Toggle *Post my Lodge runs*, a footnote — *The standings keep your name
  and your Lodge runs, and nothing else about you.* (*Nothing is posted from
  this session.* when sealed) — and a Destructive **Leave the standings**
  behind [its sheet](standings.md), which turns posting off with it.
- *Start over*: one Destructive **Start over**, *Everything above goes, and
  your settings stay.*

**What a tap does.** Start over → THE START-OVER SHEET: *Start over?* with
*3 nights · 420 scrap*, *Everything you have earned · Gone* in red, *Your
settings · Kept*, *The full game · Kept* (a purchase is not progress), a
Destructive *Start over* and a Gray *Keep my progress*, *There is no
undoing this.* Confirmed → `onReset` → `startOver()` in `main.ts`:
`clearAll` (the profile, the night and the legacy best), a fresh profile
with today's dailies, every derived number re-seeded, and a new night
shown on Tonight. Posting → `onSettings` with the trail. The name row →
the name sheet.

**Kit.** Row (value, navigation, toggle), Group, Section header, Button,
Footnote, the stat tiles.

**Rules.** [a destructive button must buy something](../decisions/2026-09-17-a-destructive-button-must-buy-something.md)
(the sheet names the act, never *Yes*) · starting over is the app's to do
and takes the legacy key ([profile and save](../systems/profile-and-save.md)) ·
leaving turns posting off ([standings](../systems/standings.md)).

**Replaced** nothing: built 2026-09-21 with the router
([log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md)); the
full-game row 2026-09-22, the standings 2026-09-23.
