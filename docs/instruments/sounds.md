---
kind: instrument
title: sounds — every row rendered offline, measured, and photographed
status: current
updated: 2026-09-25
verified: bfb516b372
command: npm run sounds
source:
  - scripts/sounds.mjs
  - src/studio/sounds.ts
---

# sounds — the studio for sound

**What it measures.** `sounds.html` renders every row of `CONFIG.audio` on
the game's own synth ([audio](../systems/audio.md)) through an
OfflineAudioContext with a seeded stream, so a render is the same twice,
and measures peak, RMS over its own span, length to −60 dB, DC, and
`static` — per-octave spectral flatness over 300 Hz – 9.6 kHz weighted by
energy, 0 a tone and 1 white noise, framed at 8192 points (at 2048 a low
throat's comb reads as noise). WAVs to `shots/sounds/` (measurements, not
committed) and a sheet, waveform over spectrogram, to `shots/sounds.png`. A
bed layer renders at the level the game plays it.

**How to run it.** `npm run sounds`; `--only sound:blast,kill:brute`;
`--dry`; `--out`, `--sheet`, `--url`, `--headless`.

**What it claims** (`judge`): a row FAILS if it clips (over −0.5 dBFS), is
inaudible or silent, runs on past six seconds (a bed tile or a line of the
score excepted), is not there, carries DC, or — a held row or a line of the
score — reads `static` over 0.2 ([sounds](../measurements/sounds.md)).

**What it cannot feel.** Whether a sound is RIGHT. THE ONLY TEST OF A SOUND
IS HEARING IT: `/sounds.html` on `npm run dev` has a play button on every
tile, and `n`/`N` in the game audition the rows in the live mix. Nor the mix
in play — coalescing, ducking, the voice budget and distance are the
engine's.
