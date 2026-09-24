---
kind: system
title: Light — the hour, the shadows, the lamps, the murk
status: current
updated: 2026-09-24
source:
  - src/config/sky.ts
  - src/render/sky.ts
  - src/render/shadowmap.ts
  - src/render/shadow.ts
  - src/render/set/light.ts
  - src/render/groundlight.ts
  - src/render/fog.ts
  - src/render/cel.ts
  - src/render/bodylight.ts
  - src/config/render.ts
  - src/config/scenes.ts
---

# Light — the hour, the shadows, the lamps, the murk

The hour is a table and the place is a set: `CONFIG.sky.frames` says
everything about the LIGHT — key, fill, murk, haze, cel floor, body tint,
how far on the lamps are, how dark and how soft a cast shadow is — and a
scene says only what stands where and what colour its lamps are. Two
GPU lights exist, the key and a hemisphere fill; the key alone has a
shadow map. A LAMP is not a light but a FIELD with three users; every
light that moves is summed into the road; the murk is stated up the lane
in two colours; the set is painted, not rendered, and the tone map is
neutral so it stays that way. The clock runs at `sky.rate` and nothing is
rebuilt when the hour moves — `scenery.applySky` re-applies the table
every frame.

## The shape

**The hour** (`config/sky.ts`, `render/sky.ts`). A `SkyDef` is `hour`;
`key {color, intensity, elevation, azimuth}` (0° is down the arena from
beyond the horde, 90° from the right); `fill {sky, ground, intensity}`;
`fog` (the murk, the air at road level); `haze` (what the far end and
everything high resolves to, and what the background is painted);
`fogSpan`; `shade` (the cel ramp's floor); `lamps` (0..1, how far on the
place's lamps are); `mist`; `shadow` (the colour a cast shadow multiplies
the ground by — the hue source for the sprites and the ramp's dark end);
`bodies {tint, gain}`; `shadowStrength`; `shadowSoft` (a penumbra width in
WORLD units). `skyAt(hour, out, frames)` walks the table, easing between
the two frames either side and wrapping across midnight; a place may hand
its own frames (`SceneDef.sky` — the Lodge's one frame at rate 0). The
dark hours are authored once as `NIGHT_LOOK` and shared by the midnight,
small-hours and 21:00 frames: the MOON is the street's main light, cool
and strong, so the lane sits at a moonlit blue with the sodium pools warm
against it ([decision](../decisions/2026-09-22-night-is-a-colour.md),
[night luma](../measurements/night-luma.md)). The day is warm light and
blue shadow: a golden key over a sky-blue fill, the sun carrying the
frame because the Street's asphalt pulls warm light back to grey.
`SkyState.night` is the hour's `lamps` BEFORE a board scales them, so a
light that is not a lamp shows by it and a blackout's ball is still its
light.

**The key and its map** (`stage.ts`, `render/shadowmap.ts`,
`render.keyShadow`). One directional light aimed by `keyDirection`
(elevation floored at `minElevation` while shadows are on), one ortho
box — affordable because the camera slides over a 9 × 24 set and one box
holds what it sees ([decision](../decisions/2026-09-14-the-key-has-a-real-shadow-map.md)).
The box is FITTED every frame to what the game camera sees: its up the
lane, the four corner rays met with the ground (or the place's lowest
floor, `Stage.shadowFloor`) and a plane `fit.high` above it, clamped to
the old `extent` across and up the lane to where the murk has closed
(`fog.far`), its side quantised to `fit.step` and its centre snapped to
whole texels so the follow never makes an edge crawl. The PCF lookup is
patched: a fixed two-ring pattern that SCOUTS with five taps (the centre
and every other outer tap) and pays the remaining twelve only on a
penumbra — no per-pixel noise, nothing to crawl. `shadowStrength` is
three's `shadow.intensity` and `shadowSoft` becomes `radius` through the
fit's texel, so a phone's 1024 map and a desktop's 2048 draw the same
edge ([decision](../decisions/2026-09-22-shadow-filter-fixed-and-fitted.md)).
THE JUNCTION CASTS NOTHING: a set box whose centre is past the corridor's
end plus `farCast` is put behind the near plane in the depth material
(`depthCutAt`), per instance ([decision](../decisions/2026-09-22-the-junction-casts-nothing.md)).
The horde casts from plain boxes through a third mesh
([bodies](render-bodies.md)); the ball from an unlifted proxy
([ball](render-ball-and-vfx.md)).

**Sprite shadows** (`render/shadow.ts`, `set.shadow`). A LAMP's shadow
only: `shadowAt` sums every lamp's pull by proximity, its length per unit
of caster height to `maxPerHeight`, its alpha by the hour's `lamps` gain
— nothing at 0, or a daylight body wears two shadows. Baked for the props
at dress, re-aimed for the horde each frame, re-thrown for the props when
the lamps have dimmed past `shadow.rethrow`. Never black: the ground
multiplied by the hour's `shadow` (`MultiplyBlending`, tone map and fog
off), drawn over the pools (`LAYER`) because a pool is additive and a
shadow under one cannot cut it. The key is not in `Casters`.

**Lamps as a field** (`render/set/light.ts`, `set.lamp`). `Casters` is
the scene's real lamps, each standing over its POOL's centre (not its
post) at its head's height, with three users
([decision](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md)):

- the LIGHTMAP, baked per board (`bakeLampMap`, each lamp walking its own
  reach's texels): R/G the skirt by group (steady, flickering), B/A the
  core, multiplied into the ground's irradiance by `lampLit` — a pool sits
  IN the road and the grain shows through it, FLATTENED where the light is
  full (`flatten`);
- a FLOAT and a DIRECTION per instance (`lampAt`: `lampLight`, `lampDir`)
  on props once at dress and on bodies every frame, emissive so it lights
  the shade side, shaded by the face through the cel band
  ([decision](../decisions/2026-09-16-a-light-on-a-thing-has-a-direction.md));
- every sprite shadow.

A POOL IS A SKIRT AND A CORE: `(1 − d/reach)^1.5` to the hood's edge and
a tight gaussian under the head in a hotter sodium (`core.hot`, `mix`) —
never white, which is bleach on asphalt — round, reaching `poolRadius`
so the dark between lamps stays dark ([decision](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)).
The flickering group stutters (`stutter`) or, on a fire-lamped place,
breathes (`fire`, `PropGlow.mode: 'fire'`); the balls' light is the same
field's second half (`glowAt`, `glowLight`, `glowDir`, `SceneLight.glows`
— the balls, then the Beacon), and a ball lights the set it passes at
`set.glow`.

**Every light on the ground is the road's** (`render/groundlight.ts`,
`render.groundLight`). The ground material sums a per-frame list of up to
`max` MOVING lights — the balls' pools first (never dropped), a fire's
leaving `spare` slots for the pickups, the fallen's, the Beacon's — and the
breach line's band into its irradiance, so every pool shows the surface
it lands on, a stain and a sprite shadow fall over it, and two pools that
meet MERGE (`1 − Π(1 − v)`, stepped once). `groundBand` is the only band
function in the game: `bands` flat tones at `hard`, the falloff left
SMOOTH under the first step so a pool melts into the road, each step's
threshold moved by the surface's own grain and a slow wander in world
space (`edge`), a smooth hot `core` under a moving light's source. The
lamps' skirts take the same steps before the hour and the flicker
multiply in; the lamps' core and a painted glow (the backlight, the
signal) stay smooth ([decision](../decisions/2026-09-22-ground-light-stepped-by-one-rule.md)).
Writers call `Sprites.light` → `groundPool`; the board's sprite pool
publishes the list once a frame under its chrome.

