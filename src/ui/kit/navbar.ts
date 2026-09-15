// v3 / Nav bar — Kind = Large (393 × 95) · Inline (393 × 44).
//
// Every BETWEEN-NIGHT screen opens with a large title and a back chevron
// naming where you came from. Night screens use inline titles, and the map
// uses none at all: the map IS the title.

import { el } from '../el.ts';

export interface NavOpts {
  title: string;
  kind?: 'large' | 'inline';
  back?: { text: string; onTap: () => void };
  action?: { text: string; onTap: () => void };
}

export function navBar(o: NavOpts): HTMLElement {
  const large = (o.kind ?? 'large') === 'large';
  const back = o.back
    ? el('button', { class: 'k-nav__back t-body', type: 'button', onclick: () => o.back!.onTap() },
        el('span', { class: 'k-nav__chevron', 'aria-hidden': true }),
        o.back.text)
    : null;
  const action = o.action
    ? el('button', { class: 'k-nav__action t-body', type: 'button', text: o.action.text, onclick: () => o.action!.onTap() })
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
