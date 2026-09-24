---
kind: decision
title: A replacement is not an arrival
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/ui/shell.css
  - scripts/smoke.mjs
---

# A replacement is not an arrival

**Decision.** A screen that REPLACES another arrives with no animation
(`enterOf` returns null when anything was there), and the shell
remembers the screen that just left (`leaving`) until the next microtask,
so a caller that clears and then mounts in one turn is a replacement too.

**Why.** The fade runs on the whole LAYER, and the layer carries the
ground the scrim is painted on — so fading a screen in fades its 0.82
scrim in with it, and the board behind comes up to full brightness for
180 ms before going back down: the whole street flashing. It was never a
gap (`replace` unmounts and mounts in one synchronous block), so the fix is
to ask for no animation, not to close anything. Written for the tab bar on
2026-09-15 ("a tab is a place you are already in, and a native tab bar
does not animate between tabs either"), it was always the wider rule:
every tap of Tonight's difficulty and place pickers flashed the street,
and so did every way out of an ending, because those paths RE-DRESS the
board — clear the shell and put a screen straight back — and the second
step had no idea it was a replacement. Fading the PANEL alone was tried
first and was not enough, because Tonight's scrim then lived inside its
hero card rather than on the shell's ground.

**Not taken.** Exit animations. A cross-fade between two layers (the
board is never uncovered, so there is nothing to fade across).

**Consequences.** Tonight's deck re-dresses the board without touching the
stack at all (`onChoose`), which is this rule taken to its end. Measured
off the compositor at 60 fps — the card's band went 34 → 16 and climbed
back over 180 ms — and held by `scripts/smoke.mjs` ([instrument](../instruments/smoke.md)),
since the stills harness holds the frame clock and is blind to it by
construction. Lives in [the shell and the kit](../systems/shell-and-kit.md).
