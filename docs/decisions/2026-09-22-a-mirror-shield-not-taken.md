---
kind: decision
title: A mirror shield, not taken
status: rejected
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
---

# A mirror shield, not taken

**What it was.** A shield that reflected the ball by its angle of
arrival — a mirror — instead of the offset rule.

**Why not.** It removes aim. Where on the bar you catch the ball is where
it goes; that rule is what makes the game breakout, and a mirror answers
the ball's question with the ball's own answer. There is no skill left on
the bar.

**Taken instead.** Every row keeps the offset rule at its own `maxAngle`
and `gain`; the Door's `english` adds the bar's motion to it and never
replaces it. See [a shield row is an object](2026-09-22-a-shield-row-is-an-object.md).
