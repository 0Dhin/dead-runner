---
kind: instrument
title: wavedash:art and wavedash:setup — the store page's art, and the host's rows
status: current
updated: 2026-10-06
verified: 59fe02c277
command: npm run wavedash:art
source:
  - scripts/wavedash-art.mjs
  - scripts/wavedash-setup.ts
---

# wavedash:art and wavedash:setup

**What they make.** Two things the host's store page needs that are not
the build ([the host](../systems/host-wavedash.md)). `wavedash:art` is a
real browser on the real GPU, headless, driven through `window.__zb` like
[shots](shots.md), and shot through a LENS the stage holds for it
(`__zb.lens`, [the stage](../systems/render-stage-and-camera.md)) or the
game's own camera by turns. The COVERS (`wavedash/cover.png` on the
Street with Wildfire alight in the pack, `cover-lodge.png` at the Lodge;
1920 × 1080) look over the survivor's shoulder up the lane, the board's
chrome hidden and the wordmark over a fade — the title and nothing else
said, as the host's guidelines ask. The CLIP (`wavedash/preview.mp4`,
H.264, ten seconds) is four cuts in the shape a trailer is cut to — the
genre first, then the hook, then the content, each shot breathing two to
four seconds, gameplay with the player acting from the first frame and the
title last, since a viewer scrubs past a logo or a shot nobody is playing
in: one take of the loop through the game's own camera with the HUD on, a
serve off the shield, the wall, a flaming Wildfire arc into the pack and
bodies catching; the beat, a Blast bursting in the pack in slow motion
over the survivor's shoulder, so the ball and the pack share the frame;
the peak, the siege in rows at the Lodge, three balls off a Multi and the
rally climbing; the wordmark. Beside it a GAMEPLAY REEL
(`wavedash/gameplay.mp4`, fifteen seconds): the game's own camera and the
HUD throughout, nothing slowed and nothing held, four boards on Hard at
the deep end of the night where the crowd streams, the Street and the Park
twice over, a different person, shield and ball on each, two of them lit
by the renderer's clock so the crowd can be counted and the last under a
blood moon. A drop a cut needs
is dealt by the harness over the paddle until it is caught, a cut waits
for its moment (bodies alight, a ball closing on the pack) before it is
played, and slow motion is the sim stepped by hand under the recorder. The
host keeps the first ten seconds and drops the sound, so every cut must
carry on motion alone; each is recorded from the page's birth, trimmed to
the play and encoded alike by `ffmpeg`, then joined without a re-encode.
`wavedash:setup`
makes the host's stats and feats from `CONFIG.hostStats` and
`CONFIG.hostFeats` through the signed-in CLI, once each, keeps each stat's
host id in `wavedash.stats.json` (a stat cannot be listed back), and moves
a feat whose threshold or stat changed in the table.

**How to run them.** `npm run wavedash:art` (`--cover`, `--clip`,
`--only <cut>` for one cut kept as `wavedash/cut-<name>.mp4`), with no
`src/` edit while it runs; the files are never
committed and go to the Developer Portal by hand. `npm run wavedash:setup`
after a row is added or a threshold moved, then commit
`wavedash.stats.json`.

**What they claim.** The cover is the game as it looks, on the fixed seed
and day every still uses; the clip is real time on this machine, its
boards shaped by the dev switches, which a clip may be. Every stat and
feat in the tables exists on the host with the table's threshold.

**What they cannot feel.** A feat's words once made: the portal's to edit.
Whether the host crops the cover or keeps the clip's first ten seconds as
it says. The frame rate a phone will play the clip's rally at.
