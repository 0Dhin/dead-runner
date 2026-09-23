// v3 / Deck — a row of big cards, one centred at a time (2026-09-23).
//
// Tonight's place picker. A SHELF browses: tiles start-aligned, a flick
// goes as far as it goes, and nothing is chosen by where the row stops. A
// DECK chooses: one card fills the middle with its neighbours peeking in at
// either edge, a flick moves exactly one card (`scroll-snap-stop`), and the
// card that comes to rest in the middle is the answer (`onSettle`). That is
// why it is its own component and not a shelf variant — the whole point of
// the row changed.
//
// WHERE IT COMES TO REST, NOT WHERE IT IS PASSING. A swipe reports once,
// when the scroll has settled (`scrollend`, or a short quiet where the
// browser has no such event), so a card flicked past is never chosen on
// the way. A tap on a card that is not in the middle brings it there
// instead of pressing it — the card's own action is for the card you are
// looking at — and so does a dot, an arrow, an arrow key, or focus. And
// focus follows it back: however a card came to the middle, a keyboard's
// focus inside the deck moves onto it, so the focus ring is never left on
// a neighbour that slid off to the edge.
//
// THE NEIGHBOURS STEP BACK on the compositor: each card scales and dims
// over its own view timeline (`kit.css`), so nothing here runs per scroll
// frame. Where scroll-driven animation is not supported the cards simply
// stay full size, which is the deck working and not the deck broken.

import { clamp } from '../../math.ts';
import { el, svg } from '../el.ts';

const CHEVRON = '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
/** how long the row must be quiet before a scroll counts as settled, where
 *  the browser has no `scrollend` — a smooth snap takes 250–350 ms and
 *  fires scroll events all the way, so this is a gap, not a duration */
const QUIET = 140;

export interface DeckOpts {
  cards: HTMLElement[];
  /** one per card: what the dots and the arrows call it */
  names: string[];
  /** the card in the middle when the deck first appears — placed there,
   *  never scrolled to */
  start: number;
  /** what the list is, for a screen reader */
  label: string;
  /** a card came to rest in the middle */
  onSettle?: (i: number) => void;
  /** ONE CARD AND NO MOTION: the deck holds still, with no dots and no
   *  arrows — a night under way, which cannot be swapped for another */
  still?: boolean;
}

export interface Deck {
  el: HTMLElement;
  /** bring card `i` to the middle, as a swipe would */
  go(i: number): void;
}

