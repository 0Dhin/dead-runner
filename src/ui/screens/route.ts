// The route, drawn once: the field the map (W5) lays a night out in, and the
// itinerary a place's page (W19) draws (docs/screens/map.md). Placed by
// arithmetic, not measured off the DOM. The nodes and the roads' SVG share
// ONE coordinate system — a node's x is a percentage of the field, which is
// the roads' viewBox, and the SVG stretches — or they agree at one width only.
// Callers hand in the state; the geometry lives here, so a road always stops
// at the edge of the circle it runs to.

import { CONFIG } from '../../config.ts';
import { el } from '../el.ts';
import { mapNode, nodeSize, type NodeState } from '../kit/index.ts';
import type { Night, NightNode } from '../../meta/night.ts';
import './route.css';

/** the field the nodes are placed in, and the roads' viewBox width. Only ever
 *  a ratio: the drawing stretches to its width. */
export const FIELD = 361;

/** the Node component's radius at a gift's size, and the air a road leaves
 *  around one */
const NODE_R = 26;
const GAP = 5;

/** a forked layer's two roads, as a fraction of the field — wide, or the
 *  roads out of Start run through its label */
const LANES = [0.26, 0.74];

/** how far a lone board between Start and Dawn swings off the middle, turn
 *  and turn about, so the road winds rather than running down a ruler */
const WIND = 0.08;

/** how far down its layer a road runs straight before it turns: a road
 *  leaves a node from its foot and comes into the next from above */
const BEND = 0.45;

/** how a node is drawn: how big, which state, and whether it stands up out
 *  of the field as something that can be tapped (the map's roads out) */
export interface RouteSpot { scale: number; state: NodeState; live: boolean }

/** a road's own state: the tint (walked), the brightest neutral (a road out
 *  of where you stand), or plain. `arrived` is the walked road into where
 *  you stand, drawn in as the map arrives. */
export type RoadState = 'on' | 'arrived' | 'live' | '';

/** what a level has earned, worn on its token: cleared by hand, and the
 *  nights that ended there */
export interface RouteMarks { cleared: boolean; ended: number }

