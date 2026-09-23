// THE AIR: a place's continuous layers, built once when the board is
// dressed and steered every frame (`CONFIG.audio.ambience`, `BED`). Each is
// one synth with a gain the world sets — how far on the lamps are, how much
// horde is still to come, the gust — smoothed, never stepped.
//
// THE AIR IS MOSTLY SILENCE (the seventh pass, 2026-09-22). What is held is
// the BREATH under the chest; what comes and goes is the GUST's note (an
// Aeolian tone, the way wind over a wire sings), the far crowd's MOANS, the
// FEET at the line, the dawn's BIRDS, and the SCORE (`audio/score.ts`): a
// music box now and then, a theremin answering, a pizzicato when the crowd
// is thick. A pad, the lamps' hum, crickets, a shimmer of leaves and a field
// piano were held under every second of a board until then, and were the
// "background music" the listen called unpleasant.
//
// THE WIND IS ONE SIGNAL. The gust here is the scenery's own (`scenery.ts`,
// two incommensurate sines floored), so the wind you hear is the wind the
// litter, the steam and the flaps move to: Breath of the Wild's grass and
// its wind sound are one system, and this is that. THE HORDE IS HEARD
// BEFORE IT IS SEEN: the murmur beyond the ceiling rides what is queued and
// not yet on the board, and it is the SAME moan a body makes at the line,
// heard far — one voice for the horde, never a second one for the crowd.

import { CONFIG, type AmbienceDef, type BedLayer, type Key } from '../config.ts';
import { clamp } from '../math.ts';
import { step } from './key.ts';
import { createScore, registerRoot, type ScoreTally } from './score.ts';
import { glide, modulate, playLayers, semitones, startAt, sustain, type SynthEnv } from './synth.ts';

export interface BedWorld {
  /** how far on the lamps are, 0..1 — the dark hours */
  lamps: number;
  /** the horde not yet on the board, 0..1 */
  queued: number;
  /** how close the nearest body is to the line, 0..1 */
  threat: number;
  gust: number;
  /** bodies alive on the board — the score's pizzicato comes in on a crowd */
  crowd: number;
  /** what the board is in: every tuned layer sits on it */
  key: Key | null;
  /** the board is being played AND no track of the player's is: the
   *  score's gate, because the game's own music may not play in one key
   *  over a track in another */
  playing: boolean;
}

export interface Bed {
  update(w: BedWorld, t: number, master: number): void;
  stop(at: number): void;
  /** what the score has played on this bed */
  readonly score: ScoreTally;
}

interface Layer {
  def: BedLayer;
  tick(w: BedWorld, t: number, level: number): void;
  stop(at: number): void;
}

const B = CONFIG.audio.bed;
const TAU = Math.PI * 2;
/** the key a layer is built in before the board says: the Street's night */
const DEFAULT_KEY: Key = { root: 293.66, scale: CONFIG.audio.music.night };
const range = (rng: () => number, [lo, hi]: readonly [number, number]): number => lo + rng() * (hi - lo);
const between = (rng: () => number, [lo, hi]: readonly [number, number]): number => lo + Math.floor(rng() * (hi - lo + 1));

