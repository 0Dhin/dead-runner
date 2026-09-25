// v3 / Tab bar — a capsule of glass floating over the page
// (docs/systems/shell-and-kit.md). Never inside a run: nothing may compete
// with the ball. Content scrolls under it; the full-bleed `.k-tabs` band is a
// dark fade that is never hit-tested. The chosen tab sits in a lens that
// slides between tabs, its glyph filled (the others outlined), while the
// pages swap with no animation. Glyphs at 24 in a 24 box, outlines at 1.8.

import { el, svg } from '../el.ts';

export type TabId = 'tonight' | 'camp' | 'contracts' | 'settings';

const LINE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const MOON = 'M20.5 13.2A8.6 8.6 0 1 1 10.8 3.5a6.7 6.7 0 0 0 9.7 9.7z';
const STAR = '<path d="M17.6 3.1l.62 1.38 1.38.62-1.38.62-.62 1.38-.62-1.38-1.38-.62 1.38-.62z" fill="currentColor"/>';
/** a ridge tent pitched on the ground, its poles crossed over the peak */
const TENT = 'M3.9 20.3 12 5.6l8.1 14.7';
const POLES = 'M12 5.6 10.2 2.9M12 5.6l1.8-2.7';

const TABS: { id: TabId; label: string; line: string; fill: string }[] = [
  {
    id: 'tonight', label: 'Tonight',
    line: `<path d="${MOON}" ${LINE}/>${STAR}`,
    fill: `<path d="${MOON}" fill="currentColor"/>${STAR}`,
  },
  {
    id: 'camp', label: 'Camp',
    line: `<path d="${TENT}M2.6 20.3h18.8M9.3 20.3l2.7-5.5 2.7 5.5" ${LINE}/><path d="${POLES}" ${LINE}/>`,
    // the door is a hole in the canvas
    fill: '<path fill="currentColor" fill-rule="evenodd" d="M12 4.3 21.4 21.2H2.6zM12 13.9 8.8 21.2h6.4z"/>'
      + `<path d="${POLES}" ${LINE}/>`,
  },
  {
    id: 'contracts', label: 'Contracts',
    line: `<path d="M8 4.6H6.6a2 2 0 0 0-2 2v12.9a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2V6.6a2 2 0 0 0-2-2H16" ${LINE}/>`
      + `<rect x="8.4" y="2.6" width="7.2" height="3.8" rx="1.2" ${LINE}/><path d="M8.6 13.6l2.4 2.4 4.6-5" ${LINE}/>`,
    // the board goes round the clip with a gap, and the tick is a hole
    fill: '<path fill="currentColor" fill-rule="evenodd" d="M6.5 4.5H8v1.3a1.4 1.4 0 0 0 1.4 1.4h5.2A1.4 1.4 0 0 0 16 5.8V4.5h1.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM7.3 13.9l1.25-1.25 2.4 2.4 4.4-4.75 1.3 1.2-5.65 6.1z"/>'
      + '<rect x="8.9" y="2.5" width="6.2" height="3.8" rx="1.1" fill="currentColor"/>',
  },
  {
    // sliders, not a gear: a gear at this size is a blurry flower
    id: 'settings', label: 'Settings',
    line: `<path d="M3.2 6.3h3.5M11.3 6.3h9.5M3.2 12h10M17.8 12h3M3.2 17.7h2M9.8 17.7h11" ${LINE}/>`
      + `<circle cx="9" cy="6.3" r="2.3" ${LINE}/><circle cx="15.5" cy="12" r="2.3" ${LINE}/><circle cx="7.5" cy="17.7" r="2.3" ${LINE}/>`,
    fill: '<rect x="3" y="5.2" width="18" height="2.2" rx="1.1" fill="currentColor"/><circle cx="9" cy="6.3" r="2.8" fill="currentColor"/>'
      + '<rect x="3" y="10.9" width="18" height="2.2" rx="1.1" fill="currentColor"/><circle cx="15.5" cy="12" r="2.8" fill="currentColor"/>'
      + '<rect x="3" y="16.6" width="18" height="2.2" rx="1.1" fill="currentColor"/><circle cx="7.5" cy="17.7" r="2.8" fill="currentColor"/>',
  },
];

/** The lens slides, the page does not: the bar is drawn afresh with every tab,
 *  so a view transition animates the lens between its two places, with the
 *  root's cross-fade off (`kit.css`).
 *
 *  A skipped transition must not kill the game: on a hidden document `ready`
 *  rejects, which the error traps took for a crash. So a hidden page swaps
 *  without one, and `ready`/`finished` are answered — never
 *  `updateCallbackDone`, which rejects only when the swap itself threw. */
function slide(update: () => void): void {
  if (!document.startViewTransition || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  const t = document.startViewTransition(update);
  const quiet = (): void => {};
  t.ready.catch(quiet);
  t.finished.catch(quiet);
}

/** `dots`: tabs with a contract done and not yet taken — one dot, no number */
export function tabBar(active: TabId, onPick: (id: TabId) => void, dots: TabId[] = []): HTMLElement {
  return el('nav', { class: 'k-tabs', 'aria-label': 'Main' },
    el('div', { class: 'k-tabs__bar', role: 'tablist' },
      ...TABS.map((t) => {
        const on = t.id === active;
        return el('button', {
          class: `k-tabs__item${on ? ' is-active' : ''}`,
          type: 'button',
          role: 'tab',
          'aria-selected': String(on),
          // the tab you are on still answers: from a pushed page, it unwinds
          // to the top (`showTab`)
          onclick: () => (on ? onPick(t.id) : slide(() => onPick(t.id))),
        },
          on ? el('span', { class: 'k-tabs__lens', 'aria-hidden': true }) : null,
          svg(24, on ? t.fill : t.line, { class: 'k-tabs__glyph' }),
          el('span', { class: 'k-tabs__label t-tab', text: t.label }),
          dots.includes(t.id) ? el('i', { class: 'k-tabs__dot', 'aria-label': 'something to take' }) : null,
        );
      }),
    ),
  );
}
