---
kind: measurement
title: The sound sheet's numbers
status: current
updated: 2026-10-07
instrument: npm run sounds
source:
  - scripts/sounds.mjs
  - src/studio/sounds.ts
  - src/config/audio.ts
---

# The sound sheet's numbers

```
npm run sounds
```

The bands are [the instrument's](../instruments/sounds.md). Run 2026-10-07:
157 rows rendered, every one inside its band. The static and level tables
below are the numbers the passes wrote down from the sheet on 09-21 and
09-22, and the last table the rows that came after them. What the first
render found, and what set `mix.voiceBoost` by it, is
[the audio log](../log/2026-09-21-audio.md)'s.

**The static number, calibrated** (per-octave spectral flatness, 8192-point
frames, five octaves from 300 Hz to 9.6 kHz, weighted by energy):

| Row | static |
|---|---|
| the old wind's whistle, a pink hiss at 2.5 kHz in a gust | 0.50 |
| the old park rustle, a fluttered pink noise | 0.51 |
| the old wind's breath in its gust | 0.10 |
| a groan (a one-shot; not held to the band) | 0.22 |
| the murmur at a 2048-point frame | 0.34; the 8192 frame resolved it |
| a chord, a hum, a chime, a crackle of pops | under 0.1 |

**Levels**:

| Row | Measure | dB | Pass |
|---|---|---|---|
| `score:box:*` | peak | −26 | 7 |
| `score:theremin:*` | RMS | near −41 | 7 |
| `score:pizz:*` | peak | −28 | 7 |
| `wake:frost`, struck every 0.9 s, against the held tone before | level | −5.7 | 8 |
| `wake:arc`, the same | level | −6.4 | 8 |
| `ui:find` — the shell's loudest reward | peak | −5.6 | 9 |
| `finale:stars:3` | peak | −7 | 9 |
| `finale:count` | peak | −8 | 9 |
| `finale:dawn` | peak | −9 | 9 |
| `finale:stars:2` | peak | −11 | 9 |
| `finale:overrun` | peak | −13.5 | 9 |
| `finale:stars:1` | peak | −14 | 9 |

**The rows that came after** (peak and RMS in dBFS, length to −60 dB):

| Row | peak | RMS | length | static |
|---|---|---|---|---|
| `sound:catchHands` — a catch on bare hands | −12.8 | −27.7 | 0.09 s | 0.01 |
| `sound:holdHands` — a hold on bare hands | −14.9 | −30.5 | 0.11 s | 0.17 |
| `sound:guardHit` — the ball off a warden's shield | −13.0 | −29.2 | 0.13 s | 0.02 |
| `sound:bash` — the Brawler's shoulder | −7.0 | −20.9 | 0.13 s | 0.00 |
| `sound:swap` — a ball switched at the serve | −16.4 | −32.4 | 0.09 s | 0.05 |
| `sound:recover` — the fallen put down, the bag back | −10.2 | −26.2 | 1.82 s | 0.00 |
| `kill:warden` | −4.9 | −20.9 | 0.27 s | 0.02 |

The bash sits with the catches on the heavy shields and the warden's kill
with the brute's, the loudest things a contact makes; the swap is the
quietest row in play, a shell sound heard once a board at most.
