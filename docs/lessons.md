# Lessons taken from `../dead`

The plan (§4) allows behaviour to be learned from the older project, not
code to be copied. What was read, and what it changed here.

| Read | Lesson | Applied |
|---|---|---|
| `docs/determinism.md` | The sim domain bans engine-defined math and wall clocks; enforce with a guard, not a comment | `src/sim` uses only `Prng`, no clock; trig is confined to two call sites and documented as same-engine. A lint guard is owed when cross-engine replay matters |
| `content/creatures/corpse.ts` | A settled jointed corpse costs 10× a live body inside the solver and never sleeps; it has to *leave* the solver — four tiers: falling → solid → frozen → retiring | `Sim.corpses` is already the frozen tier (a pose record, no physics); the ragdoll spike will add only the falling/solid tiers and snapshot into it. Oldest-first eviction, capped |
| `docs/ragdoll.md` | Separate hit impulse → body region mapping, hand-off transforms, settle detection; the reaction is a modulation, not a mode switch | The sim emits hit normal + point per contact (`SimEvent.nx/ny`), which is the impulse the presentation will map to a body region |
| `docs/performance.md` | Budget per class before measuring; the frame rate a player sees is not evidence of a frame's cost; loose scene objects and extra passes are the usual leak | `window.__dead.perf()` reports step/render ms + draw calls + triangles; no post chain; every moving thing instanced |
| `site/display.ts` | Fullscreen only from a gesture, lock only after `fullscreenchange`, iPhone does neither — never block on it | `src/app/display.ts` asks on Play and swallows failure; a CSS rotate prompt replaces any lock on iPhone |
| `docs/animation-scale.md` (title only, per plan) | Count visual bodies and bone work, not triangles | Greybox bodies are three instanced capsules; no skinning until a close-up moment earns it |

## The light pass (2026-09-14)

Read `../dead` again for shadows, light and fog. What its renderer *does* is
mostly out of reach — WebGPU, TSL, a 4096 sun map, bloom, froxels, a
raymarched volume — but three of its ARGUMENTS transfer intact, and two of
them turned out to be bugs we had inherited along with its cel material.

| Read | Lesson | Applied |
|---|---|---|
| `packages/client/src/render/view.ts` — `NeutralToneMapping`, with the one-line reason | A filmic curve desaturates toward grey, which is the opposite of a painted look | We had ported `cel.ts` from that kit and kept ACES. Every warm hour was coming out brown; Neutral fixed it, and then exposed the backlight and the lamp gain as too bright, which ACES had been hiding |
| `content/world/mist.view.ts` — the ground-mist / distance-haze split, and "the far rim meets the sky with no seam" | One fog colour cannot be both the air near you and the thing the horizon resolves to | `SkyDef.fog` / `SkyDef.haze`, the haze painted as the background. The single colour had been drawing a line across the picture, on the sill |
| the same file's `T = exp(−τ²)` | Beer-Lambert has to fog the near field to make the far one dense; squaring the optical depth buys a flat foot and a fast close | `render.fog.close`, replacing a smoothstep times an overshoot constant. Our fairness rule (nothing in play is ever fogged) is the same requirement their gameplay guarantee states |
| `content/world/volumetric.view.ts` — "the beam was lighting surfaces and nothing in between… the single biggest reason the mist read as a filter over the picture rather than as air in the world" | Absorption alone cannot make fog read as air; it has to light up | **Not taken.** Names our night problem exactly — the pools are on the road, the halos at the source, the murk between them inert — but a raymarched volume is a desktop budget. The cheap analogue (the fog chunk sampling the baked lamp map) is owed, not built |
| `defaultLights` — ±45 m on 4096, and "a world bigger than this box wants CSM" | A shadow map is only expensive when the caster count and the light's frustum are both unbounded | Neither is here: a fixed ortho camera over 9 × 20 of boxes. `render.keyShadow` is one 2048² map on one box that never moves — the inverse of their note, and the reason plan §3 gets an exception for exactly one light |

## Ported, with approval (2026-09-13)

The user owns the dead kit and asked for its prim characters and animation
here. What crossed over, and what did not:

