// v3 / Row and the grouped list it lives in — Kind = Navigation · Value ·
// Toggle · Plain, 361 × 63 (× 81 with a subtitle).
//
// Apple's grouped inset list, which is most of this app: a 17 pt title, a
// secondary detail on the right, a chevron on anything that opens, separators
// inset to the TEXT column, a section header above and a footnote below that
// explains. A locked row keeps its place at 70 % with the detail in
// tertiary — visible, not shouting.

import { el } from '../el.ts';
import type { Tone } from './chip.ts';
import { toggle } from './toggle.ts';

export type RowKind = 'navigation' | 'value' | 'toggle' | 'plain';

export interface RowOpts {
  title: string;
  subtitle?: string | undefined;
  /** the right-hand value. On a Navigation row it sits before the chevron.
   *  A Node rather than a string when the value is drawn — a meter, a row of
   *  pips — which is the same courtesy `icon` already extends to the leading
   *  slot, not a new variant. */
  detail?: string | Node | undefined;
  detailTone?: Tone | undefined;
  /** the leading slot: a glyph, a dot, a thumbnail */
  icon?: Node | undefined;
  /** …or a PLACE on a list (the standings): a number in the leading slot,
   *  gold for the top three */
  rank?: number | undefined;
  /** …and the player's OWN place on it: the row lifted in the tint's soft
   *  fill, so it is found at a glance in a column of names */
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

  // A whole row is the tap target on iOS, so ANY row with an action is a
  // button — being tappable and having a chevron are two different things,
  // and tying them together put a chevron on every picker that selects
  // rather than opens. `navigation` is what the chevron means.
  const tag = o.onTap ? 'button' : 'div';
  const node = el(tag, {
    class: `k-row k-row--${kind}${o.dim ? ' k-row--dim' : ''}${o.rank !== undefined ? ' k-row--ranked' : ''}${o.mine ? ' k-row--mine' : ''}`,
    ...(tag === 'button' ? { type: 'button', onclick: () => o.onTap!() } : {}),
  }) as HTMLElement;
  if (o.rank !== undefined) {
    node.append(el('div', { class: `k-row__rank${o.rank <= 3 ? ' k-row__rank--top' : ''} t-body`, text: String(o.rank) }));
    node.style.setProperty('--sep-left', 'calc(var(--inset) * 2 + 28px)');
  } else if (o.icon) {
    node.append(el('div', 'k-row__icon', o.icon));
    // the separator stops at the text column, not at the row's edge
    node.style.setProperty('--sep-left', 'calc(var(--inset) * 2 + 28px)');
  }
  node.append(text, tail);
  return node;
}

/** PLACES SKIPPED on a ranked list — the top, then a gap, then yours: a
 *  short row of an ellipsis rather than a whole row that says nothing */
export function rowGap(): HTMLElement {
  return el('div', { class: 'k-row k-row--gap t-footnote', 'aria-hidden': 'true', text: '⋯' });
}

/** the rounded group a list of rows sits in — `bg/card`, radius 12, no border
 *  (v3 has no outlined cards anywhere) */
export function group(...rows: (Node | null | false)[]): HTMLDivElement {
  const g = el('div', 'k-group');
  for (const r of rows) if (r) g.append(r);
  return g;
}

/** the footnote UNDER a group, which is where an explanation belongs */
export function footnote(text: string): HTMLParagraphElement {
  return el('p', { class: 'k-footnote t-footnote', text });
}
