# Bundled assets — rights record

Release gate (plan §4): every non-original binary in this repo needs a row
here with source, license, permitted use, modification rights, attribution
requirement, and checksum, *before* it is copied in.

## Current state

Every visual in the build is procedural: primitive geometry, colours from
`src/config.ts`, one SVG favicon drawn for this repo (`public/favicon.svg`).
There is no audio yet.

The one exception, and the only binaries in the repo, are the collection's
PORTRAITS — and they are procedural too, one step removed: renders of this
repo's own geometry, taken by this repo's own renderer.

| Group | Where it lives | Source | License | Rights |
|---|---|---|---|---|
| The horde's portraits | `src/ui/art/horde/*.webp` | Generated here by `npm run studio` (`src/studio/`, `scripts/studio.mjs`) from `CONFIG.zombies` and the prim rig | Original work, this repo's own | Ours outright. Nothing sampled, traced or imported; the geometry is `render/body.ts`, the colours are the rows' own palettes, the light is `CONFIG.studio` |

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
command that made them is in the repo, and re-running it is the check. What a
row's portrait has to satisfy is enforced twice over: the harness measures
every shot (it fails an empty frame or a cropped one) and `test/studio.test.ts`
fails a row with no picture and a picture with no row.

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
