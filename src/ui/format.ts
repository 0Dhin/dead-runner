// How numbers and the clock are written on screen. One place, because a
// score with a comma on one screen and without it on the next is the kind of
// thing nobody reports and everybody notices — and the same goes for an hour
// band written "22:00 – 02:00" here and "22:00-02:00" one screen along.

import { CONFIG } from '../config.ts';

/** 8420 → "8,420" */
export function num(n: number): string {
  return n.toLocaleString('en-GB');
}

/** 22.6 → "22:36". The sky clock is a float; the player reads a time. */
export function hhmm(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** …and how deep into a night someone has got, written the same way. An em
 *  dash for nobody who has been anywhere yet. */
export const deepest = (pastDusk: number): string =>
  (pastDusk > 0 ? hhmm(CONFIG.night.from + pastDusk) : '\u2014');

/** a config colour (0xRRGGBB) as CSS — the one place the pad lives */
export const cssHex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
