---
kind: system
title: Light — the hour, the shadows, the lamps, the murk
status: current
updated: 2026-09-26
verified: 65e0dca764
source:
  - src/render/sky.ts
  - src/render/shadowmap.ts
  - src/render/shadow.ts
  - src/render/set/light.ts
  - src/render/groundlight.ts
  - src/render/fog.ts
  - src/render/cel.ts
  - src/render/bodylight.ts
---

# Light — the hour, the shadows, the lamps, the murk

The hour is a table and the place is a set: `CONFIG.sky.frames` says
everything about the LIGHT — key, fill, murk, haze, cel floor, body tint,
how far on the lamps are, how dark and how soft a shadow is — and a scene
says only what stands where and what colour its lamps are. Two GPU lights
exist, the key and a hemisphere fill; the key alone has a shadow map. A
LAMP is not a light but a FIELD with three users; every light that moves is
summed into the road; the murk is stated up the lane in two colours; the
set is painted, not rendered, and the tone map is neutral so it stays that
way. `scenery.applySky` re-applies the table every frame; nothing is
rebuilt when the hour moves.

## The hour (`config/sky.ts`, `render/sky.ts`)

A `SkyDef` is the key (colour, intensity, elevation, azimuth), the fill,
`fog` (the air at road level), `haze` (what the far end and everything high
resolves to, and what the background is painted), `shade` (the cel floor),
`lamps`, `mist`, `shadow` (the colour a shadow multiplies the ground by),
`bodies`, `shadowStrength` and `shadowSoft` (a penumbra width in WORLD
units). `skyAt` eases between frames and wraps across midnight; a place may
hand its own frames (the Lodge's one frame at rate 0).

- **Night is a colour, not darkness**: the dark hours share `NIGHT_LOOK`,
  the MOON is the street's main light, cool and on the lane's axis, so the
  lane is a moonlit blue with the sodium pools warm against it and every
  body throws a long shadow down the lane
  ([decision](../decisions/2026-09-22-night-is-a-colour.md)).
- **The day is warm light and blue shadow**: a golden key over a sky-blue
  fill, the sun carrying the frame because the Street's asphalt pulls warm
  light back to grey.
- **A low key never comes across the canyon**: the lower the key, the nearer
  its azimuth runs to the lane's axis, or the facades fill the road
  ([decision](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md)).
- `SkyState.night` is the hour's lamps BEFORE a board scales them, so a
  light that is not a lamp shows by it and a blackout's ball is its light.
- **The studio's light is an hour of no place** (`studioSky`, off
  `CONFIG.studio.sky`): no lamps, no night, no murk. The portraits are shot
  in it and the live hero is drawn in it, borrowed for its pass — the key
  and fill through `Stage.lend`, the cel uniforms as one `CelLight`
  (`readCelLight` / `writeCelLight`, `celLightOf` a sky) given back after
  ([the live hero](render-stage-and-camera.md)).

## The key's shadow (`render/shadowmap.ts`, `render.keyShadow`)

One ortho box, affordable because the camera slides over a 9 × 24 set
([decision](../decisions/2026-09-14-the-key-has-a-real-shadow-map.md)).

- **Fitted every frame** to what the game camera sees, bounded up the lane
  where the murk has closed, its side quantised and its centre snapped to
  whole texels so the follow never makes an edge crawl.
- **The PCF lookup is patched**: a fixed pattern that SCOUTS a few taps and
  pays the rest only on a penumbra — no per-pixel noise, nothing to crawl.
  `shadowSoft` becomes the radius through the fit's texel, so every screen
  draws the same edge ([decision](../decisions/2026-09-14-the-key-has-a-real-shadow-map.md)).
- **The junction casts nothing**: a set box past the corridor's end is left
  out of the depth pass per instance (`depthCutAt`), or a key on the lane's
  axis lays the whole street in its shadow
  ([decision](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md)).
  The same pass bevels, tapers and welds the set's boxes as they are drawn,
  so a tapered trunk throws a tapered shadow.
- The horde casts from plain boxes ([bodies](render-bodies.md)); the ball
  from an unlifted proxy ([ball](render-ball-and-vfx.md)).

## Lamps as a field (`render/set/light.ts`, `set.lamp`)

`Casters` is the scene's lamps, each over its POOL's centre at its head's
height, with three users ([decision](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md)):

- the LIGHTMAP, baked per board (each lamp walking its own reach), the
  skirt and core by group, multiplied into the ground's irradiance — a pool
  sits IN the road, its grain FLATTENED where the light is full;
- a FLOAT and a DIRECTION per instance (`lampLight`, `lampDir`) on props at
  dress and on bodies every frame, shaded by the face
  ([decision](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md));
- every sprite shadow.

