# Bundled assets — rights record

Release gate (plan §4): every non-original binary in this repo needs a row
here with source, license, permitted use, modification rights, attribution
requirement, and checksum, *before* it is copied in.

## Current state — nothing to record

Every visual in the M1 build is procedural: primitive geometry, colours from
`src/config.ts`, one SVG favicon drawn for this repo (`public/favicon.svg`).
There is no audio yet.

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
