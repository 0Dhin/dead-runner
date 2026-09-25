// v3 / Scrap — an amount of the currency: the hex nut and `num`'s number as
// one inline span, so every value is the same object at its type size. Prose
// keeps the word "scrap"; a value wears the glyph. Colour is the context's
// (`currentColor`). A balance that changed rolls to its new value (`from`);
// reduced motion lands it at once.

import { el } from '../el.ts';
import { num } from '../format.ts';
import { icon } from '../icon.ts';

export interface ScrapOpts {
  /** a sign in front: a contract's `+` */
  sign?: string | undefined;
  /** roll from this value to `n` over a moment; the same value rolls nothing */
  from?: number | undefined;
}

export function scrap(n: number, o: ScrapOpts = {}): HTMLSpanElement {
  const text = el('span', { class: 'k-scrap__n', text: num(n) });
  const node = el('span', { class: 'k-scrap', 'aria-label': `${o.sign ?? ''}${num(n)} scrap` },
    o.sign ? el('span', { class: 'k-scrap__sign', text: o.sign }) : null,
    icon('scrap', 'k-scrap__glyph'),
    text,
  );
  if (o.from !== undefined && o.from !== n && !reduced()) roll(text, o.from, n);
  return node;
}

/** a button's words for a price: "Buy · 320 scrap" (or the price alone), the
 *  price wearing the glyph — `text` names the button, `label` is its face */
export const priced = (verb: string | null, n: number): { text: string; label: HTMLElement } => verb === null
  ? { text: `${num(n)} scrap`, label: scrap(n) }
  : { text: `${verb} · ${num(n)} scrap`, label: el('span', null, `${verb} · `, scrap(n)) };

/** …and for a price not yet had: "320 scrap · 40 more" */
export const shortOf = (n: number, have: number): { text: string; label: HTMLElement } =>
  ({ text: `${num(n)} scrap · ${num(n - have)} more`, label: el('span', null, scrap(n), ` · ${num(n - have)} more`) });

const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** the number on two gears, floored so a small change still moves */
function roll(text: HTMLElement, from: number, to: number): void {
  let shown = from;
  let last = performance.now();
  const frame = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const gap = to - shown;
    const step = Math.max(Math.abs(gap) * 9 * dt, 400 * dt);
    shown = Math.abs(gap) <= step ? to : shown + Math.sign(gap) * step;
    text.textContent = num(Math.round(shown));
    if (shown !== to) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
