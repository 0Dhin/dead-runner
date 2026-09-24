---
kind: system
title: Performance — the phone budget
status: current
updated: 2026-09-24
source:
  - src/app/pace.ts
  - src/app/governor.ts
  - src/config/render.ts
  - src/render/stage.ts
  - src/render/instanced.ts
  - src/render/puppet.ts
  - src/main.ts
  - test/pace.test.ts
  - test/governor.test.ts
---

# Performance — the phone budget

The phone is the budget. The scene is cheap where phones are strong —
everything instanced, the lamps as attributes, the lightmap baked, a
handful of draw calls — and what a phone feels is FILL and REFRESH:
pixels per second. So the levers are the render rate, the pixel ratio,
the shadow map's size, and what a frame is asked to draw at all. Nothing
is built or thrown away mid-play, and the frame allocates as little as it
can. No post-processing pass exists
([decision](../decisions/2026-09-16-no-post-processing.md)). What none of
this measures is a battery: `npm run dev` on the LAN and the `f` readout
on the device is that test.

## The shape

**The cap and the skip** (`app/pace.ts`, `render.perf.fps` 60). The
loop renders at most `fps`: the display's rate is smoothed from the
`requestAnimationFrame` gaps (a frame either side of a stall ignored),
`every = max(1, floor(round(hz) / cap))`, and a skipped frame is skipped
WHOLE — no dt, no step, no draw, its time landing in the next drawn
frame's dt, clamped to `MAX_DT`. Floored, never rounded
([decision](../decisions/2026-09-20-skip-is-floored.md)). The sim is
fixed-step and indifferent: the loop accumulates and steps `sim.dt` up to
`sim.maxStepsPerFrame`, then drops time rather than spiralling. THE CAP
IS THE PLAYER'S TO LIFT: `Settings.frameRate` `'display'` passes an
infinite cap.

**Under a screen** (`screens.current() !== null`, the pause sheet
included) the cap is `perf.menuFps` (30) and the key's shadow map is
LAZY (`Stage.shadowsLive(false)`): redrawn when the camera moves, when a
board is dressed (`refreshShadows`), and every `perf.menuShadowEvery`
seconds. Under a screen that covers the board whole
(`screens.covered()`: the title, a pushed page) the scene is not
rendered at all, and only the [live hero](render-stage-and-camera.md)
pass draws.

**The tiers** (`render.perf.tiers`, `tierFor`). The quality tier is
chosen at boot by the SCREEN — its shorter side under `perf.phoneUnder`
is `phone` — never by sniffing the GPU: `phone` a 1024 shadow map,
`wide` 2048, both capping the pixel ratio at 2. `Settings.quality` is
`auto | phone | wide`; `?quality=` outranks the setting (`adaptive()`
and `applySettings` test `P.quality === null`); `Stage.retier` rebuilds
the map at the new size live.

**The governor** (`app/governor.ts`, `perf.adapt`, `auto` quality only).
THE PIXEL RATIO FOLLOWS THE FRAMES: judged on the frames of play alone,
each with its own work measured from just after the pace check to after
the render. After `quiet` seconds unjudged, `under` accrues while the rate
is below `low` of the cap AND the frame's own work is under `work` of the
budget — a frame the CPU missed gains nothing from fewer pixels and
counts as neither — and after `settle` seconds of that the ratio steps
down `steps` (2 → 1.75 → 1.5). `over` accrues at `high` of the cap and
after `hold` seconds steps back up; a step up undone inside its hold
doubles the wait, to `holdMax`. `Stage.resolution(cap)` reallocates the
buffer only when the ratio it draws at actually changes. A pinned tier
sets the cap to infinity ([decision](../decisions/2026-09-23-governor-on-pixel-ratio.md)).

**The packed horde** (`render/puppet.ts`). The bodies' InstancedMesh has
a capacity of the limbs' pool plus every live and corpse slot × the bone
count, and `count` is the bodies THERE ARE: `claim` takes the next slot
when a body walks on or a corpse first draws, `release` moves the LAST
slot's block whole into the freed one (matrices, colours, the lamp, glow
and shape attributes, the eyes), so nothing empty is drawn in either
pass. The limbs' pool is the fixed front; a harness asks `__zb.bodyAt(block)`,
never `block × N`. The shadow caster shares the arrays and takes the
same count ([bodies](render-bodies.md)).

