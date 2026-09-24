---
kind: system
title: The stage and the camera
status: current
updated: 2026-09-24
source:
  - src/render/stage.ts
  - src/render/camera.ts
  - src/render/lift.ts
  - src/render/dissolve.ts
  - src/render/hero.ts
  - src/config/render.ts
  - src/main.ts
---

# The stage and the camera

The stage (`render/stage.ts`) is the renderer, the one perspective camera,
the two GPU lights (the key and a hemisphere fill — nothing else, ever),
the arena's own furniture (the sill and the breach line), the backdrop the
corridor ends in, and the switches for what a place adds around the
platform (stars, the void's furniture). It slides and never turns. Where
the camera stands is solved headless in `render/camera.ts` from the
screen's aspect; three's camera is rebuilt from that every resize. The
chrome — ball, drops, rings, the bearer, the breach line — is the game's
UI in world space and hides under any screen. Three things ride on the
stage's canvas rather than in its scene: the chrome's depth lift
(`lift.ts`), the dissolve between places (`dissolve.ts`) and the live hero
(`hero.ts`), the one renderer allowed in the shell.

## The shape

**Coordinates.** Sim (x, y) → world (x − W/2, 0, H/2 − y): the floor is
the XZ plane, up the lane is −Z, the eye is on +Z looking down and up the
lane. `wx`/`wz` are the two conversions; `screen(x, y, h)` projects a sim
point to CSS px of the canvas for the one piece of HUD drawn at a place
in the lane ([the multi-kill mark](../screens/hud.md)).

**The renderer.** `WebGLRenderer` with antialias, opaque and unpreserved —
`StageOpts.studio` alone turns on a transparent clear and a preserved
buffer, for [the studio](studio-and-art.md). Tone mapping is
`NeutralToneMapping` at `render.exposure`
([decision](../decisions/2026-09-14-tone-map-is-neutral.md)); the shadow
type is `PCFShadowMap` with the lookup patched by `render/shadowmap.ts`,
imported first so the patch lands before any material compiles
([light](render-light.md)). No post-processing pass exists
([decision](../decisions/2026-09-16-no-post-processing.md)).

**The camera** (`render/camera.ts`). A `CameraSpec` is two numbers:

- `pitch` from straight-down, a TABLE BY ASPECT — `render.camera.pitch`:
  `phone` on a 20:9 screen, `wide` on a desktop window, blended between
  `between`;
- `farScale`, the CONVERGENCE stated as what is seen: the sill row's
  on-screen scale against the paddle row's. It fixes the depth to the
  paddle row; the field of view follows from the fit.

`solveEye` finds the eye from three constraints in arena units: the bottom
edge of the screen lands `marginBottom` below the arena's near edge on
every screen; the depth to the paddle row is `farScale`'s; then EITHER the
far point (the ceiling plus `lead`, at the tallest body's height plus
`marginTop`) sits on the top edge — height-bound, a wide window, the
vertical field solved by bisection — OR the lane plus `margin` spans the
width at the paddle's row — width-bound, every phone, the far end and the
sky whatever the pitch leaves. Height-bound wins whenever the lane still
fits the width under it. `setCamera` pins one pitch and one convergence
for every aspect until reload: the dev keys and `?pitch=`/`?far=`
([params](params-and-dev.md)). The stage's `fit()` runs it on every
resize and on `view()`.

**The four camera moves are all translations** (`place()` in the stage):

- THE FOLLOW: `follow(x)` takes `follow.gain` of the paddle's world x,
  clamped to `followMax()` (gain × W/2), lerped at `follow.rate`. The fit
  does not reserve the pan.
- THE PUNCH-IN: `punch(k, x, z)` dollies the eye `punch.in` of the way
  along the line to the bearer, the target carried with it so he stays on
  his pixel. `main.ts` drives `k` as a smoothstep over the 900 ms before a
  result screen; it goes in as told and eases out at `punch.rate` once a
  screen has covered the board. The one camera move in play, never in a
  rally.
- THE MENU DOLLY: `menu(k)` slides `menu.slide` units down-lane while
  Tonight is the current screen, in at `menu.in`, home at `menu.out`.
- THE SHAKE: a decaying pan-only jitter, capped at 0.6, off under
  `prefers-reduced-motion` and `Settings.shake` (`allowShake`).

`unitsPerPixel` and `simXFromClient` map the thumb through the PADDLE
ROW's two ends projected on screen, because under a converging camera
every row has its own scale.

**The lights.** One `DirectionalLight`, the key, aimed by `aimKey` from
the hour's elevation and azimuth (`keyDirection`), stood at `keyShadow.far
/ 2` so every caster sits inside the shadow camera's range; one
`HemisphereLight` fill. The breach line is no light since 2026-09-22
(`breachLight()` hands its strength to the road and the bodies —
[light](render-light.md)). The key's shadow box is fitted every frame from
`scene.onBeforeRender` FOR THE GAME CAMERA ALONE (`view === camera`): a
box fitted to the hero's lens would be wrong for the frame after.

**The atmosphere.** `atmosphere(murk, haze, span)` sets three's `Fog`
(whose two uniforms `render/fog.ts` reinterprets as lane units —
`fogNear()`, `fogFar(span)`), the haze handed to every material, the
scene's background and the BACKDROP — a 400 × 160 quad standing past the
junction, painted the haze, so the corridor's end meets the sky at one
value ([decision](../decisions/2026-09-16-backdrop-painted-the-haze.md)).
The backdrop hides while `stars(on)` shows the shell of points, and
`beyond(on)` shows the void's furniture ([set](render-set.md)).

**The furniture.** The sill: a flat plane at the ball's ceiling, never a
wall (the ball bounces off it, the horde steps over it). The breach line:
a box at `breach.y`, its colour scaled by the pulse and by `red` — 1 in
play, eased to 0 over `ceremony.redOut` once a board is CLEARED, hidden
outright under 0.02. Ground draw order is `LAYER` (pool, shadow, mist,
furniture): a pool is additive, so a shadow drawn under one could not cut
it.

**The chrome.** `View.chrome(on)` hides the bearer, the balls, the
sprites, the rings and the drops; `Stage.chrome(on)` hides the line and
its light. `main.ts` throws both whenever a screen is up: under a screen
the street is scenery. The pause sheet is the one exception
([pause](../screens/pause.md)).

**The lift** (`render/lift.ts`, `render.chromeLift`). The ball sits on the
road and every settled corpse crests above it, so the chrome is drawn a
step along the ray from it to the eye — pure depth, the same pixel. The
step is what the neighbourhood allows: `liftAt` finds the edge-to-edge gap
to the nearest live body (a `sqrt`, never `Math.hypot`, per body per ball
per frame); at `reach` or more it is `far`, sliding to `near` at contact.
Drops ride the same lift; ground shadows never do. The two bounds are
measured, not reasoned ([lift](../measurements/lift.md),
[decision](../decisions/2026-09-15-chrome-rides-the-ray.md)).

**The dissolve** (`render/dissolve.ts`, `render.dissolve.seconds`). A card
coming to rest on Tonight re-dresses the board under the page without a
redraw (`chooseNight(…, redraw = false)` calls `dissolve.hold()` first).
`hold` renders once, copies the picture in CSS px onto a 2D canvas laid
over the scene (`.dissolve`, fixed, never hit-tested), waits two frames
(the first after a re-dress may be one the pace skips), then fades it off
the new board as a Web Animation. A second hold inside a fade copies what
is ON SCREEN at the held picture's remaining opacity
([decision](../decisions/2026-09-23-dissolve-is-a-copy.md)).

**The live hero** (`render/hero.ts`, `HERO_LAYER` 3, `render.hero`). A
survivor's page or the loadout hands the app its plate canvas
(`Between.onHero` → `showHero` in `main.ts`), and every frame the rig —
wearing that row, the pack, the shield, the waiting ball — is rendered
through the studio's body lens (`CONFIG.studio.frame.body`, `.camera`) on
a camera of its own that sees one layer: lights, and the objects named
`paddle`, `paddleLights`, `ballHalo` and `ball-*`. It draws into a
scissored corner of the game's canvas cleared to the card's own colour and
is copied onto the plate IN THE SAME TASK, before the frame's own render;
a tall plate takes `hero.tall` (a poster's framing). `View.hero(on)`
shows the rig and the balls for the pass and hides them again; the board
under the page wears the page's row (`dressBearer`) until the plate leaves
the document — `seen` says it has been in it, so a page built before it
is mounted is not ended on the frame before it arrives. Under a pushed
page the scene is not rendered at all (`screens.covered()`), so the pass
is the frame's cost ([decision](../decisions/2026-09-24-live-hero-one-renderer-in-shell.md)).

**Quality and resolution.** `tierFor` picks `phone` or `wide` by the
screen's shorter side against `perf.phoneUnder`; `retier` rebuilds the
shadow map at the tier's size; `resolution(cap)` caps the pixel ratio
under the tier's for [the governor](performance.md), reallocating the
buffer only when the ratio it draws at changes. `shadowsLive(on)` and
`refreshShadows()` are the lazy map under a screen.

**Context loss.** The canvas's `webglcontextlost`/`restored` events land
here; the stage `preventDefault`s the loss (what lets it come back),
reports `lost()` and calls `onContext` listeners. A restore re-sizes —
unless the canvas has left the document, which is how the studio ends a
session. `main.ts` pauses a board on the loss whatever `pauseOnLeave`
says and leaves it paused on the restore; the frame loop's `live` gate
carries `!stage.lost()` for the case the pause was refused
([decision](../decisions/2026-09-20-lost-context-pauses-the-board.md)).

## The rules it keeps

- The camera never yaws or rolls; every move is a translation, so the
  paddle is a horizontal line and the drag maps through one row —
  `place()` composes pan, dolly, menu slide and shake as offsets only.
- Nothing captures a direction at boot: the lift, the billboards and the
  input read `stage.camera.position` and its quaternion live.
- The key's shadow fit runs for the game camera alone (`onBeforeRender`
  guard); the hero and the studio re-aim their own lenses.
- Nothing about a camera makes the bearer bigger: his row has to fit the
  width, so a lower camera buys his projected height and which side of
  him is seen, never his scale.
- The lift's bounds are the camera's: re-run `npm run lift` when
  `render.camera.pitch` moves or a body changes shape
  ([instrument](../instruments/lift.md)).
- A board under a screen does not tick and its chrome is hidden — held
  by `scripts/smoke.mjs` in real time; the stills harness holds the frame
  clock and is blind to it ([smoke](../instruments/smoke.md)).
- The context loss and the quiet choice's dissolve are real-time claims,
  proved by `scripts/smoke.mjs` through `WEBGL_lose_context` and a card
  brought to rest.
- Only the studio preserves the drawing buffer; the game never does.

## See also

- Decisions: [perspective, slides never turns](../decisions/2026-09-16-camera-perspective-slides-never-turns.md) ·
  [the chrome rides the ray](../decisions/2026-09-15-chrome-rides-the-ray.md) ·
  [the backdrop](../decisions/2026-09-16-backdrop-painted-the-haze.md) ·
  [the menu dolly's seven](../decisions/2026-09-17-menu-dolly-slides-seven.md) ·
  [the control band quad is gone](../decisions/2026-09-17-control-band-quad-gone.md) ·
  [a pool sits under its head](../decisions/2026-09-16-pool-hangs-under-drawn-head.md) ·
  [the dissolve is a copy](../decisions/2026-09-23-dissolve-is-a-copy.md) ·
  [the live hero](../decisions/2026-09-24-live-hero-one-renderer-in-shell.md) ·
  [a lost context pauses the board](../decisions/2026-09-20-lost-context-pauses-the-board.md) ·
  [no post-processing](../decisions/2026-09-16-no-post-processing.md)
- Measurements: [lift](../measurements/lift.md) · [ball test](../measurements/ball-test.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the packs and the live hero](../log/2026-09-24-packs-and-live-hero.md)
