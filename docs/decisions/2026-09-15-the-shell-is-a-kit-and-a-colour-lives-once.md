---
kind: decision
title: The shell is a kit, and a colour lives once
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/tokens.css
  - src/ui/kit/index.ts
  - src/ui/kit/kit.css
  - src/styles.css
---

# The shell is a kit, and a colour lives once

**Decision.** Every screen is an instance of one small kit (`src/ui/kit/`)
bound to one set of tokens (`src/ui/tokens.css`, 1:1 with the Figma "UI
v3" collection); no component and no screen names a colour, a size or a
weight of its own, and a screen's own CSS is layout only — a new LOOK is a
new kit variant, never a new div.

**Why.** A change to a token has to reach every screen, and a component
that drifts drifts on twenty screens at once; the only way twenty screens
stay one dialect is if none of them can say a colour. The board's chrome
was the last holdout: `styles.css` opened with a `:root` of its own, and one
of its three colours was a second `--danger` (`#ff3b3b` against the tokens'
`#ff453a`) on the same selector, with six stylesheets reading it and nothing
but sheet order deciding which painted (2026-09-20). It is one definition
now, `styles.css` holds no literal, and it `@import`s the token file because
it is linked from `index.html` and paints before any JS — the fatal
screen's whole job is to be legible when the bundle did not.

Three things follow. The tone helpers are LAST in `kit.css`, because a
component states its own default ink and a tone is the caller saying this
line MEANS something, which has to win. The UI layer carries its own reset,
so the kit page renders without `styles.css`. The kit draws its own icons as
inline SVG — an icon font or a sprite sheet is a binary, and `ASSETS.md` is
the gate.

**Not taken.** A framework (nothing may diff a tree while the renderer
poses a horde — `el()` and kept handles instead). A light theme (the game
is a night). Apple's blue tint (blue is the sky here, so it can never be a
control; lamp amber is the one interactive colour).

**Consequences.** `npm run kit` photographs the kit page at 393 and the kit
is the one part of the app whose correctness is its picture. The three
screens that ARE art — the eye field, the map's route, the find's halo —
are the exceptions, named. Lives in [the shell and the kit](../systems/shell-and-kit.md).
