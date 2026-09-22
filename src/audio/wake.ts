// A WAKE: what a ball sounds like in flight (`BallVoice.wake`). One per live
// ball, built when it is first in the air and steered every frame: the
// level follows speed against the cap, the pan and the depth follow the
// ball, tuned tones sit on the key and slide when it changes, and CRACKLE is
// scheduled — short bursts at an uneven rate, more of them the faster it
// flies — because a crackle is pops and a held noise is static. Used by the
// engine (`audio.ts`) and rendered by the sheet (`studio/sounds.ts`) through
// the same code, so what is measured is what plays.

import { CONFIG, type Key, type WakeDef } from '../config.ts';
import { clamp } from '../math.ts';
import { quantize } from './key.ts';
import { glide, modulate, playLayers, semitones, sustain, type SynthEnv } from './synth.ts';

export interface Wake {
  /** steer it: speed as a fraction of the cap, place, the key, the time */
  update(speed: number, pan: number, depth: number, key: Key | null, t: number): void;
  /** let it go: a short fade, then the sources stop */
  stop(at: number): void;
  /** silence it and leave it built — the ball is caught, not gone */
  rest(t: number): void;
}

const SP = CONFIG.audio.mix.spatial;
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

export function createWake(env: SynthEnv, def: WakeDef, out: AudioNode, send: AudioNode | null, t: number, key: Key | null): Wake {
  const ctx = env.ctx;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const pan = ctx.createStereoPanner();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = SP.nearCut;
  gain.connect(pan).connect(lp).connect(out);
  if (send) {
    const sg = ctx.createGain();
    sg.gain.value = 0.15;
    gain.connect(sg).connect(send);
  }
  const tones: { osc: OscillatorNode; base: number; tuned: boolean }[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  let keyRoot = key?.root ?? 0;
  let keyScale = key?.scale ?? null;
  const tunedHz = (base: number): number => (key ? base * semitones(quantize(base, key)) : base);
  for (const l of def.layers) {
    const lg = ctx.createGain();
    lg.gain.value = l.gain;
    lg.connect(gain);
    if (l.kind === 'noise') {
      const s = sustain(env, 'noise', t, lg, { color: l.color, filter: l.filter, freq: l.freq, q: l.q });
      sources.push(s.src);
    } else {
      const f = l.tuned ? tunedHz(l.freq) : l.freq;
      const s = sustain(env, 'tone', t, lg, { wave: l.wave, freq: f });
      tones.push({ osc: s.osc!, base: l.freq, tuned: !!l.tuned });
      sources.push(s.src);
      if (l.detune) {
        const d = sustain(env, 'tone', t, lg, { wave: l.wave, freq: f + l.detune });
        // the pair moves with its partner: the same base, the same tuning, a hair above
        tones.push({ osc: d.osc!, base: l.freq + l.detune, tuned: !!l.tuned });
        sources.push(d.src);
      }
    }
  }
  let mod: GainNode | null = null;
  if (def.flicker) {
    // slow noise on the gain: a roar's unevenness (baked, never a filter)
    mod = ctx.createGain();
    mod.gain.value = 0;
    sources.push(modulate(env, t, Infinity, 9, 1, mod.gain as unknown as AudioParam));
    // `modulate` scales by depth into the param; here the depth is the
    // level, set each frame, so the wobble feeds a gain that feeds the gain
    mod.connect(gain.gain);
  } else if (def.lfo) {
    mod = ctx.createGain();
    mod.gain.value = 0;
    const o = ctx.createOscillator();
    o.frequency.value = def.lfo;
    o.connect(mod).connect(gain.gain);
    o.start(t);
    sources.push(o);
  }
  let nextPop = t;
  let level = 0;

  return {
    update(speed, panAt, depth, k, tt) {
      const sp = clamp(speed, 0.2, 1.5);
      level = def.gain * Math.pow(sp, def.bySpeed);
      glide(gain.gain, level, tt, 0.06);
      glide(pan.pan, panAt, tt, 0.06);
      glide(lp.frequency, lerp(SP.nearCut, SP.farCut, depth), tt, 0.08);
      // the key changed under it (a new place, the dawn): tuned tones slide
      if (k && (k.root !== keyRoot || k.scale !== keyScale)) {
        key = k;
        keyRoot = k.root;
        keyScale = k.scale;
        for (const tn of tones) if (tn.tuned) glide(tn.osc.frequency, tunedHz(tn.base) * (def.pitchBySpeed ? semitones(def.pitchBySpeed * (sp - 0.5)) : 1), tt, 0.4);
      }
      if (def.pitchBySpeed) {
        for (const tn of tones) glide(tn.osc.frequency, (tn.tuned ? tunedHz(tn.base) : tn.base) * semitones(def.pitchBySpeed * (sp - 0.5)), tt, 0.06);
      }
      if (mod) glide(mod.gain, level * (def.flicker ?? 0.4), tt, 0.1);
      // CRACKLE: bursts scheduled up to now, more of them the faster it flies
      const pops = def.pops;
      if (pops) {
        if (nextPop < tt - 0.5) nextPop = tt;
        while (nextPop <= tt) {
          const f = pops.lo + env.rng() * (pops.hi - pops.lo);
          playLayers(env, [{ kind: 'noise', color: 'white', filter: 'bandpass', freq: f, q: pops.q, gain: pops.gain * (0.5 + env.rng() * 0.5), decay: pops.decay }], nextPop, gain, { pitch: 0, decay: 1, gain: 1 });
          nextPop += (1 / (pops.rate * Math.max(0.3, sp))) * (0.3 + env.rng() * 1.4);
        }
      }
    },
    rest(tt) { glide(gain.gain, 0, tt, 0.08); },
    stop(at) {
      glide(gain.gain, 0, at, 0.05);
      for (const s of sources) { try { s.stop(at + 0.4); } catch { /* stopped */ } }
    },
  };
}
