// v3 / Tab bar — a capsule of glass that FLOATS over the page (2026-09-23).
//
// The three doors on Home became four tabs, so Collection and Contracts are
// one tap from every between-night screen. There is NO tab bar inside a run:
// nothing may compete with the ball.
//
// IT FLOATS. It was a full-width slab across the foot of the screen — the
// stock bar, and the flattest thing in the app once Tonight became a deck of
// photographs. A capsule inset from the edges and lifted over the home
// indicator's strip (`--tabbar-lift`) is where the platform itself went, and
// it suits this game in particular: every tab's ground is the live street
// under a scrim, and a capsule lets it show at the sides where a slab hid
// it. Content still scrolls UNDER it, and a short dark fade behind it (the
// `.k-tabs` band, full bleed and never hit-tested) keeps text passing under
// the capsule from reading in the gap below it.
//
// THE CHOSEN TAB SITS IN A LENS — a soft pill of lighter glass behind its
// glyph and label — and a glyph is drawn in OUTLINE until it is chosen and
// FILLED once it is, the platform's own convention. Colour alone said which
// tab you were on, at 32 % white for the others, which is also below the
// contrast a label needs. Between two tabs the lens SLIDES (a view
// transition, below), while the pages themselves swap without animation — a
// tab is a place you are already in, and the shell's rule stands.
//
// THE GLYPHS ARE THIS GAME'S: a crescent moon with a star in its bite for
// Tonight (a plain dot, before); the bearer's shield for the Collection (the
// app grid, before — the one object every player knows); a clipboard with a
// tick for the Contracts (three left-aligned bars, which read as "align
// text"); and the sliders for Settings, which already said what they were.
// Drawn at 24 in a 24 box: outlines at 1.8, filled shapes whole, the tick
// cut OUT of the filled clipboard (`evenodd`) so the fill still says tick.

import { el, svg } from '../el.ts';

export type TabId = 'tonight' | 'collection' | 'contracts' | 'settings';

const LINE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const MOON = 'M20.5 13.2A8.6 8.6 0 1 1 10.8 3.5a6.7 6.7 0 0 0 9.7 9.7z';
const STAR = '<path d="M17.6 3.1l.62 1.38 1.38.62-1.38.62-.62 1.38-.62-1.38-1.38-.62 1.38-.62z" fill="currentColor"/>';
const SHIELD = 'M12 2.6 19.8 5.4v6.3c0 4.7-3.2 8.1-7.8 9.8-4.6-1.7-7.8-5.1-7.8-9.8V5.4z';

const TABS: { id: TabId; label: string; line: string; fill: string }[] = [
  {
    id: 'tonight', label: 'Tonight',
    line: `<path d="${MOON}" ${LINE}/>${STAR}`,
    fill: `<path d="${MOON}" fill="currentColor"/>${STAR}`,
  },
  {
    id: 'collection', label: 'Collection',
    line: `<path d="${SHIELD}" ${LINE}/><path d="M12 7v9.4" ${LINE}/>`,
    fill: `<path d="${SHIELD}" fill="currentColor"/>`,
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

/** THE LENS SLIDES, the page does not. The bar is drawn afresh with every
 *  tab (each screen declares its own), so there is no element to move; a
 *  view transition captures the lens where it was and where it lands and
 *  animates between the two, with the root's own cross-fade switched off
 *  (`kit.css`) so the pages swap as they always have. Where the browser has
 *  no view transitions, or motion is reduced, the lens simply lands.
 *
 *  A TRANSITION THAT IS SKIPPED STILL SWAPS THE PAGE, AND MUST NOT KILL THE
 *  GAME (2026-09-23): a hidden document (the app going to the background
 *  under the tap) skips it, the update still runs, and `ready` REJECTS —
 *  which the error traps took for a crash and put up the fatal screen over
 *  a working app. So a hidden page swaps without one, and the promises that
 *  say how the ANIMATION went are answered — never `updateCallbackDone`,
 *  which rejects only when the swap itself threw, and that is a real error. */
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

/** `dots` are the tabs with something WAITING on them — a contract done
 *  and not yet taken (2026-09-21). One dot in the tint at the glyph's
 *  shoulder, no number: the tab is the count. */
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
          // the tab you are on still answers: from a page pushed over it, a
          // tap is the way back to its top (`showTab` unwinds the stack)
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
