// How numbers and the clock are written on screen, in one place so a score
// or an hour band is never written two ways.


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

/** a number and its noun: "1 night", "3 nights", "2 lives" */
export const count = (n: number, one: string, many = `${one}s`): string => `${num(n)} ${n === 1 ? one : many}`;

/** a config colour (0xRRGGBB) as CSS — the one place the pad lives */
export const cssHex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** a name without its article, where it follows a word of its own ("your
 *  fallen Keeper") */
export const bareName = (name: string): string => name.replace(/^The /, '');
