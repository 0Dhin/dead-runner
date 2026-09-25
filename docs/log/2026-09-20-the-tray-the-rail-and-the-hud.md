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
  - src/ui/screens/place.ts
  - src/ui/kit/logotype.ts
---

# The tray, the rail and the HUD — 2026-09-19 and 20

- **The rail** (`3674f39`). The transient line sat at 38 % of the screen
  in 26 px caps, one slot deep; a hard board raised 8–13 cards and 25–39 %
  replaced one nobody had finished reading. It became a rail under the
  margin, three deep and ranked
  ([decision](../decisions/2026-09-20-the-counting-is-the-trays.md)).
  The drop labels were cut, then restored leading with the drop's
  silhouette (`6385c63`) — right about blast and pierce, never about multi.
- **The tray** (`56cbe60`). A rim pip was 20 × 4 CSS px on a target that
  slides; the COUNT moved to a tray in the apron
  ([decision](../decisions/2026-09-20-the-counting-is-the-trays.md)), red
  hearts tried and put back, the glyphs filled at 13 px because a 1 px
  stroke is under a device pixel on a 1× screen.
- **The flash** (`238c5d3`). Every pick on Tonight and every way out of an
  ending flashed the street: those paths clear the shell and put a screen
  straight back, and the second step fell through to the fade, which takes
  the scrim with it. `enterOf` asks only whether anything was there, and
  the shell remembers `leaving` until the next microtask
  ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md));
  fading the panel alone was tried first and failed.
- **The tokens merged** (`157b20e`). `styles.css` had a `:root` of its own
  and a second `--danger`, six stylesheets reading whichever painted last.
- **The route drawn once** (`887af53`). `routeField` out of `night.ts`, a
  place's page drawing the same route as an itinerary, `routeMark` its
  silhouette; a live window on the page was not built
  ([rejected](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)).
  The Park's eight layers pushed the Loadout row off a 375 × 667, so
  `fitRoute` scales the drawing to its room.
- **The logotype sized to its column** (`f5d9804`): at 62 px it overflowed
  every phone under 393 and the stills, photographed at 430, never caught
  it; `LOGO_FITS` in `scripts/shots.mjs` measures it at four widths.

Systems: [shell-and-kit](../systems/shell-and-kit.md); screens:
[hud](../screens/hud.md), [place](../screens/place.md).
