// v3 / Logotype. ZOMBIE in the ink, BREAKOUT in the tint, so the mark
// carries the app's one accent.
//
// IT IS A DRAWING, NOT TEXT (2026-09-23). It was typed in the platform's font
// stack, which made it a different logo on every device — SF Pro Black on an
// iPhone, Roboto on Android, Segoe on Windows, and on a Linux machine without
// any of them an Arial clone at 700 standing in for a 900 (measured). So the
// wordmark is Inter Black's outlines, laid out once by `npm run logo`
// (`scripts/logo.mjs` → `wordmark.ts`), drawn here as an inline SVG: the same
// picture everywhere, nothing to load, sharp at any size, and read out as
// "Zombie Breakout" by a screen reader.
//
// THE SIZE IS A CAP, as it was: `size` is the em the mark is set at where
// there is room for it, and it shrinks to its column where there is not
// (`.k-logo__mark`'s `max-width`) — the typed mark needed a `15.5vw` rule to
// stop BREAKOUT running out of the inset on a 375; a drawing just scales.
//
// THE O IS WATCHING (`eyes`): a pair of the horde's red eyes in the counter
// of ZOMBIE's O, blinking on their own clock — the start menu's eye field
// carried into the mark itself. Seated by the generator on the counter's
// centre, so there is nothing to measure at run time.

import { WORDMARK } from './wordmark.ts';

export interface LogoOpts {
  /** the watching O (above) */
  eyes?: boolean;
}

const NS = 'http://www.w3.org/2000/svg';
let marks = 0;

function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

export function logotype(size = 54, o: LogoOpts = {}): HTMLElement {
  const W = WORDMARK;
  const svg = node('svg', {
    class: 'k-logo__mark',
    viewBox: `0 0 ${W.width} ${W.height}`,
    role: 'img',
    'aria-label': 'Zombie Breakout',
    style: `--wm: ${(W.width / W.em).toFixed(4)}`,
  });
  svg.append(node('path', { class: 'k-logo__a', d: W.a }), node('path', { class: 'k-logo__b', d: W.b }));
  if (o.eyes) {
    // THE GLOW IS AN SVG FILTER, in the drawing's own units: a CSS
    // drop-shadow on an element inside a scaled SVG is read in user units by
    // one engine and in screen pixels by another. A tight bloom and a wide
    // faint halo under the eyes themselves, the eye field's two shadows.
    // An id per mark, since two marks on one page (the kit's) would share one
    const id = `k-logo-glow-${++marks}`;
    const filter = node('filter', { id, x: '-300%', y: '-300%', width: '700%', height: '700%' });
    filter.append(
      node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: W.eyes.r * 0.45, result: 'bloom' }),
      node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: W.eyes.r * 1.6, result: 'wide' }),
      node('feColorMatrix', { in: 'wide', type: 'matrix', values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.55 0', result: 'halo' }),
    );
    const merge = node('feMerge', {});
    for (const n of ['halo', 'bloom', 'SourceGraphic']) merge.append(node('feMergeNode', { in: n }));
    filter.append(merge);
    const defs = node('defs', {});
    defs.append(filter);
    const eyes = node('g', { class: 'k-logo__eyes', filter: `url(#${id})` });
    for (const cx of W.eyes.cx) eyes.append(node('circle', { cx, cy: W.eyes.cy, r: W.eyes.r }));
    svg.append(defs, eyes);
  }
  const wrap = document.createElement('div');
  wrap.className = 'k-logo';
  wrap.style.setProperty('--logo', `${size}px`);
  wrap.append(svg);
  return wrap;
}
