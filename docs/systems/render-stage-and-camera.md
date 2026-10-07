---
kind: system
title: The stage and the camera
status: current
updated: 2026-10-06
verified: 3329703d77
source:
  - src/render/stage.ts
  - src/render/camera.ts
  - src/render/dissolve.ts
  - src/render/hero.ts
---

# The stage and the camera

The stage (`render/stage.ts`) is the renderer, the one perspective camera,
the two GPU lights (the key and a hemisphere fill — nothing else, ever),
the arena's own furniture (the sill and the breach line), the backdrop the
corridor ends in, and the switches for what a place adds (stars, the void's
furniture). The camera slides and never turns; where it stands is solved
headless in `render/camera.ts` from the screen's aspect. The chrome — ball,
drops, rings, the bearer, the breach line — is the game's UI in world space
and hides under any screen. Three things ride on the stage's canvas: the
chrome's depth lift, the dissolve between places, and the live hero.

## The shape

- **Coordinates.** Sim (x, y) → world (x − W/2, 0, H/2 − y): up the lane is
  −Z. `screen(x, y, h)` projects a sim point to CSS px for the one piece of
  HUD drawn at a place in the lane ([the multi-kill mark](../screens/hud.md)).
- **The renderer** is antialiased, opaque and unpreserved — only the
  studio (`StageOpts.studio`) gets a transparent clear and a preserved
  buffer. Tone mapping is Neutral ([decision](../decisions/2026-09-14-tone-map-is-neutral.md));
  `render/shadowmap.ts` is imported first so its patch lands before any
  material compiles ([light](render-light.md)).
- **The camera** is two numbers (`render.camera`): a PITCH by aspect
  (`phone`, `wide`, blended between) and `farScale`, the CONVERGENCE
  stated as what is seen — the sill row's scale against the paddle row's.
  `solveEye` pins the bottom edge `marginBottom` below the arena on every
  screen, fixes the depth to the paddle row by the convergence, then fits
  either the far point to the top edge (a wide window) or the lane plus
  `margin` to the width at the paddle's row (every phone). `setCamera`
  pins both for the dev keys and `?pitch=`/`?far=`.
- **Four moves, all translations** (`place()`): the FOLLOW (`follow.gain`
  of the paddle's x, lerped tight); the PUNCH-IN, a dolly toward the bearer
  over the 900 ms before a result screen, never in a rally; the MENU DOLLY
  down-lane under Tonight; the SHAKE, off under reduced motion and
  `Settings.shake`. `unitsPerPixel` and `simXFromClient` map the thumb
  through the PADDLE ROW, because every row has its own scale.
- **A held lens** (`Stage.lens`, `Lens` in `camera.ts`): the harness alone
  may stand the camera anywhere, stated in sim units as a poster's lens is
  and leaning `track` of the way with the paddle, and it stays until let
  go; the solve still runs under it, so letting go lands back on play.
  Play never holds one: it is the store page's art
  ([wavedash art](../instruments/wavedash-art-and-setup.md)), and the
  rules below are play's.
- **The lights.** One key, aimed from the hour's elevation and azimuth, and
  one hemisphere fill. The breach line is no light (`breachLight()` hands
  its strength to the road and the bodies). The key's shadow box is fitted
  every frame FOR THE GAME CAMERA ALONE: a box fitted to the hero's lens
  would be wrong for the frame after.
- **The atmosphere** (`atmosphere()`): three's `Fog` (reinterpreted as lane
  units by `render/fog.ts`), the haze, and the BACKDROP past the junction
  painted the haze, so the corridor's end meets the sky at one value
  ([decision](../decisions/2026-09-14-murk-is-two-colours.md)). The
  backdrop hides while `stars(on)` shows.
- **The furniture.** The sill is a flat plane at the ball's ceiling, never
  a wall. The breach line is a box at `breach.y` whose red eases out once a
  board is cleared. Ground draw order is `LAYER`: a pool is additive, so a
  shadow drawn under one could not cut it.
- **The chrome.** `View.chrome` and `Stage.chrome` hide it whenever a
  screen is up; the pause sheet is the one exception ([pause](../screens/pause.md)).

## What rides on the canvas

