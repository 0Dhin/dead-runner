// v3 / Chip — Tone = Tint · Neutral · State · Danger · Gold · Perk.
//
// A chip is a label, never a border: rarity is a chip, never a bigger card or
// an outline. At most one per row.

import { el } from '../el.ts';

export type Tone = 'tint' | 'neutral' | 'state' | 'danger' | 'gold' | 'perk';

/** `lead` goes before the words: a glyph, or something drawn that says it
 *  alone (Tonight's difficulty pips, with `text` empty) */
export function chip(text: string, tone: Tone = 'neutral', lead?: Node): HTMLSpanElement {
  return el('span', `k-chip k-chip--${tone} t-caption`, lead, text || null);
}
