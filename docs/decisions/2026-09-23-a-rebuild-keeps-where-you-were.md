---
kind: decision
title: A rebuild keeps where you were
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
---

# A rebuild keeps where you were

**Decision.** `Shell.rebuild` remembers each layer's `.sh-body` scroll
before it unmounts the stack, and a layer drawn again as the SAME screen
at the same depth gets its scroll back; anything else arrives at its top,
as it always has. Unmount and mount happen in one synchronous block, so
nothing paints between.

**Why.** A switch thrown at the foot of a page (the Game page's Quality,
the Sound page's Interface) rebuilds the stack under it, and the page
jumping to its top under the thumb that threw it read as the switch
misfiring.

**Not taken.** Patching the changed control in place (a page has no
memory, and the rule that a change redraws the whole stack keeps every
layer honest).

**Consequences.** `onSettings` and `onProfile` with a trail are safe to
call from the foot of any page. Lives in [the shell and the kit](../systems/shell-and-kit.md).
