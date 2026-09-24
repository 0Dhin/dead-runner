---
kind: instrument
title: sounds — every row rendered offline, measured, and photographed
status: current
updated: 2026-09-24
command: npm run sounds
source:
  - scripts/sounds.mjs
  - sounds.html
  - src/audio/synth.ts
---

# sounds — the studio for sound

**What it measures.** `sounds.html` renders every row of `CONFIG.audio`
on the game's own synth ([audio](../systems/audio.md)) through an
OfflineAudioContext with a seeded stream, so a render is the same twice,
and reports what it measured: peak, RMS over its own span, length to
−60 dB, DC, and `static` — per-octave spectral flatness over
300 Hz – 9.6 kHz weighted by each octave's share of the row's energy, 0 a
tone and 1 white noise, framed at 8192 points (at 2048 a low throat's
comb read as noise). It writes the WAVs to `shots/sounds/` and a sheet —
waveform over spectrogram, a tile a row — to `shots/sounds.png`. A bed
layer is rendered at `mix.air` × its gain, the level the game plays it
at. The WAVs are measurements, not assets, and are not committed.

**How to run it.** `npm run sounds`; `-- --only sound:blast,kill:brute`
narrows it; `-- --dry` measures and writes nothing; `-- --out`,
`--sheet`, `--url`, `--headless` as named.

**What it claims** (`judge`): a row FAILS if it

- clips (peak over −0.5 dBFS);
- is inaudible (peak under −40 dB; under −60 for a wake or a bed);
- is silent (RMS under −60 dB; under −75 for a wake or a bed);
- runs on (over six seconds, unless it is a bed tile or a line of the
  score, which are as long as they are rendered);
- is not there (under 5 ms, for anything not quiet by design);
- carries DC (over 2 %);
- is STATIC: a held row — a wake, a bed layer — or a line of the score
  must read under `STATIC_MAX` (0.2). A one-shot is not held to it.

PASS is every row inside those bands ([sounds](../measurements/sounds.md)).

**What it cannot feel.** Whether a sound is RIGHT. A spectrogram says
whether the layers are there and a number says whether it clips, and
neither says whether it is good. THE ONLY TEST OF A SOUND IS HEARING IT:
`npm run dev` then `/sounds.html` has a play button on every tile, and
`s`/`S` in the game audition the rows in the live mix. Nor the mix in
play: coalescing, ducking, the voice budget and distance are the
engine's, and the sheet renders a row alone.
