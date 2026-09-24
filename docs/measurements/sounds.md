---
kind: measurement
title: The sound sheet's numbers
status: current
updated: 2026-09-24
instrument: npm run sounds
source:
  - scripts/sounds.mjs
  - src/studio/sounds.ts
  - src/config/audio.ts
---

# The sound sheet's numbers

```
npm run sounds                                  # every row → shots/sounds/*.wav, shots/sounds.png
npm run sounds -- --only sound:blast,kill:brute
npm run sounds -- --dry                          # measure, write nothing
```

`sounds.html` (`src/studio/sounds.ts`) renders every row offline on the
game's own synth — an `OfflineAudioContext` at 48 kHz, a seeded stream —
and reports each row's peak, RMS over its own span, seconds to −60 dB, DC
and `static`; the harness holds each to a band, writes the WAVs to
`shots/sounds/` (gitignored: measurements, not assets) and photographs
the sheet. See [instruments/sounds.md](../instruments/sounds.md).

**Last run recorded: 2026-09-22** (the ninth pass). The sheet was not
re-run for this note; the numbers below are the ones the pass notes wrote
down from the sheet on 2026-09-21 and 2026-09-22, and the next run
replaces them. Rows added since (`recover`, `catchHands`, `holdHands`,
2026-09-24) have no recorded number.

## The bands (`judge` in `scripts/sounds.mjs`)

| Fault | one-shot (sound · ui · kill · ball · ballkill · finale) | held (wake · bed) | score |
|---|---|---|---|
| clips | peak over −0.5 dBFS | the same | the same |
| inaudible | peak under −40 dB | peak under −60 | peak under −40 |
| silent | RMS under −60 | RMS under −75 | RMS under −60 |
| runs on | over 6 s | a wake over 6 s; a bed tile is as long as rendered | as long as rendered |
| nothing there | under 5 ms | — | under 5 ms |
| static | — | `static` over 0.2 | `static` over 0.2 |
| DC | |dc| over 0.02 | the same | the same |

`static` is the per-octave spectral flatness — 8192-point Hann frames, a
hop of 4096, five octaves from 300 Hz to 9.6 kHz, each weighted by its
share of the row's energy from 40 Hz up; 0 a tone, 1 white noise.

## The static number, calibrated (2026-09-21, the sixth pass)

| Row | static |
|---|---|
| the old wind's whistle — a pink hiss at 2.5 kHz, in a gust | 0.50 (the pass notes say 0.54) |
| the old park rustle — a fluttered pink noise | 0.51 |
| the old wind's breath in its gust | 0.10 |
| a groan (a one-shot; not held to the band) | 0.22 |
| the murmur at a 2048-point frame — a 73 Hz saw's comb denser than the lobe | 0.34 in `scripts/sounds.mjs`, 0.40 in the pass notes; the 8192 frame resolved it |
| a chord, a hum, a chime, a crackle of pops | under 0.1 |

One flatness over the whole band read a brown noise's tilt as 0.00 while
the ear called it static — hence the octaves.

## Levels, as recorded

| Group · row | Measure | dB | Pass |
|---|---|---|---|
| `sound:blast`, first render | peak | +3.2, clipped (fixed the same day) | 1 · 2026-09-21 |
| four `ballkill:*` stacks, first render | peak | over 0, clipped (fixed) | 1 |
| the throats, first render | level | −28 → `mix.voiceBoost` | 1 |
| the pad (retired in pass 7) | RMS | −35.9 | 6 · 2026-09-21 |
| the drone the pad replaced (retired) | RMS | −29.9 | 6 |
| `score:box:*` | peak | −26 | 7 · 2026-09-22 |
| the field piano (retired) | peak | −27 | 7 |
| `score:theremin:*` | RMS | near −41 (the first cut −29.6 at gain 0.32; shipped at 0.1) | 7 |
| `score:pizz:*` | peak | −28 | 7 |
| `wake:frost`, struck every 0.9 s, against the held tone before | level | −5.7 | 8 · 2026-09-22 |
| `wake:arc`, the same | level | −6.4 | 8 |
| `ui:find` — the shell's loudest reward | peak | −5.6 | 9 · 2026-09-22 |
| `finale:stars:3` | peak | −7 (−1 at unity; `FINALE.gain` 0.5) | 9 |
| `finale:count` | peak | −8 (−2 at unity) | 9 |
| `finale:dawn` | peak | −9 | 9 |
| `finale:stars:2` | peak | −11 | 9 |
| `finale:overrun` | peak | −13.5 | 9 |
| `finale:stars:1` | peak | −14 | 9 |

## What the sheet renders

Every `SOUNDS` row (a banked row once per variant) and `sound:arc:chain`;
the finales (the count, one to three stars with the verdict, the overrun,
the dawn) at `FINALE.gain`; every `UI` row; `kill:<type>` with the
Standard's note; `ball:<row>` on the shield; `ballkill:<row>` on a walker;
`wake:<row>`, 2.7 s, struck every 0.9 s; `bed:<place>:<kind>` at
`mix.air × gain` (the score 22 s, the murmur and the birds 6 s, the rest
3 s); `score:box:<mode>:<n>`, `score:theremin:<n>` and `score:pizz:<mode>`
at the score layer's in-game level — all in the Street's night key,
centred. What none of it says is whether a row sounds right: that is the
play button on every tile, and `s`/`S` in the live mix.
