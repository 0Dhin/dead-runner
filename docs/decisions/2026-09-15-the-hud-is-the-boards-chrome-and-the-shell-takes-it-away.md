---
kind: decision
title: The HUD is the board's chrome, so the shell takes it away, and an unseen board does not run
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/main.ts
---

# The HUD is the board's chrome, so the shell takes it away, and an unseen board does not run

**Decision.** The shell writes the top screen onto the document and one CSS
rule hides the HUD; the board's world-space chrome hides under any screen but
the pause sheet. A board under a screen does not tick, and a lost WebGL context
pauses a running board whatever the settings say. Lives in [the shell and the
kit](../systems/shell-and-kit.md).

**Why.** A screen must not have to remember to hide the score. Ungated, the
first board ran under Tonight for as long as the player read: thirty-five
seconds and it opened with every body walking. three heals a lost picture but
cannot know this is a game, and the picture coming back is not permission to
resume a rally.

**Not taken.**
- Each screen hiding the HUD (twenty places to forget); the HUD as a screen on the stack.
- Trusting three's recovery alone (the sim kept ticking); resuming on the restore.

**Consequences.** Both are proved only in real time by the
[smoke](../instruments/smoke.md).