A POOL IS A SKIRT AND A CORE, the core a hotter sodium and never white —
white on asphalt is bleach — and the pool round and small, so the dark
between lamps stays dark ([decision](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)).
The flickering group stutters, or on a fire-lamped place breathes. The
balls' light is the same field's second half (`glowAt`,
`SceneLight.glows`), and a ball lights the set it passes at `set.glow`.

**Sprite shadows** (`render/shadow.ts`) are the LAMPS' alone: summed by
proximity, their length per unit of caster height, their alpha by the
hour's `lamps` — nothing at 0, or a daylight body wears two shadows. Never
black: the ground multiplied by the hour's `shadow` colour.

## Every light on the ground is the road's (`render/groundlight.ts`)

The ground material sums a per-frame list of MOVING lights — the balls'
pools first, never dropped; a fire's, the pickups', the Beacon's — and the
breach line's band into its irradiance, so every pool shows the surface it
lands on, a stain falls over it, and two pools that meet MERGE, stepped
once. `groundBand` is the only band function in the game: flat tones with
the falloff left SMOOTH under the first step, each threshold moved by the
grain and a slow wander so no pool is a compass line, a smooth hot core
under a moving source. The lamps' skirts take the same steps; their cores
and a painted glow stay smooth (stepped, a pool drew a target)
([decision](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)).

**The breach light** (`render.breachLight`) is no point light: a band IN
the road along the line and the same red on the BODIES near it — never on
the bearer ([decision](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md)).

## The murk (`render/fog.ts`, `render.fog`)

Two colours — the murk at road level and one shared `uHaze` — stated in
arena units UP THE LANE by a ShaderChunk patch that reaches every material,
because depth fog under this camera fogs legs and leaves heads clear. It
closes as `1 − exp(−close·u²)` past the ceiling, THINS with height, and its
edge BILLOWS; the deep haze closes with no height term to `hazeMax`,
leaving the junction a silhouette. A special overrides where it begins
(`setMurk`, module-level so `fogNear`, `fogFar` and `hazeAt` agree);
additive things take the haze by hand, custom shaders through `hazeLaw`.
The two hooks that shadow `onBeforeCompile` (`cel.ts`, the road) call
`bindHaze` themselves ([decision](../decisions/2026-09-14-murk-is-two-colours.md)).

## Tone map and cel (`render/cel.ts`)

Neutral, never filmic — a filmic curve desaturates toward grey
([decision](../decisions/2026-09-14-tone-map-is-neutral.md)). The toon
ramp's DARK END pulls to the hour's shadow hue — warm light, cool shadow
([decision](../decisions/2026-09-14-tone-map-is-neutral.md)); the lamp and
glow terms keep the scalar band (a lamp through a blue ramp would blue the
lamp); a rim of sky lights faces edge-on to the camera; everything cel-lit
GROUNDS over its last half-unit. THE CHARACTER LIGHT (`CEL_CHARACTER`) is
the horde's and the bearer's: a rim, a warmed terminator, a leg ramp
painted after the tone curve, and the kind's hue through the moon in linear
light on the reflected light alone (a shield's rounded parts are objects,
and take none of it); its cloth and skin shade round, its
knees and elbows welded ([bodies](render-bodies.md)). The program is built
from three switches besides: the SHAPED box (`CEL_SHAPE`), WELDED ends
(`CEL_WELD`) and the crowns' FOLIAGE (`CEL_FOLIAGE`). A character takes the
first two, a set prop the first and the last, a tree's limb the first two;
none takes all three, which with the lamps are 17 vertex attributes to
WebGL2's 16 ([set](render-set.md)).

## Special skies (`sky.variants`, `castSky`)

A CAST is per-channel multipliers applied by how far on the lamps are, so
it belongs to the dark hours: `clear`, `frost`, and `blood` in WINE, since
red is the breach line's. It belongs to a special the player walked into
([decision](../decisions/2026-09-18-a-special-round-is-a-row.md)). In
`applySky` a blackout's lamp scale lands before the cast, dimming the key
and the fill by its root as far as it is night.

## The rules it keeps

- `test/sky.test.ts` walks the clock: the key over 3°, no field jumping,
  the haze at or above the murk, every special legal.
- Nothing in play is ever fogged; the murk sits at or under the road's own
  value where it begins, or its edge draws a line.
- No material names a uniform `uHaze`; no GPU point light exists; nothing
  toggles a light's visibility ([performance](performance.md)).
- A sprite shadow draws nothing at `lamps` 0 (`test/dress.test.ts`).
- The ball test and the lane's grey are read off the pictures, never
  reasoned ([ball test](../measurements/ball-test.md),
  [night luma](../measurements/night-luma.md)).

## See also

- Decisions: [a pool sits under its head](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the painterly pass](../log/2026-09-17-painterly-and-road-pass.md) ·
  [the night pass](../log/2026-09-22-night-pass.md)
