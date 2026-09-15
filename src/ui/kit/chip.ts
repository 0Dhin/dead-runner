// v3 / Chip — Tone = Tint · Neutral · State · Danger · Gold · Perk.
//
// A chip is a LABEL, never a border. Rarity is a chip and a dot; it never
// becomes a bigger card or an outline — Apple would say the same card, a
// different label. At most one chip per row.

import { el } from '../el.ts';

export type Tone = 'tint' | 'neutral' | 'state' | 'danger' | 'gold' | 'perk';

export function chip(text: string, tone: Tone = 'neutral'): HTMLSpanElement {
  return el('span', { class: `k-chip k-chip--${tone} t-caption`, text });
}
