---
kind: instrument
title: wavedash:art and wavedash:setup — the store page's art, and the host's rows
status: current
updated: 2026-10-06
verified: bef4aa43a9
command: npm run wavedash:art
source:
  - scripts/wavedash-art.mjs
  - scripts/wavedash-setup.ts
---

# wavedash:art and wavedash:setup

**What they make.** Two things the host's store page needs that are not
the build ([the host](../systems/host-wavedash.md)). `wavedash:art` is a
real browser on the real GPU, headless, driven through `window.__zb` like
[shots](shots.md): a 16:9 COVER (`wavedash/cover.png`, 1920 × 1080) of the
Street's rally sixteen seconds in with the board's chrome hidden and the
wordmark over a fade — the title and nothing else said, as the host's
guidelines ask — and a CLIP (`wavedash/preview.mp4`, H.264, ten seconds)
in cuts: the title's eyes for a breath, then the reference player in real
time on the Street as the horde has walked in, on the Park on Hard with a
loud ball, and at the Lodge with a wave at the line, the HUD running so
the score moves. The host keeps the first ten seconds and drops the
sound, so every cut must carry on motion alone; each is recorded from the
page's birth, trimmed to the play and encoded alike by `ffmpeg`, then the
cuts are joined without a re-encode. `wavedash:setup`
makes the host's stats and feats from `CONFIG.hostStats` and
`CONFIG.hostFeats` through the signed-in CLI, once each, keeps each stat's
host id in `wavedash.stats.json` (a stat cannot be listed back), and moves
a feat whose threshold or stat changed in the table.

**How to run them.** `npm run wavedash:art` (`--cover`, `--clip`), with
no `src/` edit while it runs; the files are never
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
