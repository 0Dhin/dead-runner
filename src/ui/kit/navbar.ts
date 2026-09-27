// v3 / Nav bar — Kind = Large (393 × 95) · Inline (393 × 44).
//
// A between-night screen opens with a large title and a back chevron naming
// where you came from; night screens use inline titles.

import { el } from '../el.ts';

export interface NavOpts {
  title: string;
  kind?: 'large' | 'inline';
  back?: { text: string; onTap: () => void };
  action?: { text: string; label?: Node | undefined; onTap: () => void };
  /** a trailing fact rather than an action, in secondary ink (the tint is only
   *  for what the finger can go to) */
  detail?: string | Node;
  /** under a large title, pinned with it while the page scrolls: a control
   *  that chooses what the page shows (the Camp's parts) */
  accessory?: Node;
  /** an inline bar whose title waits until the page's own has scrolled
   *  under it (a page headed by a picture): the panel wears `is-past` */
  late?: boolean;
}

export function navBar(o: NavOpts): HTMLElement {
  const large = (o.kind ?? 'large') === 'large';
  const back = o.back
    ? el('button', { class: 'k-nav__back t-body', type: 'button', onclick: () => o.back!.onTap() },
        el('span', { class: 'k-nav__chevron', 'aria-hidden': true }),
        o.back.text)
    : null;
  const action = o.action
    ? el('button', { class: 'k-nav__action t-body', type: 'button', ...(o.action.label ? { 'aria-label': o.action.text } : { text: o.action.text }), onclick: () => o.action!.onTap() }, o.action.label ?? null)
    : o.detail
      ? el('div', { class: 'k-nav__detail t-body', ...(typeof o.detail === 'string' ? { text: o.detail } : {}) }, typeof o.detail === 'string' ? null : o.detail)
      : null;

  if (!large) {
    return el('div', `k-nav k-nav--inline${o.late ? ' k-nav--late' : ''}`,
      el('div', 'k-nav__side', back),
      el('div', { class: 'k-nav__title t-headline', text: o.title }),
      el('div', 'k-nav__side k-nav__side--end', action),
    );
  }
  return el('div', 'k-nav k-nav--large',
    el('div', 'k-nav__bar', back, el('div', 'k-nav__spacer'), action),
    el('h1', { class: 'k-nav__large t-large-title', text: o.title }),
    o.accessory ? el('div', 'k-nav__accessory', o.accessory) : null,
  );
}