**Uploads** (`render/instanced.ts`). three sends a whole attribute array
unless handed a range: `uploadFirst(a, n)` sends the live front,
`uploadSpan` a range, `Dirty` widens a range per frame and a whole write
outranks any range; `showFront` hides an empty pool outright. `f32` is
the one place an instanced attribute's array is narrowed.

**Frame hygiene** — four rules, each measured on a 4×-throttled CPU
([log](../log/2026-09-22-phone-freeze-pass.md)):

1. THE LIGHT SETUP NEVER CHANGES. three recompiles every lit material
   when the count of visible lights changes, so nothing toggles a
   light's visibility; the breach line is no light
   ([light](render-light.md)).
2. EVERY SHADER IS BUILT AT BOOT: `compileAsync` right after the first
   board is dressed, then one frame drawn under the title for the depth
   programs and the first uploads.
3. NO TRANSPARENT DoubleSide: three draws one twice a frame and flags it
   `needsUpdate` before each. The rings are FrontSide; the Lodge's void
   furniture keeps an OPAQUE DoubleSide, which is allowed.
4. THE FRAME ALLOCATES AS LITTLE AS IT CAN: `sqrt` over `Math.hypot` in a
   per-frame path (V8 boxes a hypot's result), no default parameters on a
   pose writer, no array literal or `for…of` per frame, scratch records
   for what a non-inlined function takes (`Puppets.arg`, `gaitIn`),
   `…To(out, …)` forms of the quaternion helpers.

And two taps that froze: the audio graph and every place's room bake in
idle time at boot, the context made suspended and resumed by the
gesture; the lamp map is summed per lamp over its own reach's box.

**Hitstop** (`render.hitstop`): for `brute` seconds after a brute goes
down no sim step runs and the puppets, the fx and the sprites get a dt of
0, while the shake, the clock, the air and the HUD's timers run on; the
log, the hash and the replay never learn it happened.

**The lost context** pauses the board and stays paused on the restore
([decision](../decisions/2026-09-20-lost-context-pauses-the-board.md)).

**The readouts.** `f` under `npm run dev` (`app/dev.ts`): fps of the
display's Hz, render and step ms, draws, k tris, the tier, the pixel
ratio of the device's, the sky's clock; `__zb.perf()` the same as an
object. `scripts/shots.mjs` prints draws, tris, render and step per
case; `scripts/smoke.mjs` holds the frame rate over five sixths of the
applicable cap.

## The rules it keeps

- The skip table (`test/pace.test.ts`): 60 → 60, 90 → 90, 120 → 60,
  144 → 72, 240 → 60; never below the cap; a 90 Hz panel with jitter
  still draws over 88; a stall does not move the measured rate; dt ≤ 0.1.
- The governor (`test/governor.test.ts`): 60 clean never steps; a hitch
  is not a trend; 45 fps steps after `settle`; never past the floor;
  CPU-missed frames cost nothing; clean frames step up after `hold`; an
  undone step doubles the wait; the first frames back are unjudged;
  idle forgets.
- No light's visibility is toggled, no transparent material is
  DoubleSide, no `EffectComposer` exists — held by reading, not by a
  test.
- MEASURE ALLOCATION AFTER A MINUTE OF PLAY: a long function deoptimises
  the first time each rare branch runs and allocates every double until
  it is recompiled (`--trace-deopt`); at twenty seconds a reading is V8's
  warm-up, not the frame's.
- A number in this note is not a measurement: those live in
  [performance](../measurements/performance.md).

## See also

- Decisions: [the phone is the budget](../decisions/2026-09-16-the-phone-is-the-budget.md) ·
  [the skip is floored](../decisions/2026-09-20-skip-is-floored.md) ·
  [nothing is built mid-play](../decisions/2026-09-22-nothing-built-mid-play.md) ·
  [a frame pays for what is seen](../decisions/2026-09-23-a-frame-pays-for-what-is-seen.md) ·
  [the governor on the pixel ratio](../decisions/2026-09-23-governor-on-pixel-ratio.md) ·
  [no post-processing](../decisions/2026-09-16-no-post-processing.md)
- Measurements: [performance](../measurements/performance.md)
- Log: [the phone-freeze pass](../log/2026-09-22-phone-freeze-pass.md) ·
  [the performance pass](../log/2026-09-23-performance-pass.md)
