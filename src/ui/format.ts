// How numbers and the clock are written on screen. One place, because a
// score with a comma on one screen and without it on the next is the kind of
// thing nobody reports and everybody notices.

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
