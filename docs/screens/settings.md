---
kind: screen
title: Settings — W21, and the Game page, W21a
status: current
updated: 2026-09-24
verified: cfe8f35efa
figma: W21, W21a
source:
  - src/ui/screens/between.ts#settingsPage
  - src/ui/screens/between.ts#gamePage
  - src/meta/settings.ts
---

# Settings

The fourth tab, and a ROUTER: navigation rows in two groups and no control
on the tab itself. Every control lives on the page it belongs to, and a
switch is on a page only because the loop, the stage or the input reads it
— no dead toggles.

**The tab.**
- *The game*: **Game**, **Sound** ([sound](sound.md)), **How to play**
  ([the briefing](how-to-play.md)).
- *You*: **Account** ([account](account.md)), **Stats** ([stats](stats.md)).

Each page is pushed with *Settings* as its back and the tab bar kept live.

**The Game page** (`gamePage`).
- *Play*: Toggles *Pause when you leave* and *Screen shake*.
- *Drag*: *Light · Normal · Heavy* (`DRAG_FEELS`).
- *Frame rate*: *60 a second · The display's*.
- *Quality*: *Auto · Phone · Full*.

**What a tap does.** A switch → `onSettings(next, stackOf(here))`: saved
(`zb.settings`), applied live (`applySettings` in `main.ts`), and the STACK
rebuilt in place with its scroll kept — redrawing the tab would unwind the
page from under the thumb. `?quality=` outranks the setting.

**Kit.** Row, Group, Section header, Segmented, Footnote.

**Rules.** [Settings is a router](../decisions/2026-09-21-settings-is-a-router.md) ·
[a rebuild keeps where you were](../decisions/2026-09-15-the-shell-is-a-stack.md) ·
the record is salvaged like [the profile](../systems/profile-and-save.md).