- **The lift** (`render/lift.ts`, `render.chromeLift`): the ball sits on
  the road and every settled corpse crests above it, so the chrome is drawn
  a step along the ray to the eye — pure depth, the same pixel. The step is
  what the neighbourhood allows: `far` with no live body within `reach`,
  `near` at contact. Occlusion is decided at the same SCREEN POSITION,
  never the same z. The bounds are measured ([lift](../measurements/lift.md),
  [decision](../decisions/2026-09-15-chrome-rides-the-ray.md)). It never
  carries anything through the SHIELD's face (`shieldLift`): this camera
  sees the shield's back, a ball at the bar is on its far side, and a full
  step drew it over the rim and the bearer's shoulder. Capped at the face,
  the ball slides behind the rim as it comes down and is hidden for the
  instant it strikes.
- **The dissolve** (`render/dissolve.ts`): a card at rest on Tonight
  re-dresses the board without a redraw; `hold` renders once, copies the
  picture onto a 2D canvas laid over the scene, waits two frames (the
  first after a re-dress may be one the pace skips) and fades it off as a
  Web Animation. A copy, because once re-dressed the old place exists only
  in the pixels ([decision](../decisions/2026-09-23-tonight-is-a-deck.md)).
- **The live hero** (`render/hero.ts`, `HERO_LAYER`): a page hands the app
  its plate canvas and a person, and every frame the rig — wearing them, the pack,
  the shield, the waiting ball — is rendered through the studio's body lens
  on a camera that sees one layer, into a scissored corner of the game's
  canvas, and copied onto the plate IN THE SAME TASK, before the frame's own
  render paints over an unpreserved buffer. `View.hero(on)` shows the rig
  for the pass, in its display pose ([the bearer](render-bearer.md)); the
  lens orbits the survivor, not the paddle (`render.hero`), centred on him
  and the shield planted behind him. The pass borrows the studio's light,
  or a sky it is handed, and may be turned round him or closed in on his
  face (`HeroLens`: the [line-up](../instruments/lineup.md)'s midnight, noon,
  turntable and close-ups): `lend(sky)`
  swaps the key and fill, casts no shadow and leaves the shadow map
  neither redrawn nor its pending redraw spent, and the cel light is read,
  written and given back (`CelLight`). The board under the page wears the
  page's row while the plate is in the document (`seen`, since a page is
  built before it is mounted) — their own shield, or on the loadout the
  run's. Under a pushed page the scene is not rendered, so the pass is the
  frame's cost. The same pass, on two grounds, is a person's portrait
  (`Hero.still`, [studio and art](studio-and-art.md#people)) ([decision](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md),
  [facing the lens](../decisions/2026-09-24-the-hero-faces-the-lens.md)).
- **Quality**: `tierFor`, `retier`, `resolution(cap)` for
  [the governor](performance.md), `shadowsLive` for the lazy map.
- **Context loss**: the stage `preventDefault`s it (what lets it come
  back) and reports `lost()`; `main.ts` pauses the board whatever
  `pauseOnLeave` says and leaves it paused on the restore
  ([decision](../decisions/2026-09-15-the-hud-is-the-boards-chrome-and-the-shell-takes-it-away.md)).

## The rules it keeps

- The camera never yaws or rolls; every move is a translation, so the
  paddle is a horizontal line.
- Nothing captures a direction at boot: everything reads the camera live.
- Nothing about a camera makes the bearer bigger — his row has to fit the
  width; a lower camera buys which side of him is seen.
- Re-run `npm run lift` when the pitch moves or a body changes shape
  ([lift](../instruments/lift.md)).
- A board under a screen does not tick and its chrome is hidden; the
  context loss and the dissolve are real-time claims — [smoke](../instruments/smoke.md).
- Only the studio preserves the drawing buffer.

## See also

- Decisions: [perspective, slides never turns, the menu dolly's seven](../decisions/2026-09-16-camera-perspective-slides-never-turns.md) ·
  [the control band quad is gone](../decisions/2026-09-13-a-scene-changes-the-set-never-the-game.md) ·
  [a pool sits under its head](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md) ·
  [no post-processing](../decisions/2026-09-14-tone-map-is-neutral.md)
- Measurements: [lift](../measurements/lift.md) · [ball test](../measurements/ball-test.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the roster](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)
