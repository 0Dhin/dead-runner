// v3 / Shelf — a horizontal row of Tiles: two in view and the third peeking,
// scroll-snapped. A slider on every pointer: a thumb flicks it; a mouse drags
// it, pages it on hover arrows (hidden at either end) and a wheel moves it
// sideways; a keyboard tabs through the tiles.

import { el, svg } from '../el.ts';
import { clamp } from '../../math.ts';

/** how far an arrow pages: a tile and its gutter, twice */
const PAGE_TILES = 2;

const CHEVRON = '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';

export function shelf(tiles: Node[]): HTMLElement {
  const row = el('div', { class: 'k-shelf__row', role: 'list' }, ...tiles);
  const prev = el('button', { class: 'k-shelf__arrow k-shelf__arrow--prev', type: 'button', 'aria-label': 'Earlier', tabindex: -1 }, svg(20, CHEVRON));
  const next = el('button', { class: 'k-shelf__arrow k-shelf__arrow--next', type: 'button', 'aria-label': 'Later', tabindex: -1 }, svg(20, CHEVRON));
  const wrap = el('div', 'k-shelf', row, prev, next);

  /** a tile's pitch: its width and the gutter after it */
  const pitch = (): number => {
    const first = row.firstElementChild as HTMLElement | null;
    if (!first) return 0;
    const gap = parseFloat(getComputedStyle(row).columnGap || getComputedStyle(row).gap) || 0;
    return first.getBoundingClientRect().width + gap;
  };
  const page = (dir: number): void => row.scrollBy({ left: dir * pitch() * PAGE_TILES, behavior: 'smooth' });
  prev.addEventListener('click', () => page(-1));
  next.addEventListener('click', () => page(1));

  // the arrows say where there is more: none at an end, none when it all fits
  const ends = (): void => {
    const max = row.scrollWidth - row.clientWidth;
    wrap.classList.toggle('is-start', row.scrollLeft <= 1);
    wrap.classList.toggle('is-end', row.scrollLeft >= max - 1);
    wrap.classList.toggle('is-fit', max <= 1);
  };
  row.addEventListener('scroll', ends, { passive: true });
  new ResizeObserver(ends).observe(row);
  ends();

  // a wheel moves it sideways, only while it can still move, so the page keeps
  // scrolling past a shelf at its end
  row.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // a trackpad already goes sideways
    const max = row.scrollWidth - row.clientWidth;
    const want = row.scrollLeft + e.deltaY;
    if (max <= 1 || (e.deltaY < 0 && row.scrollLeft <= 0) || (e.deltaY > 0 && row.scrollLeft >= max)) return;
    e.preventDefault();
    row.scrollLeft = clamp(want, 0, max);
  }, { passive: false });

  // Drag to scroll, for a mouse: snap off while the hand is on it, back on to
  // settle. The drag claims the pointer only past `SLOP`, and the click after
  // a claimed drag is swallowed, so a tile is never opened by letting go.
  const SLOP = 6;
  let dragging = false;
  let claimed = false;
  let swallow = false;
  let x0 = 0;
  let left0 = 0;
  row.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true;
    claimed = false;
    x0 = e.clientX;
    left0 = row.scrollLeft;
  });
  row.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - x0;
    if (!claimed) {
      if (Math.abs(dx) < SLOP) return;
      claimed = true;
      row.setPointerCapture(e.pointerId);
      wrap.classList.add('is-dragging');
    }
    row.scrollLeft = left0 - dx;
  });
  const drop = (e: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    if (!claimed) return;
    claimed = false;
    swallow = true;
    row.releasePointerCapture(e.pointerId);
    wrap.classList.remove('is-dragging');
    // settle on the nearest tile, as a flick would
    const p = pitch();
    if (p > 0) row.scrollTo({ left: Math.round(row.scrollLeft / p) * p, behavior: 'smooth' });
  };
  row.addEventListener('pointerup', drop);
  row.addEventListener('pointercancel', drop);
  row.addEventListener('click', (e) => {
    if (!swallow) return;
    swallow = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  return wrap;
}
