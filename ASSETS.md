# Bundled assets — rights record

Release gate (plan §4): every non-original binary in this repo needs a row
here with source, license, permitted use, modification rights, attribution
requirement, and checksum, *before* it is copied in.

## Current state

Every visual in the build is procedural: primitive geometry, colours from
`src/config.ts`. So is every SOUND (2026-09-21): nothing recorded, nothing
shipped — `src/audio/` synthesizes each row of `CONFIG.audio` on the game's
own Web Audio graph the moment it is needed, the noise and the rooms' impulse
responses baked at boot from a seed (`audio/bake.ts`), the way the particle
atlas is drawn. `npm run sounds` renders every row to `shots/sounds/` for
listening; those files are measurements, not assets, and are not committed.

The one exception, and the only binaries in the repo, are the collection's
PORTRAITS — and they are procedural too, one step removed: renders of this
repo's own geometry, taken by this repo's own renderer.

| Group | Where it lives | Source | License | Rights |
|---|---|---|---|---|
| The horde's portraits | `src/ui/art/horde/*.webp` | Generated here by `npm run studio` (`src/studio/`, `scripts/studio.mjs`) from `CONFIG.zombies` and the prim rig | Original work, this repo's own | Ours outright. Nothing sampled, traced or imported; the geometry is `render/body.ts`, the colours are the rows' own palettes, the light is `CONFIG.studio` |
| The survivors' portraits | `src/ui/art/survivors/*.webp` | The same command, from `CONFIG.survivors` and the bearer rig (`render/paddle.ts`, `render/bearer.ts`) — braced, shield off, seen from behind | Original work, this repo's own | Ours outright, on the same terms: the geometry is the prim bone table with each row's own gear and morph, the colours are the rows' palettes |
| The balls' portraits | `src/ui/art/balls/*.webp` | The same command, from `CONFIG.balls` and the ball rig (`render/ball.ts`) — at rest, on its own light | Original work, this repo's own | Ours outright, on the same terms: the geometry is an icosahedron at the row's own facet count, the colours and the glow are the row's |
| The drops' portraits | `src/ui/art/drops/*.webp` | The same command, from `CONFIG.drops.kinds` and the drop rig (`render/view.ts`), in the balls' own frame and the balls' own material | Original work, this repo's own | Ours outright, on the same terms: the forms are primitives at the row's size, the colours are the drop tokens |
| The icons and the social card | `public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-{192,512}.png`, `icon-maskable-{192,512}.png`, `og.png` | Generated here by `npm run icons` (`scripts/icons.mjs`) — the start menu's eye field (`ui/screens/murk.ts`) drawn as SVG and rasterised | Original work, this repo's own | Ours outright. The geometry is two circles and a gradient, the colours are `--eye`, `--murk` and `--tint` from `ui/tokens.css`, and the proportions (a 1.15-eye gap, the pale pupil) are the field's own |

## The music — the first thing here that is not the repo's own

`src/audio/music/track-N.mp3` (2026-09-21): the build finds every file in
that folder (`src/audio/music.ts`, one glob), sorts by N, and the game plays
them in order on a loop with a crossfade. **Each file needs a row below
before it ships** — this is the release gate the page opens with, and the
portraits pass it by being regenerable; a track is copied in and cannot.

| File | Source | License | Permitted use | Modification | Attribution | Checksum (sha256) |
|---|---|---|---|---|---|---|
| _(none yet — add a row per track: where it came from, the license it is under, whether the game may ship it, whether it may be trimmed or faded, what credit it requires, and `sha256sum` of the file)_ | | | | | | |

**The format, and what is inside a file.** WebP, lossy at `studio.quality`,
written by the canvas itself so no encoder is a dependency here. The three
bodies are 26 kB where the same frames as PNG were 188 kB; what makes lossy
safe for a silhouette is that WebP keeps ALPHA LOSSLESS at every quality —
measured, alpha RMSE exactly 0, against a colour error of 0.0045 RMSE on an
image the app downscales between 2.6× and 12×. Each file carries an sRGB ICC
profile (456 bytes) and NOTHING else: no EXIF, no timestamp, no camera or
software tag, nothing that could identify a machine. The colour space is the
one piece of metadata a picture of this kind owes — it is what makes it land
the same on a P3 phone as on an sRGB monitor.

No checksum column: these are not copied in, they are REGENERATED — the
command that made them is in the repo, and re-running it is the check. The
icons are the same bargain under a different command (`npm run icons`), and
`scripts/icons.mjs` writes `public/favicon.svg` itself rather than reading it,
so the vector and the rasters beside it cannot drift apart. What a
row's portrait has to satisfy is enforced twice over: the harness measures
every shot (it fails an empty frame or a cropped one) and `test/studio.test.ts`
fails a row with no picture and a picture with no row, once per table.

**The rule this does not bend:** a binary that is not generated from something
already in this repo still needs a row below and a provenance record before it
is copied in.

## Deferred — do not copy

| Group | Where it lives | Why not |
|---|---|---|
| Zombie VRMs (`zombie`, `tinyzombie`, `tankzombie`, `superzombie`) | `../dead/content/creatures/*/*.vrm` | No redistribution provenance recorded there; embedded VRM meta says redistribution/commercial use disallowed |
| Zombie / UI / ambience MP3s | `../dead/content/**/*.mp3` | `../dead/ASSETS.md` states their provenance is not recorded |
| Baked motion clips | `../dead/content/clips/table.ts`, from `../dead/content/animlib.glb` | The animation library's provenance is not recorded there, and the tables are derived from it. **Nothing was copied.** The clips were MEASURED in a scratch directory (joint angles under forward kinematics) and the shamble here was rebuilt procedurally from those numbers — see `docs/lessons.md`. Recording where `animlib.glb` came from would make baking the clips themselves a bounded follow-up |

## Ported source (not an asset)

The prim bone table and the gait generator's character came from
`../dead/packages/body` and `../dead/packages/client/src/render/rig` on
2026-09-13. Both repos belong to the same owner, who asked for the port in
this session; see `docs/lessons.md` for exactly what crossed over.

Revisit only with a written grant naming the exact files, or with original /
appropriately licensed replacements.