**The breach light** (`render.breachLight`, `Stage.paintLine`,
`Puppets`). No point light: a band IN the road along the whole line
(`reach` up the lane, `below` onto the apron, a little brighter mid-lane),
stepped like every pool, and the same red on the BODIES within
`bodies.reach` of the line through the balls' per-instance term — never
on the bearer. Its strength is the road's rest plus the pulse, times the
red left, 0 when the chrome is off
([decision](../decisions/2026-09-22-the-breach-light-is-painted.md)).

**The murk** (`render/fog.ts`, `render.fog`). Two colours — `fogColor`
(three's, the murk) and one shared `uHaze` — stated in arena units UP
THE LANE by a ShaderChunk patch that reaches every material: the murk
closes as `1 − exp(−close·u²)` from `from` past the ceiling over `depth`,
THINS with height (`half`), and its edge BILLOWS and MOTTLES; the deep
haze closes over `hazeDepth` with no height term to `hazeMax`, leaving the
junction and the last pools a silhouette against the sky. A special
overrides where the murk begins and how deep it closes (`setMurk`,
module-level so `fogNear`, `fogFar` and `hazeAt` agree); additive things
take the deep haze by hand (`hazeAt`), custom shaders through `hazeLaw`.
The haze rides `Material.prototype.onBeforeCompile`; the two hooks that
shadow it (`cel.ts`, the road) call `bindHaze` themselves
([decision](../decisions/2026-09-14-murk-is-two-colours.md)).

**Tone map and cel** (`stage.ts`, `render/cel.ts`, `set.rim`,
`set.grounding`, `render.character`). `NeutralToneMapping` at
`render.exposure` ([decision](../decisions/2026-09-14-tone-map-is-neutral.md)).
The cel material is a toon ramp lifted by the hour's `shade` whose DARK
END pulls to the hour's shadow hue and blends to white at the lit end —
warm light, cool shadow ([decision](../decisions/2026-09-17-the-shade-has-a-hue.md));
the lamp and glow terms keep the scalar band (a lamp through a blue
ramp would blue the lamp); a rim of sky lights every face edge-on to the
camera (`set.rim`); everything cel-lit GROUNDS over its last half-unit
(`set.grounding`), painted contact occlusion. THE CHARACTER LIGHT
(`CEL_CHARACTER`, the horde's and the bearer's alone): a rim of the key
on edges that face it, a saturated terminator warmed on skin, a ramp that
darkens the legs painted over the finished pixel after fog and the tone
curve, and the kind's HUE THROUGH THE MOON — in linear light, on the
reflected light alone, by `hue.keep × night` — so a walker's blue-tinted
shade side keeps its own colour without turning orange under a lamp
([bodies](render-bodies.md)). The bearer has a light of his own
(`render.paddle.hero`, [bearer](render-bearer.md)).

**Special skies** (`sky.variants`, `castSky`). A CAST is per-channel
multipliers on key, fill, fog, haze, shadow, mist and body tint applied by
how far on the LAMPS are, so it belongs to the dark hours; `clear` is 1,
`frost` a hard cold moon, `blood` WINE (red is the breach line's). It
belongs to a SPECIAL the player walked into, never to the date
([decision](../decisions/2026-09-18-a-cast-belongs-to-a-special.md)). The
order in `applySky`: the table, then a blackout's lamp scale — the key and
the fill dimmed by the ROOT of it as far as it is night — then the cast,
then every reader. `?sky=` pins one (`Scenery.cast`).

**A low key never comes across the canyon** — facades 3.2–6.5 tall set
back 4.6 either side of a 9-wide lane: the lower the key, the nearer its
azimuth runs to the lane's axis, sunrise backlit down the lane, 08:30 and
15:00 authored high ([decision](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md)).

## The rules it keeps

- `test/sky.test.ts` walks the clock: the key's elevation over 3°, no
  field jumping, the haze at or above the murk at every hour, every
  special's fog, lamps and sky legal.
- Nothing in play is ever fogged: the murk begins past the ball's
  ceiling (`from + depth ≤ spawn.at − jitter`).
- The murk sits at or under the road's own value where it begins, or the
  leading edge lifts the road and draws a line the other way.
- No material may name a uniform `uHaze` (`fog.ts` binds the shared one
  over it).
- Nothing toggles a light's visibility ([performance](performance.md));
  no GPU point light exists, and there will be none.
- A sprite shadow draws nothing at `lamps` 0; a prop's sprite is
  re-thrown when the lamps dim, never when the key swings
  (`test/dress.test.ts`).
- The ball test reads the drawing buffer at 22:00 and noon and fails a
  rig that out-shouts its ball; every cast is measured like any hour
  ([ball test](../measurements/ball-test.md)).
- `shadowSoft` is a width in the world; the lane's mean grey is read off
  the stills, not reasoned ([night luma](../measurements/night-luma.md)).

## See also

- Decisions: [the key's shadow map](../decisions/2026-09-14-the-key-has-a-real-shadow-map.md) ·
  [a lamp is not a GPU light](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md) ·
  [the murk is two colours](../decisions/2026-09-14-murk-is-two-colours.md) ·
  [the tone map is neutral](../decisions/2026-09-14-tone-map-is-neutral.md) ·
  [a pool is a skirt and a core](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md) ·
  [light has a direction](../decisions/2026-09-16-a-light-on-a-thing-has-a-direction.md) ·
  [the canyon rule](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md) ·
  [a pool sits under its head](../decisions/2026-09-16-pool-hangs-under-drawn-head.md) ·
  [the shade has a hue](../decisions/2026-09-17-the-shade-has-a-hue.md) ·
  [a cast belongs to a special](../decisions/2026-09-18-a-cast-belongs-to-a-special.md) ·
  [night is a colour](../decisions/2026-09-22-night-is-a-colour.md) ·
  [the filter and the fit](../decisions/2026-09-22-shadow-filter-fixed-and-fitted.md) ·
  [the junction casts nothing](../decisions/2026-09-22-the-junction-casts-nothing.md) ·
  [the breach light is painted](../decisions/2026-09-22-the-breach-light-is-painted.md) ·
  [ground light by one rule](../decisions/2026-09-22-ground-light-stepped-by-one-rule.md)
- Measurements: [night luma](../measurements/night-luma.md) · [ball test](../measurements/ball-test.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the painterly pass](../log/2026-09-17-painterly-and-road-pass.md) ·
  [the night pass](../log/2026-09-22-night-pass.md)
