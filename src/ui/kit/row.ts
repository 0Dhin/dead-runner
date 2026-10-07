// v3 / Row and the grouped inset list — Navigation · Value · Toggle · Plain,
// 361 × 63 (× 81 with a subtitle). Separators inset to the text column; a
// locked row keeps its place at 70 %.

import { el } from '../el.ts';
import type { Tone } from './chip.ts';
import { toggle } from './toggle.ts';

export type RowKind = 'navigation' | 'value' | 'toggle' | 'plain';

export interface RowOpts {
  title: string;
  subtitle?: string | undefined;
  /** the right-hand value, before the chevron on a Navigation row; a Node
   *  when the value is drawn (a meter, pips) */
  detail?: string | Node | undefined;
  detailTone?: Tone | undefined;
  /** the leading slot: a glyph, a dot, a thumbnail */
  icon?: Node | undefined;
  /** …or a place on a list (the standings): a number, gold for the top three */
  rank?: number | undefined;
  /** a person's face beside their place: their picture where there is one,
   *  the first letter of their name where there is not */
  face?: Face | undefined;
  /** …and the player's own place on it, lifted in the tint's soft fill */
  mine?: boolean | undefined;
  kind?: RowKind | undefined;
  /** Toggle rows only */
  on?: boolean | undefined;
  chip?: Node | undefined;
  /** a locked or unavailable row */
  dim?: boolean | undefined;
  onTap?: (() => void) | undefined;
  onToggle?: ((on: boolean) => void) | undefined;
}

export interface Face {
  src: string | null;
  initial: string;
}

/** a face: a picture in a disc, or the initial on the fill; `size` in px */
export function face(f: Face, size = 28): HTMLElement {
  const node = el('div', { class: 'k-face', 'aria-hidden': 'true', style: `--face: ${size}px` });
  if (f.src) node.append(el('img', { class: 'k-face__img', src: f.src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }));
  else node.append(el('span', { class: 'k-face__initial t-footnote-sb', text: f.initial }));
  return node;
}

/** the first letter of a name, for a face without a picture; a hidden name
 *  shows nothing */
export function initialOf(name: string | null): string {
  const first = name ? [...name.trim()][0] ?? '' : '';
  return first ? first.toLocaleUpperCase() : '·';
}

export function row(o: RowOpts): HTMLElement {
  const kind = o.kind ?? (o.onTap ? 'navigation' : 'plain');
  const text = el('div', 'k-row__text',
    el('div', { class: 'k-row__title t-body', text: o.title }),
    o.subtitle ? el('div', { class: 'k-row__sub t-footnote', text: o.subtitle }) : null,
  );

  const tail = el('div', 'k-row__tail');
  if (o.chip) tail.append(o.chip);
  if (o.detail) {
    const d = el('div', `k-row__detail t-body${o.detailTone ? ` k-tone--${o.detailTone}` : ''}`);
    if (typeof o.detail === 'string') d.textContent = o.detail;
    else d.append(o.detail);
    tail.append(d);
  }
  if (kind === 'toggle') tail.append(toggle(o.on ?? false, o.onToggle));
  if (kind === 'navigation') tail.append(el('span', { class: 'k-row__chevron', 'aria-hidden': true }));

  // any row with an action is a button (the whole row is the target); the
  // chevron is `navigation`'s alone, since a picker selects rather than opens
  const tag = o.onTap ? 'button' : 'div';
  const node = el(tag, {
    class: `k-row k-row--${kind}${o.dim ? ' k-row--dim' : ''}${o.rank !== undefined ? ' k-row--ranked' : ''}${o.mine ? ' k-row--mine' : ''}`,
    ...(tag === 'button' ? { type: 'button', onclick: () => o.onTap!() } : {}),
  }) as HTMLElement;
  if (o.rank !== undefined) {
    node.append(el('div', { class: `k-row__rank${o.rank <= 3 ? ' k-row__rank--top' : ''} t-body`, text: String(o.rank) }));
    // the separator stops at the text column: past the rank, and the face
    node.style.setProperty('--sep-left', o.face ? 'calc(var(--inset) * 2 + 28px + 12px + 28px)' : 'calc(var(--inset) * 2 + 28px)');
    if (o.face) node.append(face(o.face));
  } else if (o.face) {
    node.append(face(o.face));
    node.style.setProperty('--sep-left', 'calc(var(--inset) * 2 + 28px)');
  } else if (o.icon) {
    node.append(el('div', 'k-row__icon', o.icon));
    // the separator stops at the text column, not at the row's edge
    node.style.setProperty('--sep-left', 'calc(var(--inset) * 2 + 28px)');
  }
  node.append(text, tail);
  return node;
}

/** places skipped on a ranked list: a short ellipsis row */
export function rowGap(): HTMLElement {
  return el('div', { class: 'k-row k-row--gap t-footnote', 'aria-hidden': 'true', text: '⋯' });
}

/** the rounded group a list of rows sits in, never outlined */
export function group(...rows: (Node | null | false)[]): HTMLDivElement {
  const g = el('div', 'k-group');
  for (const r of rows) if (r) g.append(r);
  return g;
}

/** the footnote UNDER a group, which is where an explanation belongs */
export function footnote(text: string): HTMLParagraphElement {
  return el('p', { class: 'k-footnote t-footnote', text });
}
