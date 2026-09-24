---
kind: screen
title: Settings — W21, and the Game page, W21a
status: current
updated: 2026-09-24
figma: W21, W21a
source:
  - src/ui/screens/between.ts
  - src/meta/settings.ts
  - src/main.ts
---

# Settings

The fourth tab, and a ROUTER: five navigation rows in two groups and no
control on the tab itself. Every control lives on the page it belongs to,
and a switch is on a page only because the loop, the stage or the input
reads it — no dead toggles.

**The tab, top to bottom.**
- *The game*: **Game** (*The feel, the frame, the picture*), **Sound**
  (*Music, the shield, the street*), **How to play** (*The shield, the
  ball, and the line*).
- *You*: **Account** (*Your progress, and starting over*), **Stats** (*The
  nights, the horde, where it ends*).

**What a tap does.** Game → the Game page; Sound → [Sound](sound.md); How
to play → [the briefing sheet](how-to-play.md); Account → [Account](account.md);
Stats → [Stats](stats.md). Each page is pushed with *Settings* as its back
and the tab bar kept live.

**The Game page** (`gamePage`, *Settings* back).
- *Play*: two Toggle rows — *Pause when you leave* (*A board waits while
  you are away. Off, it plays on.*) and *Screen shake*.
- *Drag*: a Segmented *Light · Normal · Heavy* (`DRAG_FEELS`), *How far the
  shield moves for a thumb's travel.*
- *Frame rate*: *60 a second · The display's*, *Sixty saves battery — the
  display's own rate is smoother.*
- *Quality*: *Auto · Phone · Full*, *Auto fits your screen and softens the
  picture if frames drop — Full costs battery on a phone.*

A switch thrown → `onSettings(next, stackOf(here))`: saved (`zb.settings`,
salvaged like the profile), applied live (`applySettings` in `main.ts`:
the stage's shake and tier, the frame cap, the pause policy, the drag
feel), and the STACK rebuilt in place with its scroll kept — redrawing the
tab would unwind the page from under the thumb. `?quality=` outranks the
setting for the harnesses.

**Kit.** Row (navigation, toggle), Group, Section header, Segmented,
Footnote.

**Rules.** [Settings is a router](../decisions/2026-09-21-settings-is-a-router.md) ·
[a rebuild keeps where you were](../decisions/2026-09-23-a-rebuild-keeps-where-you-were.md) ·
the record is [the profile's shape](../systems/profile-and-save.md).

**Replaced** Stats as the fourth tab (2026-09-17), then a tab with the five
switches sitting on top of two rows (2026-09-18 to 09-21) —
[log](../log/2026-09-21-the-copy-pass-and-the-settings-router.md). The
Sound row is the fifth; the Figma says four.
