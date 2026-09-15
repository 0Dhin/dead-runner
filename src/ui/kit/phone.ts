// v3 / Status bar and Home indicator — 393 × 54 and the 34 below it.
//
// MOCK ONLY. On a real phone both of these are the OS's, and the shell
// reserves `env(safe-area-inset-*)` for them instead of drawing anything.
// They exist so the kit page and a screenshot can be held against the Figma
// frames, which include them.

import { el, svg } from '../el.ts';

export function statusBar(time = '9:41'): HTMLElement {
  return el('div', 'k-status',
    el('div', { class: 'k-status__time t-subhead-sb', text: time }),
    el('div', 'k-status__icons',
      svg(18, '<rect x="2" y="14" width="3" height="5" rx="1" fill="currentColor"/><rect x="7" y="11" width="3" height="8" rx="1" fill="currentColor"/><rect x="12" y="8" width="3" height="11" rx="1" fill="currentColor"/><rect x="17" y="5" width="3" height="14" rx="1" fill="currentColor"/>'),
      svg(18, '<path d="M12 18.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2M5 11a10 10 0 0 1 14 0l-1.7 1.7a7.6 7.6 0 0 0-10.6 0Zm3.2 3.2a5.4 5.4 0 0 1 7.6 0l-1.7 1.7a3 3 0 0 0-4.2 0Z" fill="currentColor"/>'),
      svg(26, '<rect x="1.5" y="7" width="19" height="11" rx="3" stroke="currentColor" stroke-width="1.2" fill="none" opacity="0.5"/><rect x="3" y="8.5" width="16" height="8" rx="1.8" fill="currentColor"/><rect x="21.5" y="10.5" width="1.6" height="4" rx="0.8" fill="currentColor" opacity="0.5"/>'),
    ),
  );
}

export function homeIndicator(): HTMLElement {
  return el('div', 'k-home', el('div', 'k-home__bar'));
}
