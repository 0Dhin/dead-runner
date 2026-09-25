// The key a contact is tuned to: a root per place (`MUSIC.roots`) and a scale
// per hour, minor pentatonic under the lamps and major once they are off.
// Pentatonic so contacts landing together make a chord, never a wrong note.
// The lane is a keyboard: `zones` scale degrees across x. Pure.

import { MUSIC } from '../config/audio.ts';
import type { Key, SceneKind } from '../config.ts';

export const midiHz = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

export function keyFor(scene: SceneKind, lamps: number): Key {
  return { root: midiHz(MUSIC.roots[scene]), scale: lamps > 0.5 ? MUSIC.night : MUSIC.dawn };
}

/** semitones to move `freq` onto the nearest note of the key, in any octave */
export function quantize(freq: number, key: Key): number {
  const n = 12 * Math.log2(freq / key.root);
  const oct = Math.floor(n / 12);
  let best = 0;
  let bestD = Infinity;
  for (let k = oct - 1; k <= oct + 1; k++) {
    for (const s of key.scale) {
      const c = s + 12 * k;
      const d = Math.abs(c - n);
      if (d < bestD) { bestD = d; best = c; }
    }
  }
  return best - n;
}

/** the semitones of scale degree `degree` (any integer: past the top is the
 *  next octave, below zero the one beneath) */
export function step(key: Key, degree: number): number {
  const L = key.scale.length;
  const o = Math.floor(degree / L);
  return key.scale[degree - o * L] + 12 * o;
}

/** which step of the keyboard a point across the lane lands on */
export function degreeAt(x: number, width: number): number {
  const u = Math.min(0.9999, Math.max(0, x / width));
  return Math.floor(u * MUSIC.zones);
}
