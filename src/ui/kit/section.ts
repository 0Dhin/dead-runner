// v3 / Section header — 393 × 45. Tracked capitals survive here and nowhere
// else in v3; the optional action on the right is the tint, because the tint
// is the only interactive colour.

import { el } from '../el.ts';

export interface SectionOpts {
  title: string;
  /** a header may carry a MEANING, and there is one that does: the list of
   *  what a loss cost. `danger` is the second and last red W10 is allowed. */
  tone?: 'danger' | undefined;
  action?: { text: string; onTap: () => void };
}

export function sectionHeader(o: SectionOpts): HTMLDivElement {
  return el('div', 'k-sec',
    el('div', { class: `k-sec__title t-section${o.tone ? ` k-tone--${o.tone}` : ''}`, text: o.title }),
    o.action
      ? el('button', { class: 'k-sec__action t-subhead', type: 'button', text: o.action.text, onclick: () => o.action!.onTap() })
      : null,
  );
}
