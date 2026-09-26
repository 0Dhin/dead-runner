---
kind: measurement
title: The sound sheet's numbers
status: current
updated: 2026-09-25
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

The bands are [the instrument's](../instruments/sounds.md). Last run
recorded 2026-09-22; these are the numbers the passes wrote down from the
sheet on 09-21 and 09-22. `recover`, `catchHands` and `holdHands` (09-24)
and `bash` and `swap` (09-25) have none yet. What the first render found,
and what set `mix.voiceBoost` by it, is [the audio log](../log/2026-09-21-audio.md)'s.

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
