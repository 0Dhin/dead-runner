---
kind: log
title: The floating tab bar, a rebuild that keeps its scroll, and the standings on screen
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/ui/kit/tabbar.ts
  - src/ui/kit/kit.css
  - src/ui/kit/field.ts
  - src/ui/shell.ts
  - src/ui/screens/standings.ts
  - src/ui/screens/between.ts
---

# The floating tab bar — 2026-09-23

## The bar

Once Tonight became a deck of photographs the stock bar was the flattest
thing in the app: a full-width material slab of 49 over the home
indicator's strip, four generic glyphs (a dot, an app grid, align-left
bars, a gear), the chosen tab told by colour alone and the others at 32 %
white — below a label's contrast. It became a capsule of GLASS
([decision](../decisions/2026-09-23-the-tab-bar-floats.md)): new tokens
(`--bg-glass`, the glass edge, rim, shadow and lens, `--tabbar-w`,
`--tabbar-lift`, `--tabbar-clear`), two boxes (a full-bleed band with a
dark fade that is never hit-tested, and the capsule that is), this game's
glyphs drawn at 24 in outline and fill, labels 11 px at 60 %. The chosen
tab's LENS slides between tabs by a view transition around `onPick`, the
root's cross-fade switched off so the pages still swap without animation.
The bar went OUT OF FLOW: the scroller lost its negative margin, pages pad
by `--tabbar-clear`, a sheet over the bar clears the same, the Tonight
card's height reads it. The blur moved onto the capsule alone, about two
thirds of the slab's area.

## The crash it found

A tab tapped as the window went to the background: a hidden document
skips the view transition, the update still runs, and `ready` REJECTS —
which the error traps took for a crash and put the fatal screen over a
working app. A hidden page swaps without a transition now, and `ready`
and `finished` are answered; `updateCallbackDone` is left alone, since it
rejects only when the swap itself threw. `[inert] .k-tabs__lens` lost its
name, or a covered layer's lens cancelled the whole transition.

Not taken: [collapsing to icons on scroll](../decisions/2026-09-23-a-tab-bar-that-collapses-on-scroll.md),
[a bar styled after the props](../decisions/2026-09-23-a-tab-bar-styled-after-the-props.md).

## A rebuild keeps where you were

A switch thrown at the foot of the Game page jumped it to its top under
the thumb. `Shell.rebuild` remembers each layer's scroll and gives it
back to a layer drawn again as the same screen at the same depth
([decision](../decisions/2026-09-23-a-rebuild-keeps-where-you-were.md)).

## The standings came to the screens

The Lodge's day on its page (the top five, you, *See all*), the whole day
on a page of its own (*Today · Yesterday*, your place as a tile that
scrolls to your row, a hundred deep), the ending's *Your place today*
filled in when the server has replayed the run, and Account's standings
section — the name, *Post my Lodge runs*, *Leave the standings*. The kit
gained the FIELD (a text field in the Row's shape, 17 px so Safari does
not zoom, Done on the keyboard, no autocorrect) for the name sheet, the
first thing the game asks a player to type, and the Row its `rank`,
`mine` and `rowGap`. Every read is asynchronous, drawn at once with
*Reading the standings…* ([standings](../screens/standings.md);
[the histogram](../decisions/2026-09-23-w16-a-histogram-of-the-day.md)
was not built). Shipped in 5a00705 with the title and the deck's second
pass.
