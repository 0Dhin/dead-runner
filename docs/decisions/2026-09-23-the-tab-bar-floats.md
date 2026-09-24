---
kind: decision
title: The tab bar floats, and the lens slides
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/kit/tabbar.ts
  - src/ui/kit/kit.css
  - src/ui/tokens.css
---

# The tab bar floats, and the lens slides

**Decision.** A capsule of GLASS (`--bg-glass`, a light top edge, a
hairline rim, a shadow), 336 × 58 at most, inset from the edges and lifted
`--tabbar-lift` over the home indicator's strip (the strip less 12, never
under 12), in place of the stock full-width slab. Two boxes: `.k-tabs` is a
full-bleed band at the panel's foot with a dark fade, never hit-tested;
`.k-tabs__bar` is the capsule and the one thing that takes a tap. The
chosen tab sits in a LENS of lighter glass that SLIDES between tabs — a
view transition around `onPick`, the lens named `k-tab-lens`, the root's
cross-fade off so the pages still swap with no animation. The glyphs are
this game's, outline until chosen and filled once: a crescent moon with a
star, the bearer's shield, a clipboard with a tick cut out of the fill,
the sliders. Labels 11 px at 60 % white.

**Why.** The stock slab was the flattest thing in the app once Tonight
became a deck of photographs: four generic glyphs, the chosen tab told by
colour alone, the others at 32 % white, below a label's contrast. A
floating capsule is where the platform itself went; it lets the live
street under every tab's scrim show at its sides; it costs the same
height; and it blurs a third less. The bar is drawn afresh with every tab
(each screen declares its own), so there is no element to move — a view
transition captures the lens before and after.

**The crash it found.** A hidden document skips the transition and a
skipped one's `ready` REJECTS, which the error traps took for a crash and
put the fatal screen over a working app (a tab tapped as the window went
to the background). A hidden page swaps without one, and `ready` and
`finished` are answered — never `updateCallbackDone`, which rejects only
when the swap itself threw. `[inert] .k-tabs__lens` has no name, or a
covered layer's lens would cancel the slide.

**Not taken.** [Collapsing to icons on scroll](2026-09-23-a-tab-bar-that-collapses-on-scroll.md).
[A bar styled after the game's props](2026-09-23-a-tab-bar-styled-after-the-props.md).

**Consequences.** The bar is OUT OF FLOW, so a page pads by
`--tabbar-clear`, a sheet over it clears the same, and the scroller lost
its negative margin; items stay the capsule's only children, so
`.k-tabs__item:nth-child(N)` still names the Nth tab in the harnesses.
Lives in [the shell and the kit](../systems/shell-and-kit.md).
