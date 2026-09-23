// v3 / Chip — Tone = Tint · Neutral · State · Danger · Gold · Perk.
//
// A chip is a LABEL, never a border. Rarity is a chip and a dot; it never
// becomes a bigger card or an outline — Apple would say the same card, a
// different label. At most one chip per row.

import { el } from '../el.ts';

export type Tone = 'tint' | 'neutral' | 'state' | 'danger' | 'gold' | 'perk';

/** `lead` goes before the words: a glyph (`k-chip__glyph` sizes an icon to
 *  the type), or something drawn that says it without any — Tonight's
 *  difficulty pips, where `text` is empty */
export function chip(text: string, tone: Tone = 'neutral', lead?: Node): HTMLSpanElement {
  return el('span', `k-chip k-chip--${tone} t-caption`, lead, text || null);
}