export function createBed(env: SynthEnv, def: AmbienceDef, out: AudioNode, send: AudioNode): Bed {
  const ctx = env.ctx;
  const t0 = ctx.currentTime;
  const tally: ScoreTally = { cues: 0, bars: 0 };
  const layers: Layer[] = def.layers.map((l) => build(l, t0));

  /** a gain into the bus and, quieter, into the room */
  function head(sendLevel: number): GainNode {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(out);
    if (sendLevel > 0) {
      const s = ctx.createGain();
      s.gain.value = sendLevel;
      g.connect(s).connect(send);
    }
    return g;
  }

  /** a panner into `to` */
  function panner(pan: number, to: AudioNode): StereoPannerNode {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(to);
    return p;
  }

  /** a sine LFO at `hz`, `depth` deep, into every param given */
  function lfo(t: number, hz: number, depth: number, ...params: AudioParam[]): OscillatorNode {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.value = depth;
    o.connect(g);
    for (const p of params) g.connect(p);
    startAt(o, t);
    return o;
  }

  /** a key that changed under a layer: the layer's own copy is refreshed
   *  and the caller told to slide its tones */
  function keyChanged(w: BedWorld, k: { key: Key }): boolean {
    if (!w.key) return false;
    if (Math.abs(w.key.root - k.key.root) < 0.01 && w.key.scale === k.key.scale) return false;
    k.key = w.key;
    return true;
  }

  function build(l: BedLayer, t: number): Layer {
    switch (l.kind) {
      case 'wind': {
        // THE BREATH: two brown noises under the chest, one each side,
        // breathing out of step — a mono wind is a fan; the space between
        // the two is what reads as air. A gust opens it a little, never
        // into a hiss: the gust's voice is the whistle's.
        const g = head(0.2);
        const sides = [-1, 1].map((side, i) => {
          const pan = panner(side * B.wind.spread, g);
          const src = sustain(env, 'noise', t, pan, { color: 'brown', filter: 'lowpass', freq: B.wind.freq, q: B.wind.q });
          return { src, phase: i * 2.1 };
        });
        return {
          def: l,
          tick(w, tt, level) {
            for (const sd of sides) {
              const f = B.wind.freq * (1 + B.wind.depth * Math.sin(TAU * B.wind.lfo * tt + sd.phase)) * (1 + w.gust * (B.wind.gustFreq - 1));
              glide(sd.src.filter!.frequency, f, tt, 0.4);
            }
            glide(g.gain, level * (0.85 + 0.15 * Math.sin(TAU * 0.11 * tt + 1)), tt, 0.5);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const sd of sides) sd.src.src.stop(at + 1.5); },
        };
      }
      case 'whistle': {
        // THE WIND SINGS: an Aeolian tone on a note of the key, an octave
        // under it on the other side, swelling in late in the gust and
        // rising a little as it peaks. The next note is picked while it is
        // silent, a step or two along the scale, so the gusts wander.
        const W = B.whistle;
        const g = head(0.35);
        const st = { key: DEFAULT_KEY, degree: between(env.rng, W.degrees), up: false };
        // the under-voice is quieter: its own gain sits between it and its side
        const ug = ctx.createGain();
        ug.gain.value = W.under;
        ug.connect(panner(-W.spread, g));
        const voices = [
          { osc: sustain(env, 'tone', t, panner(W.spread, g), { wave: 'sine', freq: 440 }).osc!, off: 0 },
          { osc: sustain(env, 'tone', t, ug, { wave: 'sine', freq: 220 }).osc!, off: -st.key.scale.length },
        ];
        const vib = lfo(t, W.vibrato, W.cents, voices[0].osc.detune, voices[1].osc.detune);
        const rg = ctx.createGain();
        rg.gain.value = 0;
        const rough = modulate(env, t, Infinity, 6, 1, rg.gain as unknown as AudioParam);
        rg.connect(g.gain);
        const aim = (tt: number, gust: number, tau: number): void => {
          for (const v of voices) glide(v.osc.frequency, st.key.root * semitones(step(st.key, st.degree + v.off) + W.bend * gust), tt, tau);
        };
        aim(t, 0, 0.001);
        return {
          def: l,
          tick(w, tt, level) {
            const up = w.gust > 0.04;
            if (st.up && !up) {
              // the gust is over: the next one plays the next note
              let d = Math.round((env.rng() * 2 - 1) * W.walk);
              if (d === 0) d = env.rng() < 0.5 ? -1 : 1;
              st.degree = clamp(st.degree + d, W.degrees[0], W.degrees[1] - 1);
            }
            st.up = up;
            const slid = keyChanged(w, st);
            aim(tt, w.gust, slid ? 1.2 : 0.3);
            const lv = level * Math.pow(clamp(w.gust, 0, 1), W.curve);
            glide(g.gain, lv, tt, 0.25);
            glide(rg.gain, lv * W.rough, tt, 0.25);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const v of voices) v.osc.stop(at + 1.5); vib.stop(at + 1.5); rough.stop(at + 1.5); },
        };
      }
      case 'murmur': {
        // THE HORDE BEYOND THE CEILING: the moans a body makes at the line,
        // one at a time, far — a little lower, lowpassed, mostly in the
        // room, from anywhere across the lane — at a rate that rides what
        // is still to come. The bank is `SOUNDS.moan`'s, so the crowd and
        // the body at the line are one voice.
        const M = B.murmur;
        const bank = CONFIG.audio.sounds.moan.variants ?? [];
        const g = head(M.send);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = M.lowpass;
        lp.Q.value = 0.5;
        lp.connect(g);
        let next = t + env.rng() * 1.5;
        return {
          def: l,
          tick(w, tt, level) {
            glide(g.gain, level * M.gain, tt, 0.6);
            if (level < 0.01 || w.queued <= 0 || !bank.length) { next = Math.max(next, tt + 0.5); return; }
            if (tt < next) return;
            const pan = panner((env.rng() * 2 - 1) * M.pan, lp);
            const pitch = M.pitch + (env.rng() * 2 - 1) * M.spread;
            playLayers(env, bank[Math.floor(env.rng() * bank.length)], tt + 0.05, pan, { pitch, decay: 0.9 + env.rng() * 0.3, gain: 1 });
            const every = M.every[0] + (M.every[1] - M.every[0]) * clamp(w.queued, 0, 1);
            next = tt + every * (1 + (env.rng() * 2 - 1) * M.jitter);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); next = Infinity; },
        };
      }
      case 'shuffle': {
        // feet dragging toward the line: steps at an uneven rate, louder and
        // closer as the threat rises, from either side of the lane
        let next = t + 0.3;
        return {
          def: l,
          tick(_w, tt, level) {
            if (level < 0.02) { next = Math.max(next, tt + 0.3); return; }
            if (tt < next) return;
            const sh = B.shuffle;
            const pan = panner((env.rng() * 2 - 1) * sh.spread, out);
            const s = ctx.createGain();
            s.gain.value = 0.3;
            pan.connect(s).connect(send);
            playLayers(env, [
              { kind: 'noise', color: 'brown', filter: 'bandpass', freq: sh.freq * (0.85 + env.rng() * 0.3), q: sh.q, attack: 0.01, gain: level * 0.6, decay: sh.decay },
              { kind: 'tone', wave: 'sine', freq: 70, to: 45, glide: 0.06, gain: level * 0.25, decay: 0.08 },
            ], tt, pan, { pitch: 0, decay: 1, gain: 1 });
            next = tt + (1 / sh.rate) * (0.7 + env.rng() * 0.8);
          },
          stop: () => { next = Infinity; },
        };
      }
      case 'birds': {
        // no sustained voice: a CALL now and then, from its own place across
        // the lane, two or three notes of the key a step apart, each rising
        // a little — sparser the less the lamps are out
        let next = t + 1.5;
        return {
          def: l,
          tick(w, tt, level) {
            if (level < 0.02) { next = Math.max(next, tt + 1.5); return; }
            if (tt < next) return;
            const bd = B.birds;
            const key = w.key ?? DEFAULT_KEY;
            const n = between(env.rng, bd.n);
            const root = registerRoot(key, bd.freq);
            const d0 = Math.floor(env.rng() * 3);
            const pan = panner(env.rng() * 2 - 1, out);
            const s = ctx.createGain();
            s.gain.value = 0.5;
            pan.connect(s).connect(send);
            for (let k = 0; k < n; k++) {
              const fk = root * semitones(step(key, d0 + k));
              playLayers(env, [{ kind: 'tone', wave: 'sine', freq: fk, to: fk * bd.rise, glide: bd.glide, attack: bd.attack, gain: level * 0.5, decay: bd.each }], tt + k * bd.gap, pan, { pitch: 0, decay: 1, gain: 1 });
            }
            next = tt + range(env.rng, bd.every) / Math.max(0.35, 1 - w.lamps);
          },
          stop: () => { next = Infinity; },
        };
      }
      case 'score': {
        // THE SCORE (`audio/score.ts`): the conductor writes into this
        // layer's own gain, so a screen coming over the board takes the
        // music down with the rest of the air
        const g = head(B.score.send);
        const sc = createScore(env, g, t, tally);
        return {
          def: l,
          tick(w, tt, level) {
            glide(g.gain, level, tt, 0.4);
            sc.tick({ key: w.key, playing: w.playing && level >= 0.02, crowd: w.crowd, threat: w.threat }, tt);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.5); sc.stop(at); },
        };
      }
    }
  }

  const by = (l: BedLayer, w: BedWorld): number => {
    switch (l.by) {
      case 'always': return 1;
      case 'lamps': return w.lamps;
      case 'dawn': return 1 - w.lamps;
      case 'queued': return w.queued;
      case 'threat': return w.threat;
    }
  };

  return {
    update(w, t, master) {
      for (const l of layers) l.tick(w, t, clamp(l.def.gain * by(l.def, w) * (1 + l.def.gust * w.gust) * master, 0, 1.5));
    },
    stop(at) { for (const l of layers) l.stop(at); },
    score: tally,
  };
}