export function deck(o: DeckOpts): Deck {
  const row = el('div', { class: 'k-deck__row', role: 'list', 'aria-label': o.label });
  for (const card of o.cards) {
    card.classList.add('k-deck__card');
    // a card with no action of its own is still somewhere a keyboard can
    // stand, or the arrow keys would stop dead in front of it
    if (!card.querySelector('button')) card.tabIndex = -1;
    row.append(card);
  }
  /** where the keyboard stands on card `i`: its own button, or the card */
  const focusable = (i: number): HTMLElement => o.cards[i].querySelector('button') ?? o.cards[i];
  /** the card holding focus, if focus is anywhere inside one */
  const focusedCard = (): number => {
    const card = document.activeElement?.closest('.k-deck__card');
    return card ? o.cards.indexOf(card as HTMLElement) : -1;
  };
  const dots = el('div', { class: 'k-deck__dots' });
  const dotEls = o.names.map((name, i) => el('button', {
    class: 'k-deck__dot', type: 'button', 'aria-label': name,
    onclick: () => go(i),
  }));
  dots.append(...dotEls);
  const prev = el('button', { class: 'k-deck__arrow k-deck__arrow--prev', type: 'button', 'aria-label': 'Previous', tabindex: -1, onclick: () => go(current - 1) }, svg(20, CHEVRON));
  const next = el('button', { class: 'k-deck__arrow k-deck__arrow--next', type: 'button', 'aria-label': 'Next', tabindex: -1, onclick: () => go(current + 1) }, svg(20, CHEVRON));
  const wrap = el('div', `k-deck${o.still ? ' is-still' : ''}`, row, o.still ? null : prev, o.still ? null : next, o.still ? null : dots);

  const n = o.cards.length;
  let current = clamp(o.start, 0, n - 1);
  let reported = current;
  let placed = false;

  const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** the scroll that puts card `i`'s centre on the row's */
  const target = (i: number): number => {
    const c = o.cards[i];
    return c.offsetLeft + c.offsetWidth / 2 - row.clientWidth / 2;
  };
  /** the card whose centre is nearest the row's middle at a given scroll */
  const nearestTo = (left: number): number => {
    const mid = left + row.clientWidth / 2;
    let best = 0;
    let gap = Infinity;
    o.cards.forEach((c, i) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < gap) { gap = d; best = i; }
    });
    return best;
  };
  const nearest = (): number => nearestTo(row.scrollLeft);
  const mark = (i: number): void => {
    current = i;
    dotEls.forEach((d, j) => d.toggleAttribute('aria-current', j === i));
    o.cards.forEach((c, j) => c.classList.toggle('is-centre', j === i));
    wrap.classList.toggle('is-start', i === 0);
    wrap.classList.toggle('is-end', i === n - 1);
  };
  function go(i: number): void {
    if (o.still) return;
    row.scrollTo({ left: target(clamp(i, 0, n - 1)), behavior: reduced() ? 'auto' : 'smooth' });
  }
  // ONE CARD A GESTURE. `scroll-snap-stop` says so, and a hard enough flick
  // still carried the row two cards in Chromium (measured: a 300 px fling in
  // 40 ms went from the Street to the card past the Park). So the card a
  // finger landed on is remembered, and a gesture that comes to rest more
  // than one card from it is walked back to the neighbour it was reaching
  // for — before anything is reported, so the card skated past is never
  // chosen on the way.
  let grab = -1;
  const settle = (): void => {
    const i = nearest();
    if (grab >= 0 && Math.abs(i - grab) > 1) {
      const to = grab + Math.sign(i - grab);
      grab = -1;
      go(to);
      return;
    }
    grab = -1;
    mark(i);
    // FOCUS FOLLOWS THE CARD IN THE MIDDLE. A wheel, a trackpad or a dot
    // moving the deck under a focused card left the focus ring on the
    // neighbour it slid off to: a sliver of orange at the deck's edge
    // (2026-09-23). A ring that was not showing stays hidden, since focus
    // moved by script keeps the last focus's visibility.
    const held = focusedCard();
    if (held >= 0 && held !== i) focusable(i).focus({ preventScroll: true });
    if (i !== reported) {
      reported = i;
      o.onSettle?.(i);
    }
  };

  // PLACED, NOT SCROLLED, on the first layout: the deck arrives with its
  // card already in the middle. A ResizeObserver rather than a frame after
  // mounting, because the screen is built before it is in the document and
  // nothing has a width until it is. It re-centres on a real resize too — a
  // phone turned, a window dragged — since every offset just moved.
  let width = 0;
  new ResizeObserver(() => {
    if (row.clientWidth === 0 || row.clientWidth === width) return;
    width = row.clientWidth;
    row.scrollLeft = target(placed ? current : o.start);
    placed = true;
    mark(current);
  }).observe(row);
  mark(current);

  let quiet = 0;
  const ends = 'onscrollend' in window;
  if (ends) row.addEventListener('scrollend', settle);
  row.addEventListener('scroll', () => {
    // the dots follow the finger; the choice waits for the rest
    const i = nearest();
    if (i !== current) mark(i);
    if (!ends) {
      clearTimeout(quiet);
      quiet = window.setTimeout(settle, QUIET);
    }
  }, { passive: true });

  // the click that ends a mouse DRAG is nobody's: registered first, so it
  // stops the listener below as well as the card's own button
  let swallow = false;
  row.addEventListener('click', (e) => {
    if (!swallow) return;
    swallow = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  // A TAP ON A NEIGHBOUR BRINGS IT IN rather than pressing it: caught on the
  // way down, before the card's own button hears it
  row.addEventListener('click', (e) => {
    const card = (e.target as Element).closest('.k-deck__card');
    const i = card ? o.cards.indexOf(card as HTMLElement) : -1;
    if (i < 0 || i === current) return;
    e.stopPropagation();
    e.preventDefault();
    go(i);
  }, true);
  // …and so does focus, and the arrow keys: selection follows focus, the
  // way a tab list's does
  row.addEventListener('focusin', () => {
    const i = focusedCard();
    if (i >= 0 && i !== current) go(i);
  });
  wrap.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const to = clamp(current + (e.key === 'ArrowRight' ? 1 : -1), 0, n - 1);
    go(to);
    focusable(to).focus({ preventScroll: true });
  });

  // DRAG, for a mouse, as the shelf does: snap off while the hand is on it,
  // and a release settles on the nearest card. A short, still press is a
  // click and reaches the card; the click after a claimed drag is swallowed.
  const SLOP = 6;
  let dragging = false;
  let claimed = false;
  let x0 = 0;
  let left0 = 0;
  row.addEventListener('pointerdown', (e) => {
    // a finger or a pen: remember where the gesture began (above)
    if (e.pointerType !== 'mouse') {
      grab = current;
      return;
    }
    if (o.still || e.button !== 0) return;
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
    // a drag past a third of a card is a decision to go there
    const moved = (left0 - row.scrollLeft) / (o.cards[0]?.offsetWidth || 1);
    const from = nearestTo(left0);
    go(Math.abs(moved) > 0.33 ? from - Math.sign(moved) : from);
  };
  row.addEventListener('pointerup', drop);
  row.addEventListener('pointercancel', drop);

  return { el: wrap, go };
}
