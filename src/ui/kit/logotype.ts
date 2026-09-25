// v3 / Logotype: ZOMBIE in the ink, BREAKOUT in the tint. A drawing, not text
// — Inter Black's outlines laid out by `npm run logo` (`wordmark.ts`), the
// same picture on every device — read as "Zombie Breakout" by a screen
// reader. `size` is a cap: the mark shrinks to its column
// (`.k-logo__mark`'s `max-width`). `eyes` seats the horde's eyes in the O's
// counter, placed by the generator.

import { WORDMARK } from './wordmark.ts';

export interface LogoOpts {
  /** the watching O */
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
    // The glow is an SVG filter in the drawing's own units: a CSS drop-shadow
    // inside a scaled SVG is user units in one engine and pixels in another.
    // An id per mark, since two marks on one page would share one.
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