export interface RouteOpts {
  /** the pitch between layers, and the room at the ends: what a node and its
   *  caption need to be contained, not just the circles */
  row: number;
  top: number;
  bottom?: number;
  spot(node: NightNode): RouteSpot;
  road(from: NightNode, to: NightNode): RoadState;
  /** the caption a node carries, if any; a labelled special says its name
   *  under it */
  label(node: NightNode): string | undefined;
  /** a node whose caption sits above it (the map, where you stand at a fork:
   *  below would sit in the V of the two roads) */
  over?(node: NightNode): boolean;
  /** a tap on the node, for one that can be tapped */
  tap?(node: NightNode): (() => void) | undefined;
  /** the marks a level wears (a place's page) */
  marks?(node: NightNode): RouteMarks;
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

/** Where each node stands across the field, as a fraction: a fork's two
 *  roads in their lanes, Start and Dawn in the middle, and every lone board
 *  between them off to one side and then the other. The night's seed picks
 *  the side the first one takes, so two places wind differently. */
function across(night: Night): Map<number, number> {
  const xs = new Map<number, number>();
  const last = night.layers.length - 1;
  let turn = night.seed & 1;
  night.layers.forEach((ids, d) => {
    if (ids.length > 1) { for (const id of ids) xs.set(id, LANES[night.nodes[id].lane]); return; }
    xs.set(ids[0], d === 0 || d === last ? 0.5 : 0.5 + (turn++ % 2 ? WIND : -WIND));
  });
  return xs;
}

/** …the same x, as the percentage a DOM node is positioned by */
const pct = (x: number): string => `${((x / FIELD) * 100).toFixed(3)}%`;

interface Spot { x: number; y: number; r: number; spot: RouteSpot }

/** Every node of a layer leads to every node of the next, as a curve that
 *  leaves from the foot of one circle and comes down into the top of the
 *  next. Vertical at both ends, so the stretch that fits the SVG to its
 *  width never moves where a road meets its circle. Two strokes each: the
 *  road's bed, and its line. */
function roads(night: Night, spots: Map<number, Spot>, height: number, o: RouteOpts): SVGSVGElement {
  const beds: string[] = [];
  const lines: string[] = [];
  night.layers.forEach((layer, d) => {
    if (d + 1 >= night.layers.length) return;
    for (const fromId of layer) {
      for (const toId of night.layers[d + 1]) {
        const a = spots.get(fromId)!;
        const b = spots.get(toId)!;
        const y1 = a.y + a.r + GAP;
        const y2 = b.y - b.r - GAP;
        const k = (y2 - y1) * BEND;
        const path = `M${a.x.toFixed(1)} ${y1.toFixed(1)}C${a.x.toFixed(1)} ${(y1 + k).toFixed(1)} ${b.x.toFixed(1)} ${(y2 - k).toFixed(1)} ${b.x.toFixed(1)} ${y2.toFixed(1)}`;
        const state = o.road(night.nodes[fromId], night.nodes[toId]);
        // the road into the hard road is dashed
        const cls = [state, night.nodes[toId].hard ? 'hard' : ''].filter(Boolean).join(' ');
        beds.push(`<path d="${path}" class="rt-bed ${cls}"/>`);
        lines.push(`<path d="${path}" class="rt-line ${cls}" pathLength="1"/>`);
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
  s.innerHTML = beds.join('') + lines.join('');
  return s;
}

/** the marks on a token: a check for a level cleared by hand, and the
 *  nights that ended on it */
function markEls(m: RouteMarks | undefined): HTMLElement[] {
  if (!m) return [];
  const out: HTMLElement[] = [];
  if (m.cleared) out.push(el('span', { class: 'rt-done', role: 'img', 'aria-label': 'cleared' }));
  if (m.ended > 0) out.push(el('span', { class: 'rt-ended t-caption', role: 'img', text: String(m.ended), 'aria-label': `${m.ended} ended here` }));
  return out;
}

/** The night as a drawing: the roads as an SVG under kit Nodes placed by
 *  percentage, each caption out of flow so the centring is the circle's (the
 *  kit's wrapper is circle and caption). */
export function routeField(night: Night, o: RouteOpts): Route {
  const height = o.top + (night.layers.length - 1) * o.row + (o.bottom ?? o.top);
  const xs = across(night);
  const spots = new Map<number, Spot>();
  for (const layer of night.layers) {
    for (const id of layer) {
      const node = night.nodes[id];
      const spot = o.spot(node);
      spots.set(id, { x: FIELD * xs.get(id)!, y: o.top + node.depth * o.row, r: NODE_R * nodeSize(node.type) * spot.scale, spot });
    }
  }

  const field = el('div', { class: `rt-field${o.cls ? ` ${o.cls}` : ''}`, style: `--rt-h: ${height}px` }, roads(night, spots, height, o));
  for (const [id, p] of spots) {
    const node = night.nodes[id];
    const { spot } = p;
    const label = o.label(node);
    const fanning = o.over?.(node) ?? false;
    const token = mapNode(node.type, spot.state, label, node.hard);
    // a labelled special names itself under its label; one unlabelled wears
    // a mark that says "look", and the preview says which
    const special = node.special ? CONFIG.specials[node.special].name : null;
    if (label && special) token.querySelector('.k-node__label')?.append(el('span', { class: 'rt-special', text: special }));
    // the token wears its own state; the wrapper only what the field draws
    // round it
    const dot = el('div', {
      class: `rt-at${spot.live ? ' rt-at--live' : ''}${fanning ? ' rt-at--over' : ''}${node.hard ? ' rt-at--hard' : ''}`,
      style: `left: ${pct(p.x)}; top: ${p.y}px; --s: ${spot.scale.toFixed(3)}; --d: ${node.depth}`,
    }, token, ...markEls(o.marks?.(node)));
    if (special && !label) dot.append(el('span', { class: 'rt-mark', 'aria-hidden': true }));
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
