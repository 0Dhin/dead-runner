// THE ENDINGS (the ninth pass, 2026-09-22): what the end of a board plays,
// on the score's own instruments (`audio/score.ts`) — so a board ends in the
// voice it was played in. `FINALE` is the composition; this is who plays it
// and when, cue by cue, as the ceremony (`ui/screens/run.ts`) and the app
// call for it:
//
//   · the COUNT: a music-box note each time the rolling score reaches a new
//     step of the key — a run climbing with the number — a bell where a
//     roll lands, and the TOTAL locking in: a low pluck, a sub, the triad
//     struck in bells;
//   · the STARS: the key's own triad climbing, fuller at every star — the
//     third the octave, the whole chord, a low bloom and a sparkle — and a
//     star not earned its note muted, so a one-star board is felt;
//   · the VERDICT as the cadence: down in minor for one star, up to a major
//     chord for two, the theremin rising over bells for three;
//   · the LOSS: the music box winding down under the theremin's wail;
//   · the DAWN: the box's dawn line in major over a warm swell, the chord,
//     the birds.
//
// Every note is an exact frequency off the key's root folded into its
// instrument's register — the score's rule, never the contacts'
// quantizing — so the endings are in the key of the board they end.

import { CONFIG, type FinaleCue, type Key } from '../config.ts';
import { clamp } from '../math.ts';
import { step } from './key.ts';
import { bellAt, playBox, playTheremin, pluckAt, registerRoot, tineAt } from './score.ts';
import { playLayers, semitones, startAt, stopAt, type SynthEnv } from './synth.ts';

const F = CONFIG.audio.finale;
const S = CONFIG.audio.bed.score;

export interface Finale {
  /** play `cue` at `t` in `key`; `n` is the cue's own number — a roll's
   *  progress, a star's index, the stars earned */
  play(cue: FinaleCue, n: number, key: Key, t: number): void;
}

/** the key's own triad: its root, whichever third its scale holds, its fifth */
export function triad(key: Key): [number, number, number] {
  return [0, key.scale.includes(3) ? 3 : 4, 7];
}

/** which step of the count a roll's progress has reached */
export const tickStep = (p: number): number => clamp(Math.floor(p * F.tick.steps), 0, F.tick.steps - 1);

