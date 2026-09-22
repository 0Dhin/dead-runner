// THE AIR: a place's continuous layers, built once when the board is
// dressed and steered every frame (`CONFIG.audio.ambience`, `BED`). Each is
// one sustained synth with a gain the world sets — how far on the lamps are,
// how much horde is still to come, the gust — smoothed, never stepped.
//
// THE AIR IS IN KEY (the sixth pass, 2026-09-21). Five airs were filtered
// noises with a tone or two among them, and every listen named a noise as
// static — the wind's whistle, the leaves, the lamps' square — and the gust,
// which lifted the whistle six times, as pure noise. So every held layer is
// TONAL now, on the board's key: the city is a PAD on the root, the lamps
// HUM on it, the crickets and the leaves are on the scale, a gust SINGS a
// note (an Aeolian tone, the way wind over a wire does) instead of raising
// a hiss, and now and then a few notes of the chime drift in — Breath of
// the Wild's field piano, the one thing that game plays over its silence.
// The one held noise left is the BREATH under the chest.
//
// THE WIND IS ONE SIGNAL. The gust here is the scenery's own (`scenery.ts`,
// two incommensurate sines floored), so the wind you hear is the wind the
// litter, the steam and the flaps move to: Breath of the Wild's grass and
// its wind sound are one system, and this is that. THE HORDE IS HEARD
// BEFORE IT IS SEEN: the murmur beyond the ceiling rides what is queued and
// not yet on the board. THE HOURS HAVE THEIR OWN AIR: crickets and the lamps'
// hum belong to the dark and fall away with the lamps; birds arrive as they
// go, which is the dawn ending's clock made audible.

import { CONFIG, type AmbienceDef, type BedLayer, type Key } from '../config.ts';
import { clamp } from '../math.ts';
import { quantize, step } from './key.ts';
import { glide, modulate, playLayers, semitones, sustain, type SynthEnv } from './synth.ts';

export interface BedWorld {
  /** how far on the lamps are, 0..1 — the dark hours */
  lamps: number;
  /** the horde not yet on the board, 0..1 */
  queued: number;
  /** how close the nearest body is to the line, 0..1 */
  threat: number;
  gust: number;
  /** what the board is in: every tuned layer sits on it */
  key: Key | null;
  /** the board is being played AND no track of the player's is: the
   *  phrase's gate, because the game's own piano may not play a pentatonic
   *  over a track in another key */
  playing: boolean;
}

