// v3 / Node — the run map's tokens. A type is a row of this table, never a
// drawing path; the state is separate (the road taken is the tint). A node is
// drawn by its KIND, so a map reads at a glance: a plain fight is the smallest
// and grey, somewhere that gives is lit in its own colour, the danger is red
// and larger, and Dawn is the largest thing on it.

import { el, svg } from '../el.ts';

export type NodeType = 'start' | 'horde' | 'brutes' | 'cordon' | 'cache' | 'shelter' | 'nest' | 'dawn' | 'siege' | 'trader';
/** where the route is: behind you, under you, or still ahead */
export type NodeState = 'taken' | 'here' | 'ahead';
/** what a node is to the player: a fight, somewhere that gives, the danger,
 *  or the end of the night */
export type NodeKind = 'fight' | 'gift' | 'danger' | 'dawn';

const NODES: Record<NodeType, { tone: string; kind: NodeKind; glyph: string }> = {
  start: { tone: 'label-primary', kind: 'fight', glyph: '<circle cx="12" cy="12" r="3.6" fill="currentColor"/>' },
  horde: { tone: 'label-primary', kind: 'fight', glyph: '<circle cx="7.5" cy="13" r="2.6" fill="currentColor"/><circle cx="12" cy="10" r="2.6" fill="currentColor"/><circle cx="16.5" cy="13" r="2.6" fill="currentColor"/>' },
  brutes: { tone: 'label-primary', kind: 'fight', glyph: '<circle cx="12" cy="11" r="5.2" fill="currentColor"/><circle cx="5.6" cy="15" r="2.4" fill="currentColor"/><circle cx="18.4" cy="15" r="2.4" fill="currentColor"/>' },
  // the cordon: a shield, the wardens' slab, held up the lane
  cordon: { tone: 'label-primary', kind: 'fight', glyph: '<path d="M12 4 5.5 6.6v5.2c0 4.1 2.7 7 6.5 8.2 3.8-1.2 6.5-4.1 6.5-8.2V6.6Z" fill="currentColor"/>' },
  cache: { tone: 'tint', kind: 'gift', glyph: '<rect x="4.5" y="8" width="15" height="11" rx="1.8" fill="currentColor"/><rect x="3" y="5" width="18" height="4" rx="1.4" fill="currentColor" opacity="0.65"/>' },
  shelter: { tone: 'state', kind: 'gift', glyph: '<rect x="10.4" y="5" width="3.2" height="14" rx="1.6" fill="currentColor"/><rect x="5" y="10.4" width="14" height="3.2" rx="1.6" fill="currentColor"/>' },
  nest: { tone: 'danger', kind: 'danger', glyph: '<circle cx="12" cy="12" r="6.4" stroke="currentColor" stroke-width="2.4" fill="none"/>' },
  dawn: { tone: 'gold', kind: 'dawn', glyph: '<circle cx="12" cy="13.5" r="5" fill="currentColor"/><rect x="3" y="18.4" width="18" height="2" rx="1" fill="currentColor" opacity="0.65"/>' },
  // the trader is scrap's hex nut, in scrap's tint; the siege a ring, the
  // board that comes round on itself
  trader: { tone: 'tint', kind: 'gift', glyph: '<path d="M12 3.2 19.6 7.6v8.8L12 20.8 4.4 16.4V7.6Z" fill="currentColor"/><circle cx="12" cy="12" r="3.2" fill="var(--bg-card)"/>' },
  siege: { tone: 'label-primary', kind: 'fight', glyph: '<circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.3" fill="currentColor"/>' },
};

/** how big a kind is drawn, against a gift's 52 px */
const SIZE: Record<NodeKind, number> = { fight: 0.84, gift: 1, danger: 1.06, dawn: 1.18 };

/** a node's diameter as a fraction of 52 px: the route stops its roads at
 *  the edge of the circle, so it asks here */
export const nodeSize = (type: NodeType): number => SIZE[NODES[type].kind];

/** `hard`: the hard road's, ringed and lit red whatever it holds */
export function mapNode(type: NodeType, state: NodeState = 'ahead', label?: string, hard = false): HTMLElement {
  const def = NODES[type];
  const dot = el('div', {
    class: `k-node k-node--${def.kind} k-node--${state}${hard ? ' k-node--hard' : ''}`,
    style: `--node-tone: var(--${def.tone}); --node-k: ${SIZE[def.kind]}`,
    'aria-label': label ?? type,
  }, svg(24, def.glyph));
  return label
    ? el('div', 'k-node-wrap', dot, el('div', { class: 'k-node__label t-caption', text: label }))
    : dot;
}
