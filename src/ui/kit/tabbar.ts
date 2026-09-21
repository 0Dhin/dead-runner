// v3 / Tab bar — 393 × 83 (49 of bar over the home-indicator area), material.
//
// The three doors on Home became four tabs, so Collection and Contracts are
// one tap from every between-night screen. There is NO tab bar inside a run:
// nothing may compete with the ball. Content scrolls UNDER it — a third row
// of tiles disappearing beneath the material is the cue that there is more.
//
// Watch: blur costs GPU on a phone that is already drawing a horde. Ship the
// material on sheets first and measure before this one keeps it.

import { el, svg } from '../el.ts';

export type TabId = 'tonight' | 'collection' | 'contracts' | 'settings';

const TABS: { id: TabId; label: string; glyph: string }[] = [
  { id: 'tonight', label: 'Tonight', glyph: '<circle cx="12" cy="12" r="7.5" fill="currentColor"/>' },
  {
    id: 'collection', label: 'Collection',
    glyph: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" fill="currentColor"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" fill="currentColor"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" fill="currentColor"/><rect x="13" y="13" width="7.5" height="7.5" rx="2" fill="currentColor"/>',
  },
  {
    id: 'contracts', label: 'Contracts',
    glyph: '<rect x="3" y="6" width="18" height="2.4" rx="1.2" fill="currentColor"/><rect x="3" y="10.8" width="14" height="2.4" rx="1.2" fill="currentColor"/><rect x="3" y="15.6" width="10" height="2.4" rx="1.2" fill="currentColor"/>',
  },
  {
    // sliders, not a gear: the kit's glyphs are flat rectangles and dots,
    // and a gear at 26 px is a blurry flower
    id: 'settings', label: 'Settings',
    glyph: '<rect x="3" y="5.2" width="18" height="2.2" rx="1.1" fill="currentColor"/><circle cx="9" cy="6.3" r="2.7" fill="currentColor"/><rect x="3" y="10.9" width="18" height="2.2" rx="1.1" fill="currentColor"/><circle cx="15.5" cy="12" r="2.7" fill="currentColor"/><rect x="3" y="16.6" width="18" height="2.2" rx="1.1" fill="currentColor"/><circle cx="7.5" cy="17.7" r="2.7" fill="currentColor"/>',
  },
];

/** `dots` are the tabs with something WAITING on them — a contract done
 *  and not yet taken (2026-09-21). One dot in the tint at the glyph's
 *  shoulder, no number: the tab is the count. */
export function tabBar(active: TabId, onPick: (id: TabId) => void, dots: TabId[] = []): HTMLElement {
  return el('nav', { class: 'k-tabs', role: 'tablist' },
    ...TABS.map((t) => el('button', {
      class: `k-tabs__item${t.id === active ? ' is-active' : ''}`,
      type: 'button',
      role: 'tab',
      'aria-selected': String(t.id === active),
      onclick: () => onPick(t.id),
    },
      svg(26, t.glyph, { class: 'k-tabs__glyph' }),
      el('span', { class: 't-tab', text: t.label }),
      dots.includes(t.id) ? el('i', { class: 'k-tabs__dot', 'aria-label': 'something to take' }) : null,
    )),
  );
}