export function createFinale(env: SynthEnv, out: AudioNode): Finale {
  const ctx = env.ctx;
  /** the count's last step heard, and how many rolls have landed */
  let lastStep = -1;
  let landed = 0;

  const sine = (t: number, hz: number, gain: number, decay: number, to?: number): void => {
    playLayers(env, [{ kind: 'tone', wave: 'sine', freq: hz, ...(to !== undefined ? { to, glide: decay * 0.6 } : {}), attack: 0.004, gain, decay }], t, out, { pitch: 0, decay: 1, gain: 1 });
  };

  /** a warm chord that rises and goes — the dawn's, the only held thing
   *  here, and it is gone in four seconds */
  function swell(t: number, hzs: readonly number[]): void {
    const W = F.dawn.swell;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = W.lowpass;
    g.connect(lp).connect(out);
    const p = g.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(W.gain, t + W.attack);
    p.setValueAtTime(W.gain, t + W.attack + W.hold);
    p.setTargetAtTime(0, t + W.attack + W.hold, W.release / 5);
    const end = t + W.attack + W.hold + W.release + 0.3;
    const oscs: OscillatorNode[] = [];
    for (const hz of hzs) {
      for (const d of [-0.18, 0.18]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = hz + d;
        o.connect(g);
        startAt(o, t);
        stopAt(o, end);
        oscs.push(o);
      }
    }
    oscs[0].onended = () => { for (const o of oscs) o.disconnect(); g.disconnect(); lp.disconnect(); };
  }

  function play(cue: FinaleCue, n: number, key: Key, t: number): void {
    const box = registerRoot(key, S.box.register);
    const low = registerRoot(key, S.pizz.register);
    const [, third, fifth] = triad(key);
    switch (cue) {
      case 'begin':
        lastStep = -1;
        landed = 0;
        break;
      case 'tick': {
        const k = tickStep(n);
        if (k <= lastStep) break;
        lastStep = k;
        tineAt(env, out, t, box * semitones(step(key, k)), F.tick.gain, F.tick.decay);
        break;
      }
      case 'land': {
        const note = F.land.notes[Math.min(landed, F.land.notes.length - 1)];
        landed++;
        lastStep = -1;
        bellAt(env, out, t, box * semitones(note), F.land.gain);
        tineAt(env, out, t, box * semitones(note + 12), F.land.tine, 0.6);
        break;
      }
      case 'total': {
        lastStep = -1;
        pluckAt(env, out, t, low, F.total.pluck);
        sine(t, low / 2, F.total.sub, 0.35, low / 2.4);
        [0, third, fifth].forEach((st, i) => bellAt(env, out, t + i * F.total.spread, box * semitones(st), F.total.chord));
        break;
      }
      case 'star': {
        const T = F.star;
        const notes = [0, third, fifth];
        const i = clamp(n, 0, 2);
        if (i < 2) {
          tineAt(env, out, t, box * semitones(notes[i]), T.gain);
          if (i === 0) sine(t + 0.01, box * semitones(notes[i] + 24), T.glass, 0.18);
          else bellAt(env, out, t, box * semitones(notes[i] - 12), T.bell);
          break;
        }
        // THE THIRD STAR: the octave, the whole chord, the bloom, the sparkle
        tineAt(env, out, t, box * 2, T.gain);
        [0, third, fifth, 12].forEach((st, k) => bellAt(env, out, t + k * 0.02, box * semitones(st), T.bell));
        pluckAt(env, out, t, low, T.bloom);
        sine(t, low / 2, T.sub, 0.5, low / 2.2);
        for (let k = 0; k < T.sparkle.n; k++) {
          sine(t + 0.08 + (k / T.sparkle.n) * T.sparkle.spread, box * 2 * semitones(step(key, k)), T.sparkle.gain, 0.3);
        }
        break;
      }
      case 'nostar': {
        const notes = [0, third, fifth];
        pluckAt(env, out, t, low * 2 * semitones(notes[clamp(n, 0, 2)]), F.nostar.gain, F.nostar.decay);
        break;
      }
      case 'verdict': {
        const V = F.verdict;
        if (n >= 3) {
          [0, 4, 7].forEach((st) => bellAt(env, out, t, box * semitones(st - 12), V.three.bell));
          playTheremin(env, out, t, key, V.three.phrase, V.three.gain, V.three.beat);
        } else if (n === 2) {
          V.two.notes.forEach((st, k) => tineAt(env, out, t + k * V.two.gap, box * semitones(st), V.two.gain));
          bellAt(env, out, t + V.two.notes.length * V.two.gap, box * semitones(0), V.two.bell);
        } else {
          V.one.notes.forEach((st, k) => tineAt(env, out, t + k * V.one.gap, box * semitones(st), V.one.gain));
          bellAt(env, out, t + V.one.notes.length * V.one.gap, box * semitones(-12), V.one.bell);
        }
        break;
      }
      case 'overrun': {
        const O = F.overrun;
        O.notes.forEach((st, k) => {
          tineAt(env, out, t + O.at[k], box * semitones(st + O.sag[k] / 100), O.gain * Math.pow(O.fade, k));
        });
        playTheremin(env, out, t + O.theremin.at, key, O.theremin.phrase, O.theremin.gain, O.theremin.beat);
        pluckAt(env, out, t + O.pluck.at, low, O.pluck.gain, O.pluck.decay);
        break;
      }
      case 'dawn': {
        const D = F.dawn;
        const end = playBox(env, out, t, key, D.motif, D.gain, D.beat);
        // the swell under it, in the theremin's register, the major triad
        const mid = registerRoot(key, S.theremin.register);
        swell(t, [mid, mid * semitones(4), mid * semitones(7)]);
        const land = end - D.motif[D.motif.length - 1][1] * D.beat;
        [0, 4, 7, 12].forEach((st, k) => bellAt(env, out, land + k * 0.025, box * semitones(st), D.chord));
        // …and the birds: two quick chirps a call, on the key's notes up high
        for (const at of D.birds) {
          const f = box * 4 * semitones(step(key, Math.floor(env.rng() * 5)));
          sine(t + at, f, D.bird, 0.09, f * 1.3);
          sine(t + at + 0.11, f * 1.12, D.bird * 0.8, 0.08, f * 1.4);
        }
        break;
      }
    }
  }

  return { play };
}
