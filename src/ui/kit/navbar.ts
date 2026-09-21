// v3 / Nav bar — Kind = Large (393 × 95) · Inline (393 × 44).
//
// Every BETWEEN-NIGHT screen opens with a large title and a back chevron
// naming where you came from. Night screens use inline titles; the map's
// names the way out and carries the hour.

import { el } from '../el.ts';

export interface NavOpts {
  title: string;
  kind?: 'large' | 'inline';
  back?: { text: string; onTap: () => void };
  action?: { text: string; label?: Node | undefined; onTap: () => void };
  /** a trailing fact rather than an action — the hour on the map. Secondary
   *  ink, because the tint is only ever something the finger can go to. */
  detail?: string | Node;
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
    return el('div', 'k-nav k-nav--inline',
      el('div', 'k-nav__side', back),
      el('div', { class: 'k-nav__title t-headline', text: o.title }),
      el('div', 'k-nav__side k-nav__side--end', action),
    );
  }
  return el('div', 'k-nav k-nav--large',
    el('div', 'k-nav__bar', back, el('div', 'k-nav__spacer'), action),
    el('h1', { class: 'k-nav__large t-large-title', text: o.title }),
  );
}
