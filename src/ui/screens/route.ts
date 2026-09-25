// The route, drawn once: the field the map (W5) lays a night out in, and the
// itinerary a place's page (W19) draws (docs/screens/map.md). Placed by
// arithmetic, not measured off the DOM. The nodes and the roads' SVG share
// ONE coordinate system — a node's x is a percentage of the field, which is
// the roads' viewBox, and the SVG stretches — or they agree at one width only.
// Callers hand in the state; the geometry lives here, so a road always stops
// at the edge of the circle it runs to.

import { el } from '../el.ts';
import { mapNode, type NodeState } from '../kit/index.ts';
import type { Night, NightNode } from '../../meta/night.ts';
import './route.css';

/** the field the nodes are placed in, and the roads' viewBox width. Only ever
 *  a ratio: the drawing stretches to its width. */
export const FIELD = 361;

/** the Node component's radius, and the air a road leaves around one */
const NODE_R = 26;
const GAP = 5;

/** a forked layer's two roads, as a fraction of the field — wide, or the
 *  roads out of Start run through its label */
const LANES = [0.27, 0.73];

/** how a node is drawn: how big, which state, and whether it stands up out
 *  of the field as something that can be tapped (the map's roads out) */
export interface RouteSpot { scale: number; state: NodeState; live: boolean }

/** a road's own state: the tint (walked), the brightest neutral (a road out
 *  of where you stand), or plain */
export type RoadState = 'on' | 'live' | '';

export interface RouteOpts {
  /** the pitch between layers, and the room at the ends: what a node and its
   *  caption need to be contained, not just the circles */
  row: number;
  top: number;
  bottom?: number;
  spot(node: NightNode): RouteSpot;
  road(from: NightNode, to: NightNode): RoadState;
  /** the caption a node carries, if any */
  label(node: NightNode): string | undefined;
  /** a node whose caption sits above it (the map, where you stand at a fork:
   *  below would sit in the V of the two roads) */
  over?(node: NightNode): boolean;
  /** a tap on the node, for one that can be tapped */
  tap?(node: NightNode): (() => void) | undefined;
  /** a class the field wears, for a caller's own rules */
  cls?: string;
}

export interface Route {
  field: HTMLElement;
  /** the height the drawing states for itself, in px */
  height: number;
  /** where a layer sits, in the field's own px */
  y(depth: number): number;
}

/** where a node sits: x in the FIELD's 361-wide space, y in px */
const at = (node: NightNode, wide: boolean, o: RouteOpts): { x: number; y: number } => ({
  x: FIELD * (wide ? LANES[node.lane] : 0.5),
  y: o.top + node.depth * o.row,
});

/** …the same x, as the percentage a DOM node is positioned by */
const pct = (x: number): string => `${((x / FIELD) * 100).toFixed(3)}%`;

/** Every node of a layer leads to every node of the next; each road stops at
 *  the edge of the circles it joins. */
function roads(night: Night, spots: Map<number, { x: number; y: number; scale: number }>, height: number, o: RouteOpts): SVGSVGElement {
  const lines: string[] = [];
  night.layers.forEach((layer, d) => {
    if (d + 1 >= night.layers.length) return;
    for (const fromId of layer) {
      for (const toId of night.layers[d + 1]) {
        const a = spots.get(fromId)!;
        const b = spots.get(toId)!;
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        const ra = NODE_R * a.scale + GAP;
        const rb = NODE_R * b.scale + GAP;
        const state = o.road(night.nodes[fromId], night.nodes[toId]);
        // the road into the hard road is dashed
        const cls = [state, night.nodes[toId].hard ? 'hard' : ''].filter(Boolean).join(' ');
        lines.push(`<line x1="${(a.x + ux * ra).toFixed(1)}" y1="${(a.y + uy * ra).toFixed(1)}" x2="${(b.x - ux * rb).toFixed(1)}" y2="${(b.y - uy * rb).toFixed(1)}" class="${cls}"/>`);
      }
    }
  });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'rt-roads');
  s.setAttribute('viewBox', `0 0 ${FIELD} ${height}`);
  // stretch, do not fit: the default centres the viewBox and put the roads
  // beside the nodes at every width but one
  s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = lines.join('');
  return s;
}

