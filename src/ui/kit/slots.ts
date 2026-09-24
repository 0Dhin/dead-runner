// SLOTS (2026-09-24): what a character is standing in — the shield, the
// pack, the balls packed — as a strip of slots, each a plate with a name
// under it and the empty ones a dashed ring. The character sheet's kit
// (W13) and the pack page's inventory are both this. A slot with an `onTap`
// is a button to the row's page; one without is a fact.

import { el } from '../el.ts';
import { chip, type Tone } from './chip.ts';

export interface SlotOpts {
  /** the row's art (a portrait plate, a drawn glyph) — none for an empty slot */
  art: Node | null;
  name: string;
  /** one short fact under the name: a tier, a count, a mark */
  note?: string | undefined;
  /** a chip in the plate's corner: a mark (II, III), a state */
  mark?: { text: string; tone: Tone } | undefined;
  /** an empty slot: a dashed ring, `name` says what would go there */
  empty?: boolean | undefined;
  /** a way to the row's page or its picker; none is a fact */
  onTap?: (() => void) | undefined;
}

export function slots(items: SlotOpts[]): HTMLElement {
  return el('div', { class: 'k-slots', role: 'list' }, ...items.map((o) => {
    const node = el(o.onTap ? 'button' : 'div', { class: `k-slot${o.empty ? ' k-slot--empty' : ''}`, role: 'listitem', ...(o.onTap ? { type: 'button' } : {}) },
      el('div', 'k-slot__art', o.art, o.mark ? el('span', 'k-slot__mark', chip(o.mark.text, o.mark.tone)) : null),
      el('div', { class: 'k-slot__name t-footnote', text: o.name }),
      o.note ? el('div', { class: 'k-slot__note t-footnote', text: o.note }) : null,
    );
    if (o.onTap) node.addEventListener('click', o.onTap);
    return node;
  }));
}
