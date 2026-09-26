---
kind: system
title: Performance — the phone budget
status: current
updated: 2026-09-25
verified: 27a1eb4772
source:
  - src/app/pace.ts
  - src/app/governor.ts
  - src/render/instanced.ts
  - src/render/puppet.ts
  - src/render/stage.ts
---

# Performance — the phone budget

The phone is the budget. The scene is cheap where phones are strong —
everything instanced, the lamps as attributes, the lightmap baked — and
what a phone feels is FILL and REFRESH. So the levers are the render rate,
the pixel ratio, the shadow map's size and what a frame is asked to draw at
all. Nothing is built or thrown away mid-play, and there is no
post-processing pass ([decision](../decisions/2026-09-14-tone-map-is-neutral.md)).
What none of this measures is a battery: `npm run dev` on the LAN and the
`f` readout on the device is that test.

## The shape

- **The cap and the skip** (`app/pace.ts`, `render.perf.fps`): the loop
  renders at most the cap; N is the measured display rate over the cap,
  FLOORED, and a skipped frame is skipped whole
  ([decision](../decisions/2026-09-16-the-phone-is-the-budget.md)). The sim steps
  `sim.dt` up to `sim.maxStepsPerFrame`, then drops time rather than
  spiralling. `Settings.frameRate` may lift the cap.
- **Under a screen** the cap is `perf.menuFps` and the key's shadow map is
  LAZY (`Stage.shadowsLive`): redrawn on a camera move, a re-dress and
  every `menuShadowEvery` — never by the live hero's pass, which runs
  first in the frame and would otherwise spend the redraw on a map of the
  rig alone (`Stage.lend`). Under a screen that covers the board whole the
  scene is not rendered at all, and only the
  [live hero](render-stage-and-camera.md) draws — and, a frame each, a
  person's portrait sitting ([people](studio-and-art.md#people)), never
  while the board is played.
- **The tiers** (`render.perf.tiers`): chosen at boot by the screen, never
  by sniffing the GPU; `?quality=` outranks the setting; `Stage.retier`
  rebuilds the map live.
- **The governor** (`app/governor.ts`, `perf.adapt`, `auto` only): the
  pixel ratio steps down after a while of play under the cap — but only
  when the frame's own work is small, since a frame the CPU missed gains
  nothing from fewer pixels — and back up after clean seconds, the wait
  doubling each time a step up is undone
  ([decision](../decisions/2026-09-16-the-phone-is-the-budget.md)).
- **The packed horde** (`render/puppet.ts`): `count` is the bodies there
  are; `claim` takes the next slot, `release` moves the last slot's block
  whole into the freed one, so nothing empty is drawn. A harness asks
  `__zb.bodyAt(block)`, never `block × N`.
- **Uploads** (`render/instanced.ts`): three sends a whole array unless
  handed a range, so a pool sends its live front (`uploadFirst`,
  `uploadSpan`, `Dirty`) and an empty pool is not drawn. `f32` is the one
  place an instanced array is narrowed.
- **Hitstop** (`render.hitstop`): after a brute goes down no sim step runs
  and the puppets, fx and sprites get a dt of 0; the log never learns it.
- **A lost context** pauses the board and stays paused on the restore
  ([decision](../decisions/2026-09-15-the-hud-is-the-boards-chrome-and-the-shell-takes-it-away.md)).

## Frame hygiene

1. **The light setup never changes.** three recompiles every lit material
   when the count of visible lights changes, so nothing toggles a light's
   visibility; the breach line is no light ([light](render-light.md)).
2. **Every shader is built at boot**: `compileAsync` after the first board
   is dressed, then one frame drawn under the title for the depth programs.
3. **No transparent DoubleSide**: three draws one twice a frame and flags
   it `needsUpdate` before each. An opaque DoubleSide is allowed.
4. **The frame allocates as little as it can**: `sqrt` over `Math.hypot`
   (V8 boxes it), no default parameters on a pose writer, no array literal
   or `for…of` per frame, scratch records (`Puppets.arg`), `…To(out, …)`
   helpers; a look re-dressed mid-night is written over the arrays built
   for it (`Puppets.fallen`), never made anew.
5. **Nothing heavy on a tap**: the audio graph and every room bake in idle
   time at boot; the lamp map is summed per lamp over its own reach.

**Measure allocation after a minute of play**: a long function deoptimises
the first time each rare branch runs and allocates every double until it
is recompiled (`--trace-deopt`); at twenty seconds a reading is V8's
warm-up.

## The rules it keeps

- The skip table — `test/pace.test.ts`; the governor — `test/governor.test.ts`.
- No light toggled, no transparent DoubleSide, no `EffectComposer` — held
  by reading, not by a test.
- `scripts/smoke.mjs` holds the frame rate over five sixths of the cap; the
  numbers are [performance](../measurements/performance.md).

## See also

- Decisions: [the phone is the budget](../decisions/2026-09-16-the-phone-is-the-budget.md) ·
  [nothing is built mid-play](../decisions/2026-09-22-nothing-built-mid-play.md) ·
  [a frame pays for what is seen](../decisions/2026-09-16-the-phone-is-the-budget.md)
- Log: [the phone-freeze pass](../log/2026-09-22-phone-freeze-pass.md) ·
  [the performance pass](../log/2026-09-23-performance-pass.md)