/** The night as a drawing: the roads as an SVG under kit Nodes placed by
 *  percentage, each caption out of flow so the centring is the circle's (the
 *  kit's wrapper is circle and caption). */
export function routeField(night: Night, o: RouteOpts): Route {
  const height = o.top + (night.layers.length - 1) * o.row + (o.bottom ?? o.top);
  const spots = new Map<number, { x: number; y: number; scale: number }>();
  for (const layer of night.layers) {
    for (const id of layer) {
      const node = night.nodes[id];
      const p = at(node, layer.length > 1, o);
      spots.set(id, { x: p.x, y: p.y, scale: o.spot(node).scale });
    }
  }

  const field = el('div', { class: `rt-field${o.cls ? ` ${o.cls}` : ''}`, style: `--rt-h: ${height}px` }, roads(night, spots, height, o));
  for (const [id, p] of spots) {
    const node = night.nodes[id];
    const spot = o.spot(node);
    const dawn = node.roads.length === 0;
    const label = o.label(node);
    const fanning = o.over?.(node) ?? false;
    const dot = el('div', {
      class: `rt-at rt-at--${spot.state}${spot.live ? ' rt-at--live' : ''}${dawn ? ' rt-at--dawn' : ''}${fanning ? ' rt-at--over' : ''}`
        + `${node.hard ? ' rt-at--hard' : ''}${node.special ? ' rt-at--special' : ''}`,
      style: `left: ${pct(p.x)}; top: ${p.y}px; --s: ${spot.scale.toFixed(3)}`,
    }, mapNode(node.type, spot.state, label));
    // a special wears a mark of its own on the node
    if (node.special) dot.append(el('span', { class: 'rt-mark', 'aria-hidden': true }));
    const tap = o.tap?.(node);
    if (tap) {
      dot.append(el('button', {
        class: 'rt-hit', type: 'button', 'aria-label': `Preview ${label ?? node.type}`,
        onclick: tap,
      }));
    }
    field.append(dot);
  }

  return { field, height, y: (depth) => o.top + depth * o.row };
}

/** The route fits the room it is given by scaling the whole drawing, never by
 *  re-pitching. Measured, since what is left is the clock's and the foot's
 *  type; the stage's `min-height: 0` is the other half, or the field stretches
 *  the stage and there is nothing to measure against. */
export function fitRoute(stage: HTMLElement, field: HTMLElement, height: number): void {
  const measure = (): void => {
    const room = stage.clientHeight;
    field.style.setProperty('--rt-k', room > 0 && room < height ? (room / height).toFixed(4) : '1');
  };
  new ResizeObserver(measure).observe(stage);
  measure();
}

/** A place's silhouette: its route as a glyph, on the field's own arithmetic.
 *  No two places share one (`test/night.test.ts`). */
export function routeMark(night: Night): SVGSVGElement {
  const W = 24;
  const H = 30;
  const top = 3;
  const row = (H - 2 * top) / Math.max(1, night.layers.length - 1);
  const lanes = [0.22, 0.78];
  const at = (n: NightNode): [number, number] => [W * (night.layers[n.depth].length > 1 ? lanes[n.lane] : 0.5), top + n.depth * row];
  const parts: string[] = [];
  night.layers.forEach((layer, d) => {
    if (d + 1 >= night.layers.length) return;
    for (const a of layer) for (const b of night.layers[d + 1]) {
      const [x1, y1] = at(night.nodes[a]);
      const [x2, y2] = at(night.nodes[b]);
      parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"${night.nodes[b].hard ? ' class="hard"' : ''}/>`);
    }
  });
  for (const n of night.nodes) {
    const [x, y] = at(n);
    const cls = n.hard ? ' class="hard"' : n.roads.length === 0 ? ' class="dawn"' : '';
    parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${n.hard || n.roads.length === 0 ? 2.4 : 2}"${cls}/>`);
  }
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'rt-mark-glyph');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.setAttribute('width', String(W));
  s.setAttribute('height', String(H));
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = parts.join('');
  return s;
}
