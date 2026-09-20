// v3 / Logotype. ZOMBIE in the ink, BREAKOUT in the tint, so the logotype
// carries the app's one accent. Scales from a single custom property — and
// since 2026-09-20 that property is a CAP rather than a size: the mark is
// sized to the column it stands in and takes `size` only where there is room
// for it (`.k-logo` in kit.css has the measurements).

import { el } from '../el.ts';

export function logotype(size = 54): HTMLElement {
  return el('div', { class: 'k-logo', style: `--logo: ${size}px` },
    el('div', { class: 'k-logo__a', text: 'ZOMBIE' }),
    el('div', { class: 'k-logo__b', text: 'BREAKOUT' }),
  );
}
