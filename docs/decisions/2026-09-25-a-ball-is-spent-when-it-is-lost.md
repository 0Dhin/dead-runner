---
kind: decision
title: A ball is spent when it is lost, switched on the shield, and settled only when a night is banked
status: accepted
updated: 2026-09-25
decided: 2026-09-25
supersedes: 2026-09-24-a-ball-is-a-thing-spent.md
superseded-by:
source:
  - src/sim/sim.ts#Sim.spendBall
  - src/sim/sim.ts#Sim.swapBall
  - src/meta/profile.ts#packFor
---

# A ball is spent when it is lost, switched on the shield, and settled only when a night is banked

**Decision.** Every ball row but the Standard is a COUNT in the stash. A
survivor carries three things: a shield, a bag, and the ball the night
opens with; the bag holds one, two or three more. A ball is SPENT when a
rally is lost with it in play, never by being played: clearing a board
with it keeps it. The next serve is another of its kind, then the next kind
the bag holds, then the Standard, which is free and never runs out. While
the ball waits on the shield, a tap on the HUD's ball switches it, the
Standard among the choices. Balls cost about two boards' pay. The stash
settles once, at bank, and the newest tab takes the save. Lives in [the
stash](../systems/stash-and-fallen.md).

**Why.** The user asked for a survivor of three slots — "shield, bag,
ball" — with the other balls added on the bag's page, balls "cheap because
we will have to buy them often", switchable through the night, and a game
"punishing but fun". Spent by being played, a switch would spend a ball, so
switching would punish the thing meant to be fun; spent when lost, skill
protects what you carry and a lost rally costs twice, a life and the ball.
The switch is at the serve, not mid-rally, because on a phone the thumb is
steering the whole rally. The settle stays at bank for the reasons it
always had: debiting as a board opens leaked three ways, and a board opens
more than once in the app's life; two tabs on one disk could spend a bag
twice.

It changes one clause of [playing is Tonight's](2026-09-25-playing-is-tonights.md),
the Shop's restock: the Shop's Restock and the ball page's Buy 1 and Buy 5
went, and a ball is bought in the pickers, a tap at a time. And one of
[one picker and slots everywhere](2026-09-24-one-picker-and-slots-everywhere.md),
the board's ball: it has no slot and no picker (`chooseBallFor` went with
them), since the ball is switched on the shield.

**Not taken.**
- Spent by the night (a ball never played is wasted); kept unless you fall
  (you would buy only after a fall).
- A lost ball that costs the ball and not the life: a separate rule, to be
  measured before it is chosen.
- A switch mid-rally from a button (a tap off the lane); a Switch drop that
  turns the ball in flight (a later power-up, if the serve switch feels
  right); a role whose verb is switching at will (a future role).
- A bag changed mid-night; a transaction across the two save keys; a merge
  by the larger number; a lock in storage.
