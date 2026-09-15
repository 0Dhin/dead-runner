// v3 / Segmented — 361 × 32, up to three segments. Used for a place's hour
// bands, where a band the place cannot open at is SHOWN and disabled, never
// hidden: the player has to be able to learn the place's shape.

import { el } from '../el.ts';

export interface SegmentedOpts {
  labels: string[];
  selected?: number;
  /** indices that are shown greyed and cannot be picked */
  disabled?: number[];
  onPick?: (i: number) => void;
}

export function segmented(o: SegmentedOpts): HTMLDivElement {
  const off = new Set(o.disabled ?? []);
  const wrap = el('div', { class: 'k-seg', role: 'tablist' });
  o.labels.forEach((label, i) => {
    const seg = el('button', {
      class: 'k-seg__item t-footnote-sb',
      type: 'button',
      role: 'tab',
      text: label,
      'aria-selected': String(i === (o.selected ?? 0)),
      disabled: off.has(i),
      onclick: () => { select(wrap, i); o.onPick?.(i); },
    });
    wrap.append(seg);
  });
  return wrap;
}

/** the component's own machinery, not the kit's vocabulary */
function select(wrap: HTMLElement, i: number): void {
  const items = wrap.querySelectorAll('.k-seg__item');
  items.forEach((s, j) => s.setAttribute('aria-selected', String(i === j)));
}
