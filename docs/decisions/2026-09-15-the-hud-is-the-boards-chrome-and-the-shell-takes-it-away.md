---
kind: decision
title: The HUD is the board's chrome, so the shell takes it away
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/styles.css
  - src/app/hud.ts
---

# The HUD is the board's chrome, so the shell takes it away

**Decision.** The shell writes the top screen's id onto the document
(`html[data-screen]`), and ONE rule in `styles.css` hides the HUD whenever
it is set: `html[data-screen] .hud { opacity: 0; pointer-events: none }`.

**Why.** Every screen was drawing over a live score, lives and shield. A
screen must not have to remember to hide them, and none of them can be
trusted to: the HUD is the one thing outside the stack that has to know
the stack is occupied, so the stack says so where CSS can see it.

**Not taken.** Each screen hiding the HUD (twenty places to forget). The
HUD as a screen on the stack (it is the board's, not a screen's).

**Consequences.** The same rule extends to the board's chrome IN WORLD
SPACE — the paddle, the balls, the rings, the drops, the breach line —
which `main.ts` hides under any screen but the pause sheet (`View.chrome`,
`Stage.chrome`); and to the board itself, which does not TICK under a
screen (`live` asks `screens.current() === null`), a correctness rule
proved only by the real-time harness ([smoke](../instruments/smoke.md)).
The pause sheet is the one exception: a paused game shows its state.
Lives in [the shell and the kit](../systems/shell-and-kit.md) and
[the run](../systems/run.md).