| From | Here | Note |
|---|---|---|
| `packages/body/src/view.ts` — the 27-box bone table | `src/render/body.ts`, verbatim numbers | the boxy look IS this table |
| `render/rig/poses.ts` `gaitTargets` / `idleTargets`, `rig/overlays.ts` `flinchOverlay`, `rig/tuning.ts` `RAGDOLL_LIMP` and the gait constants, `rig/types.ts` `gaitSigOf` | `src/render/gait.ts` | the character, cut to what a top-down horde needs: no IK, no moves, no aim, no doll blend. `gaitSigOf` was extended here with per-arm carriage, a hunch multiplier and an idle-break offset |
| the idle BREAK (`IDLE_BREAK_MIN/MAX/DUR`) | `idlePose`'s scan-and-settle | the kit's point stands: a standing crowd on one loop reads as paused footage |
| the leg colours (`0x2e343a` shins, `0x23282d` boots) | **changed** | correct in the kit's moonlit yard, invisible on this black stage — a walking leg had no silhouette, so bodies read as standing however hard they stepped |
| `render/cel.ts` — the three-band ramp, shade lifted to 0.45 | `src/render/cel.ts` on `MeshToonMaterial` | WebGL 2 here, not TSL |
| `zombie/tinyzombie/tankzombie` rot palettes | `CONFIG.zombies[*].palette` | the tank's charcoal lifted one step for the black stage |
| `content/clips/*` — walks baked from `content/animlib.glb` | **measured, not ported** — see below | the library's provenance is unrecorded (`ASSETS.md`), so no clip data was copied; what crossed over is a table of angles |
| `rig.ts` (3,372 lines), foot IK, the doll blend, avatars | **not ported** | plan §3: a smaller prim puppet, not the engine |

## Measuring the clips instead of copying them (2026-09-13)

The kit's zombie motion lives in baked key tables derived from
`content/animlib.glb`, whose origin that repo does not record. Rather than
copy the tables, forward kinematics was run over them in a scratch directory
and the JOINT ANGLES THEY PRODUCE were measured — facts about how a body
moves, which is what the plan's §4 means by learning from the old project.
Nothing in `../dead` was read into this repo or modified.

What the measurements said, against the same skeleton's ordinary human walk
and idle for contrast:

| | zombie | human |
|---|---|---|
| chest fold, idle | 84.0° | 15.9° (and 4° *back* once root lean is counted) |
| chest fold, walk | 50.4° + 15.4° root lean | 13.7° + 1.8° |
| head, relative to chest | 43.5° cranked BACK | 11.4° |
| head above / in front of hips, idle | 0.41 m / 0.27 m | 0.65 m / 0.08 m |
| knees, idle | 53.9° / 66.5° | 26.4° / 19.7° |
| thigh range, walk | 14°…75°, never behind the hip | −13°…49° |
| elbow, walk | held at 53.7°, travelling **1.3°** all cycle | 35.0°, travelling 10° |
| upper-arm elevation, walk | −21.5° / −43.6°, asymmetric | −5.2° / −5.4°, symmetric |
| foot lowest point, walk | −0.70 m under the hips | −0.82 m (bind is −0.83) |
| stride | 1.45 m/cycle over 1.333 s | 1.32 m/cycle over 1.333 s |

Three of those changed the model here outright. **The zombie read is the
chest, not the arms** — the arms measure almost the same as a human's in
both idles, and the hands only end up in front because the folded chest
carried the shoulders there, so `posturePose` states arm angles in world
terms and adds the fold back out of them. **The elbow is a locked hinge**,
which is why `forearmPlay` exists and is near zero for a shambler. And **the
leg never travels behind the hip**, which is `thighBias`.

Two did not survive the change of camera, and `gait.ts` says so where the
numbers are: an 84° fold and a −22° arm are both invisible or illegible from
34° off vertical. See the note there for what was kept instead and why.

The runner is deliberately measured off the kit's jog and sprint rather than
its zombie walk: far less folded, an 87° elbow that genuinely swings, and a
leg that does travel behind the hip. It is a different animal, and the
numbers say so.
