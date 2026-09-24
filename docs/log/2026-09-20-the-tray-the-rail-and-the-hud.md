---
kind: log
title: The tray, the rail, the flash, the tokens merged, and the route drawn once
status: current
updated: 2026-09-24
date: 2026-09-20
source:
  - src/app/hud.ts
  - src/styles.css
  - src/ui/tokens.css
  - src/ui/shell.ts
  - src/ui/screens/route.ts
  - src/ui/screens/level.ts
  - src/ui/screens/place.ts
  - src/ui/kit/logotype.ts
---

# The tray, the rail and the HUD — 2026-09-20

## The rail

The transient line sat at 38 % of the screen in 26 px letterspaced caps,
one slot deep and `nowrap`. Measured over every level of both places, a
hard board raised 8–13 cards and 25–39 % landed on one nobody had finished
reading; a special's sentence ran off both edges. It became a RAIL under
the margin ([decision](../decisions/2026-09-20-every-transient-card-is-a-rail.md)):
three deep, ranked, a repeat bumping a count, a 4 px dot for the kind. The
board's card became the WIDE one with the name leading — it had been
`say(sub, …, text)`, the place and the special as the headline. The drop
labels were cut, then restored the same day leading with the drop's own
silhouette (right about blast and pierce, never right about MULTI); the
barricade going down got a card; the two wordings of a lost life became
one.

## The tray

The lives were 2 × 11 px marks at 30 % mid-rally, a rim pip 20 × 4 CSS px
on a target that slides. The COUNT moved to a tray in the apron
([decision](../decisions/2026-09-20-the-counting-is-the-trays.md)): lives
and pips left, pierce (armed alone, running over a fuse), blast, an
active's charges and the Relief's watch right; a spent glyph at 16 %; red
hearts tried and put back. The margin became two anchors. The glyphs are
`ui/icon.ts`, filled at 13 px because a 1 px stroke is under a device
pixel on a 1× screen.

## The flash

Every tap of Tonight's pickers and every way out of an ending flashed the
street: those paths clear the shell and put a screen straight back, and
the second step fell through to the fade, which takes the scrim with it.
`enterOf` stopped asking whether both sides were tabs and asks only
whether anything was there, and the shell remembers `leaving` until the
next microtask ([decision](../decisions/2026-09-20-a-replacement-is-not-an-arrival.md)).
Measured off the compositor: the card's band went 34 → 16 and back over
180 ms. Fading the panel alone was tried first and failed, because the
window's scrim lived inside the card.

## The tokens merged

`styles.css` opened with a `:root` of its own and a second `--danger`
(`#ff3b3b` against `#ff453a`), six stylesheets reading whichever painted
last. One definition now, no literal in `styles.css`, the inks and shadows
tokens too, and `styles.css` `@import`s the token file because it paints
before the bundle ([decision](../decisions/2026-09-15-the-shell-is-a-kit-and-a-colour-lives-once.md)).

## The route drawn once, and a place's page as its reference

The map's drawing moved out of `night.ts` into `routeField` (the field,
the lanes at 0.27 and 0.73, a road stopping at the circle's edge), the map
handing it state through `spot`, `road` and `label`. A place's page draws
the same route as an ITINERARY (pitch 72, nodes at 0.8, hours down the
left, nights ended down the right), every level opening a sheet in W6's
shape built from `level.ts` — what a level is, said once for both screens.
`routeMark` is the route at a twelfth of the size, a place's silhouette
on the Places rows. `PlaceRecord` keeps a place's own nights. A live
window on the page was considered and not built
([rejected](../decisions/2026-09-20-a-live-window-onto-a-places-page.md)).

## The map fits the room

The Park went eight layers and a flex item's minimum is its content, so on
a 375 × 667 the field pushed the Loadout row off the screen with *Start*
printed through the sky clock. `fitRoute` scales the whole drawing to the
room it is given; the room at the field's ends was measured at 50 (a
node's half, the halo, the caption) where it had been 28 and always
overflowed into the slack.

## The logotype is sized to its column

Pinned at 62 px the typed mark overflowed the inset on every phone under
393 (341 px into a 335 px column at 375) and the stills never caught it,
photographed at 430. `--logo` became a cap and `LOGO_FITS` in
`scripts/shots.mjs` measures it at 320, 375, 393 and 430.
