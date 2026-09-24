// v3 / Tile — 172 × 204, State = Owned · Equipped · Locked · Hidden · New.
// The collection's grid, App Store style: art first, then what it changes,
// then the price or the hint.
//
// The art area takes a CAPTURE — in production each is the ball rendered on
// the road at night, which is the difference between a shop and a collection.
// The disc is the Figma's own stand-in and goes when `shots/` can make them.

import { el, svg } from '../el.ts';
import { chip, type Tone } from './chip.ts';

export type TileState = 'owned' | 'equipped' | 'locked' | 'hidden' | 'new';

export interface TileOpts {
  name: string;
  /** one line of what it changes */
  line: string;
  state?: TileState | undefined;
  /** the bottom line: "Tap to equip", "Equipped", "400 scrap" */
  note?: string | Node | undefined;
  noteTone?: Tone | undefined;
  /** the item's own colour, for the stand-in disc */
  colour?: string | undefined;
  art?: Node | undefined;
  /** the corner chip's words where the state's own would be wrong — a ball
   *  picked for the next board is never "Equipped" (2026-09-24) */
  badge?: string | undefined;
  onTap?: (() => void) | undefined;
}

const BADGE: Partial<Record<TileState, { text: string; tone: Tone }>> = {
  equipped: { text: 'Equipped', tone: 'state' },
  new: { text: 'New', tone: 'tint' },
};

export function tile(o: TileOpts): HTMLElement {
  const state = o.state ?? 'owned';
  const own = BADGE[state];
  const badge = own && o.badge ? { ...own, text: o.badge } : own;
  const art = el('div', 'k-tile__art',
    o.art ?? (state === 'hidden'
      ? el('div', { class: 'k-tile__unknown t-title-2', text: '?' })
      : el('div', { class: 'k-tile__disc', style: o.colour ? `background:${o.colour}` : '' })),
    badge ? el('div', 'k-tile__badge', chip(badge.text, badge.tone)) : null,
    state === 'locked'
      ? svg(14, '<path d="M7 10V7a5 5 0 0 1 10 0v3h1.2a1.8 1.8 0 0 1 1.8 1.8v7.4a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 20.2v-7.4A1.8 1.8 0 0 1 5.8 10Zm2.4 0h5.2V7a2.6 2.6 0 0 0-5.2 0Z" fill="currentColor"/>', { class: 'k-tile__lock' })
      : null,
  );

  const tag = o.onTap ? 'button' : 'div';
  return el(tag, {
    class: `k-tile k-tile--${state}`,
    ...(o.onTap ? { type: 'button', onclick: () => o.onTap!() } : {}),
  },
    art,
    el('div', { class: 'k-tile__name t-subhead-sb', text: o.name }),
    el('div', { class: 'k-tile__line t-footnote', text: o.line }),
    o.note ? el('div', { class: `k-tile__note t-footnote${o.noteTone ? ` k-tone--${o.noteTone}` : ''}`, ...(typeof o.note === 'string' ? { text: o.note } : {}) }, typeof o.note === 'string' ? null : o.note) : null,
  ) as HTMLElement;
}
