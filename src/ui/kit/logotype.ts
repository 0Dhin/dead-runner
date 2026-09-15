// v3 / Logotype. ZOMBIE in the ink, BREAKOUT in the tint, so the logotype
// carries the app's one accent. Scales from a single custom property.

import { el } from '../el.ts';

export function logotype(size = 54): HTMLElement {
  return el('div', { class: 'k-logo', style: `--logo: ${size}px` },
    el('div', { class: 'k-logo__a', text: 'ZOMBIE' }),
    el('div', { class: 'k-logo__b', text: 'BREAKOUT' }),
  );
}