export interface Bed {
  update(w: BedWorld, t: number, master: number): void;
  stop(at: number): void;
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
    o.start(t);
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
      case 'drone': {
        // THE PAD: a chord on the key — each voice a pair of sines beating
        // slowly, each drifting on its own slow noise so the chord breathes
        // like a distant choir; the third says the mode.
        const D = B.drone;
        const g = head(0.25);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = D.lowpass;
        lp.Q.value = 0.3;
        lp.connect(g);
        const st = { key: DEFAULT_KEY };
        const M = CONFIG.audio.music.third;
        let third = M.night;
        interface Voice { oscs: OscillatorNode[]; ratio: number; beat: number; drift: AudioScheduledSourceNode }
        const voice = (ratio: number, gain: number, pan: number): Voice => {
          const vg = ctx.createGain();
          vg.gain.value = gain * (1 - D.depth);
          vg.connect(panner(pan, lp));
          const f = st.key.root * ratio;
          // A PAIR THAT NEVER NULLS: the partner a hair above at a rate of
          // this voice's own, and at `D.partner` of the voice, so the beat
          // is a swell and not a silence — every pair at one rate from one
          // start put a null through the whole chord every 3.3 s (the sheet
          // showed it: a gap in every pad at 1.7 s)
          const beat = D.beat * (0.55 + env.rng() * 0.9);
          const pg = ctx.createGain();
          pg.gain.value = D.partner;
          pg.connect(vg);
          const oscs = [
            sustain(env, 'tone', t, vg, { wave: D.wave, freq: f }).osc!,
            sustain(env, 'tone', t, pg, { wave: D.wave, freq: f + beat }).osc!,
          ];
          const drift = modulate(env, t, Infinity, D.drift, gain * D.depth, vg.gain);
          return { oscs, ratio, beat, drift };
        };
        const voices = D.voices.map((v) => voice(v.ratio, v.gain, v.pan));
        const thirdV = voice(D.third.ratio * semitones(third), D.third.gain, D.third.pan);
        const aim = (v: Voice, ratio: number, tt: number, tau: number): void => {
          v.oscs.forEach((o, i) => glide(o.frequency, st.key.root * ratio + i * v.beat, tt, tau));
        };
        return {
          def: l,
          tick(w, tt, level) {
            if (keyChanged(w, st)) {
              // a change of place: the chord slides to the new root over a
              // couple of seconds rather than stepping
              for (const v of voices) aim(v, v.ratio, tt, 1.5);
              aim(thirdV, D.third.ratio * semitones(third), tt, 1.5);
            }
            // THE THIRD SAYS THE MODE: minor under the lamps, sliding up to
            // major as they go out — the dawn, heard in the pad before the birds
            const want = w.key && w.key.scale === CONFIG.audio.music.dawn ? M.dawn : M.night;
            if (want !== third) {
              third = want;
              aim(thirdV, D.third.ratio * semitones(third), tt, M.slide / 4);
            }
            glide(lp.frequency, D.lowpass * (1 + D.sweep * Math.sin(TAU * D.lfo * tt)), tt, 0.5);
            glide(g.gain, level * 0.5, tt, 0.6);
          },
          stop: (at) => {
            glide(g.gain, 0, at, 0.3);
            for (const v of [...voices, thirdV]) { for (const o of v.oscs) o.stop(at + 1.5); v.drift.stop(at + 1.5); }
          },
        };
      }
      case 'murmur': {
        const g = head(0.6);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = B.murmur.lowpass;
        lp.connect(g);
        const v = CONFIG.audio.vowels[B.murmur.vowel];
        const st = { key: DEFAULT_KEY };
        const throats = B.murmur.ratios.map((ratio) => {
          const sum = ctx.createGain();
          sum.gain.value = 0.5;
          const f = st.key.root * ratio;
          const osc = sustain(env, 'tone', t, sum, { wave: 'sawtooth', freq: f });
          // the oscillator into the formants, not straight into the sum
          osc.osc!.disconnect();
          const weights = [1, 0.5, 0.25];
          for (let i = 0; i < 3; i++) {
            const bq = ctx.createBiquadFilter();
            bq.type = 'bandpass';
            const ff = v.f[i] * B.murmur.throat;
            bq.frequency.value = ff;
            bq.Q.value = ff / v.bw[i];
            const fg = ctx.createGain();
            fg.gain.value = weights[i];
            osc.osc!.connect(bq).connect(fg).connect(sum);
          }
          sum.connect(lp);
          return { osc: osc.osc!, ratio, next: t + env.rng() * 2 };
        });
        // the tremor rides the head's own gain
        const lg = ctx.createGain();
        lg.gain.value = 0;
        const tremor = lfo(t, B.murmur.tremor, 1, lg.gain as unknown as AudioParam);
        lg.connect(g.gain);
        return {
          def: l,
          tick(w, tt, level) {
            keyChanged(w, st);
            for (const th of throats) {
              if (tt >= th.next) {
                th.next = tt + 1.2 + env.rng() * 2.5;
                glide(th.osc.frequency, st.key.root * th.ratio * semitones((env.rng() * 2 - 1) * B.murmur.wobble), tt, 0.8);
              }
            }
            glide(g.gain, level * 0.35, tt, 0.8);
            glide(lg.gain, level * 0.12, tt, 0.8);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const th of throats) th.osc.stop(at + 1.5); tremor.stop(at + 1.5); },
        };
      }
      case 'hum': {
        // the lamps: a HUM on the key's root — its harmonics as sines, the
        // stutter a slow noise on the gain, never a square through a band
        const H = B.hum;
        const g = head(0.1);
        const st = { key: DEFAULT_KEY };
        const oscs = H.harmonics.map((h, i) => {
          const hg = ctx.createGain();
          hg.gain.value = h;
          hg.connect(g);
          return sustain(env, 'tone', t, hg, { wave: 'sine', freq: st.key.root * H.ratio * (i + 1) }).osc!;
        });
        const rg = ctx.createGain();
        rg.gain.value = 0;
        const rough = modulate(env, t, Infinity, 8, 1, rg.gain as unknown as AudioParam);
        rg.connect(g.gain);
        return {
          def: l,
          tick(w, tt, level) {
            if (keyChanged(w, st)) oscs.forEach((o, i) => glide(o.frequency, st.key.root * H.ratio * (i + 1), tt, 1.5));
            glide(g.gain, level * 0.3, tt, 0.4);
            glide(rg.gain, level * 0.3 * H.flicker, tt, 0.4);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const o of oscs) o.stop(at + 1.5); rough.stop(at + 1.5); },
        };
      }
      case 'insects': {
        // two crickets on the scale, a step apart, each in its own bursts
        // from its own side; the trill is a sine so it is smooth
        const I = B.insects;
        const g = head(0.2);
        const st = { key: DEFAULT_KEY };
        const hz = (base: number): number => base * semitones(quantize(base, st.key));
        const crickets = [{ base: I.freq, pan: -0.5 }, { base: I.freq * semitones(I.second), pan: 0.5 }].map((c) => {
          const gate = ctx.createGain();
          gate.gain.value = 0;
          gate.connect(panner(c.pan, g));
          const pulse = ctx.createGain();
          pulse.gain.value = 0.5;
          pulse.connect(gate);
          const chirp = sustain(env, 'tone', t, pulse, { wave: 'sine', freq: hz(c.base) }).osc!;
          const trill = lfo(t, I.pulse * (0.9 + env.rng() * 0.2), 0.5, pulse.gain);
          return { base: c.base, gate, chirp, trill, on: false, next: t + env.rng() * 1.5 };
        });
        return {
          def: l,
          tick(w, tt, level) {
            if (keyChanged(w, st)) for (const c of crickets) glide(c.chirp.frequency, hz(c.base), tt, 0.3);
            for (const c of crickets) {
              if (tt >= c.next) {
                c.on = !c.on;
                const [lo, hi] = c.on ? I.burst : I.rest;
                c.next = tt + lo + env.rng() * (hi - lo);
                glide(c.gate.gain, c.on ? 1 : 0, tt, 0.03);
              }
            }
            glide(g.gain, level * 0.12, tt, 0.4);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const c of crickets) { c.chirp.stop(at + 1.5); c.trill.stop(at + 1.5); } },
        };
      }
      case 'shimmer': {
        // the leaves as light: soft tones on the scale two octaves up,
        // spread across, each fluttering on its own fast noise, in the gusts
        const S = B.shimmer;
        const g = head(0.4);
        const st = { key: DEFAULT_KEY };
        const tones = Array.from({ length: S.n }, (_, i) => {
          const degree = S.degrees[0] + Math.floor((i / S.n) * (S.degrees[1] - S.degrees[0]));
          const fg = ctx.createGain();
          fg.gain.value = 1 - S.depth * 0.5;
          fg.connect(panner(S.spread * ((2 * i) / Math.max(1, S.n - 1) - 1), g));
          const osc = sustain(env, 'tone', t, fg, { wave: 'triangle', freq: st.key.root * semitones(step(st.key, degree)) }).osc!;
          const flutter = modulate(env, t, Infinity, S.flutter * (0.8 + env.rng() * 0.4), S.depth * 0.5, fg.gain);
          return { osc, degree, flutter };
        });
        return {
          def: l,
          tick(w, tt, level) {
            if (keyChanged(w, st)) for (const tn of tones) glide(tn.osc.frequency, st.key.root * semitones(step(st.key, tn.degree)), tt, 1.2);
            glide(g.gain, level / S.n, tt, 0.25);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const tn of tones) { tn.osc.stop(at + 1.5); tn.flutter.stop(at + 1.5); } },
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
        // no sustained voice: phrases scheduled as they come, each from its
        // own place across the lane, opening on a note of the key
        let next = t + 0.5;
        return {
          def: l,
          tick(w, tt, level) {
            if (level < 0.02) { next = Math.max(next, tt + 0.5); return; }
            if (tt < next) return;
            const bd = B.birds;
            const key = w.key ?? DEFAULT_KEY;
            const n = between(env.rng, bd.n);
            const f0 = range(env.rng, bd.freq);
            const f = f0 * semitones(quantize(f0, key));
            const pan = panner(env.rng() * 2 - 1, out);
            const s = ctx.createGain();
            s.gain.value = 0.5;
            pan.connect(s).connect(send);
            for (let k = 0; k < n; k++) {
              const fk = f * (1 + (env.rng() - 0.5) * 0.12);
              playLayers(env, [{ kind: 'tone', wave: 'sine', freq: fk, to: fk * 1.35, glide: bd.glide, attack: 0.008, gain: level * 0.5, decay: bd.each }], tt + k * bd.gap, pan, { pitch: 0, decay: 1, gain: 1 });
            }
            next = tt + range(env.rng, bd.every);
          },
          stop: () => { next = Infinity; },
        };
      }
      case 'phrase': {
        // THE PIANO: a few chime notes now and then, a random walk on the
        // scale around the chime's own note, from somewhere across the lane
        // and mostly in the room; only while the board is played and the
        // player's own music is not
        const P = B.phrase;
        let next = t + range(env.rng, P.first);
        let degree = 0;
        return {
          def: l,
          tick(w, tt, level) {
            if (!w.playing || level < 0.02) { next = Math.max(next, tt + 0.5); return; }
            if (tt < next) return;
            const key = w.key ?? DEFAULT_KEY;
            const n = between(env.rng, P.n);
            const pan = panner((env.rng() * 2 - 1) * P.spread, out);
            const s = ctx.createGain();
            s.gain.value = P.send;
            pan.connect(s).connect(send);
            let at = tt;
            for (let k = 0; k < n; k++) {
              let d = Math.round((env.rng() * 2 - 1) * P.walk);
              if (d === 0 && k > 0) d = env.rng() < 0.5 ? -1 : 1;
              degree = clamp(degree + d, P.range[0], P.range[1]);
              playLayers(env, [{ kind: 'modal', material: 'chime', excite: 0.004, gain: level, decay: P.decay, tuned: true }], at, pan, { pitch: 0, decay: 1, gain: 1, key, degree: 0, tune: step(key, degree) });
              at += range(env.rng, P.gap);
            }
            next = at + range(env.rng, P.every);
          },
          stop: () => { next = Infinity; },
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
  };
}
