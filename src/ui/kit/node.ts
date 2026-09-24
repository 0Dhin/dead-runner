// v3 / Node — 52 × 52, Type = Start · Horde · Brutes · Cache · Shelter ·
// Nest · Dawn. The run map's circles.
//
// A type is a row here, exactly as a zombie or a ball is a row in CONFIG: a
// new kind of board on the map is a new entry in this table, never a new
// drawing path. The STATE is separate from the type — the road taken is the
// tint, which is the map's only colour.

import { el, svg } from '../el.ts';

export type NodeType = 'start' | 'horde' | 'brutes' | 'cache' | 'shelter' | 'nest' | 'dawn' | 'siege' | 'trader';
/** where the route is: behind you, under you, or still ahead */
export type NodeState = 'taken' | 'here' | 'ahead';

const NODES: Record<NodeType, { tone: string; glyph: string }> = {
  start: { tone: 'label-primary', glyph: '<circle cx="12" cy="12" r="3.6" fill="currentColor"/>' },
  horde: { tone: 'label-primary', glyph: '<circle cx="7.5" cy="13" r="2.6" fill="currentColor"/><circle cx="12" cy="10" r="2.6" fill="currentColor"/><circle cx="16.5" cy="13" r="2.6" fill="currentColor"/>' },
  brutes: { tone: 'label-primary', glyph: '<circle cx="12" cy="11" r="5.2" fill="currentColor"/><circle cx="5.6" cy="15" r="2.4" fill="currentColor"/><circle cx="18.4" cy="15" r="2.4" fill="currentColor"/>' },
  cache: { tone: 'tint', glyph: '<rect x="4.5" y="8" width="15" height="11" rx="1.8" fill="currentColor"/><rect x="3" y="5" width="18" height="4" rx="1.4" fill="currentColor" opacity="0.65"/>' },
  shelter: { tone: 'state', glyph: '<rect x="10.4" y="5" width="3.2" height="14" rx="1.6" fill="currentColor"/><rect x="5" y="10.4" width="14" height="3.2" rx="1.6" fill="currentColor"/>' },
  nest: { tone: 'danger', glyph: '<circle cx="12" cy="12" r="6.4" stroke="currentColor" stroke-width="2.4" fill="none"/>' },
  dawn: { tone: 'gold', glyph: '<circle cx="12" cy="13.5" r="5" fill="currentColor"/><rect x="3" y="18.4" width="18" height="2" rx="1" fill="currentColor" opacity="0.65"/>' },
  // THE SIEGE (2026-09-22): the one node of a board that never ends — the
  // eye in the triangle, since the place it stands for is the temple's
  // a ring: the board that comes round on itself. It was an eye in a
  // triangle until the inlays came off the temple's floor (2026-09-22)
  // THE TRADER (2026-09-24): the scrap's own hex nut, in the tint scrap
  // wears everywhere — the board where it is spent
  trader: { tone: 'tint', glyph: '<path d="M12 3.2 19.6 7.6v8.8L12 20.8 4.4 16.4V7.6Z" fill="currentColor"/><circle cx="12" cy="12" r="3.2" fill="var(--bg-card)"/>' },
  siege: { tone: 'label-primary', glyph: '<circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.3" fill="currentColor"/>' },
};

export function mapNode(type: NodeType, state: NodeState = 'ahead', label?: string): HTMLElement {
  const def = NODES[type];
  const dot = el('div', {
    class: `k-node k-node--${state}`,
    style: `--node-tone: var(--${def.tone})`,
    'aria-label': label ?? type,
  }, svg(24, def.glyph));
  return label
    ? el('div', 'k-node-wrap', dot, el('div', { class: 'k-node__label t-caption', text: label }))
    : dot;
}
