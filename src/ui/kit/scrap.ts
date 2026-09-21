// v3 / Scrap — an AMOUNT of the currency, drawn once (2026-09-21).
//
// The glyph is the hex nut in `ui/icon.ts` and the number is `num`'s; the
// two are one inline span so every price, pay and balance on every screen
// is the same object at the type size it sits in. The word "scrap" stays
// in prose — a sentence says "40 scrap on clearing it" — and a VALUE wears
// the glyph: a tile's price, a button's price, a contract's pay, the nav
// bar's balance, the endings' ledger. Colour is the context's
// (`currentColor`), never a token of its own: the tint where it can be
// tapped, the label colour where it is read.
//
// A balance that CHANGED rolls to its new value (`from`): the ceremony's
// tally at the nav bar, so a claim or a buy is felt at the number and not
// only at the button. Reduced motion lands it at once.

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

const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** the number on two gears, as the ceremony rolls a score: fast toward the
 *  target, floored so a small change still moves */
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
