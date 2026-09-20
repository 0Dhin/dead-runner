// THE ROUTE, DRAWN ONCE — the field the map (W5) lays a night out in, and
// the itinerary a place's page (W19) draws its levels as (2026-09-20).
//
// Everything here is placed by arithmetic rather than measured off the DOM:
// the route's shape is known before a pixel exists — layers of one or two —
// so the roads can be an SVG under the nodes without waiting for a layout
// pass to tell it where anything went. The two halves of the drawing are
// stated in ONE coordinate system: a node's x is a percentage of the field,
// which is also the roads' viewBox, and the SVG stretches rather than fits,
// or they agree at exactly one screen width (they did, and it was 393).
//
// The map and the page want the same drawing with different STATE — where
// you stand and the roads you can take on the map, the levels you have held
// by hand on the page — so the state is handed in as three small functions
// and the geometry is written here and nowhere else. A road has to stop at
// the edge of the circle it runs to, and it cannot do that without knowing
// how big the circle is; drawing the two from separate arithmetic is how they
// drift apart.

import { el } from '../el.ts';
import { mapNode, type NodeState } from '../kit/index.ts';
import type { Night, NightNode } from '../../meta/night.ts';
import './route.css';

/** The field the nodes are placed in — the full content width at 393, which
 *  is also the roads' viewBox width. Only ever a RATIO: the field takes
 *  whatever width it is given and the drawing stretches with it. */
export const FIELD = 361;

/** the Node component's radius, and the air a road leaves around one */
const NODE_R = 26;
const GAP = 5;

/** A forked layer puts its two roads here, as a fraction of the field. Wide
 *  rather than narrow, and that is a legibility choice: the shallower the
 *  fan, the closer a road runs to the label under the node it left, and at
 *  0.31/0.69 the two roads out of Start ran through the word "Start". */
const LANES = [0.27, 0.73];

/** how a node is drawn: how big, which state, and whether it stands up out
 *  of the field as something that can be tapped (the map's roads out) */
export interface RouteSpot { scale: number; state: NodeState; live: boolean }

/** a road's own state: the tint (walked), the brightest neutral (a road out
 *  of where you stand), or plain */
export type RoadState = 'on' | 'live' | '';

export interface RouteOpts {
  /** the pitch between layers, and the room above the first layer and below
   *  the last — what a node and its caption need to be CONTAINED, not merely
   *  the circles */
  row: number;
  top: number;
  bottom?: number;
  spot(node: NightNode): RouteSpot;
  road(from: NightNode, to: NightNode): RoadState;
  /** the caption a node carries, if any */
  label(node: NightNode): string | undefined;
  /** a node whose caption sits ABOVE it rather than below (the map: where
   *  you stand at a fork, two roads leave downward and a caption between
   *  them sits in the V they make) */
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

/** Every node of a layer leads to every node of the next, so the roads are
 *  the layers zipped together. Each one stops at the EDGE of the circles it
 *  joins rather than running centre to centre, which is what a line under
 *  every node and through every label looked like. */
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
        // the road INTO the hard road is dashed, which is the line saying
        // what the ring at its end says
        const cls = [state, night.nodes[toId].hard ? 'hard' : ''].filter(Boolean).join(' ');
        lines.push(`<line x1="${(a.x + ux * ra).toFixed(1)}" y1="${(a.y + uy * ra).toFixed(1)}" x2="${(b.x - ux * rb).toFixed(1)}" y2="${(b.y - uy * rb).toFixed(1)}" class="${cls}"/>`);
      }
    }
  });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'rt-roads');
  s.setAttribute('viewBox', `0 0 ${FIELD} ${height}`);
  // STRETCH, do not fit. The default centres the viewBox in the box it is
  // given, which is what put the roads beside the nodes at every width but
  // one. The field's height is already stated in these units, so only x ever
  // stretches, and the app's own max width keeps that within a few percent.
  s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = lines.join('');
  return s;
}

/**
 * The night as a drawing: the roads as an SVG under the nodes, every node a
 * kit Node placed by percentage and pixel, its caption out of flow so the
 * centring means what it says (the kit's wrapper is the node plus its
 * caption, and centring THAT drew a labelled node 15 px above the point its
 * roads run to).
 */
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
    // a SPECIAL wears a mark of its own on the node — the picture is about to
    // change and the preview will say how, but a player scanning the route
    // has to see that one of these levels is not like the others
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

/**
 * THE ROUTE FITS THE ROOM IT IS GIVEN, and shrinks rather than re-pitching.
 *
 * The field states its own height — the layers at the one authored pitch —
 * and a screen with less than that scales the WHOLE drawing: nodes, roads
 * and the air between them together, so nothing has to learn a second set of
 * numbers and a road still stops at the edge of the circle it runs to. The
 * alternative was a second pitch for a deep night, which is a magic number
 * per depth and still wrong on a short phone.
 *
 * It is the Park that needed it (eight layers, 644 px on the map). On a
 * 375 × 667 phone the stage has about 450, and a flex item's automatic
 * minimum is its own content — so the field simply refused to shrink and
 * pushed the Loadout row and the hint clean off the bottom of the screen,
 * with Start written through the sky clock. The stage's `min-height: 0` is
 * the other half: without it the stage is stretched by the field and there
 * is nothing to measure against.
 *
 * MEASURED rather than stated, because what is left is the clock's and the
 * foot's and both of those are type. It is the second place in the app that
 * reads a layout back — `cutWindow` in `shell.ts` is the first, for this
 * screen's cousin, the hero window — and for the same reason: the number is
 * not knowable before the browser has laid the page out.
 */
export function fitRoute(stage: HTMLElement, field: HTMLElement, height: number): void {
  const measure = (): void => {
    const room = stage.clientHeight;
    field.style.setProperty('--rt-k', room > 0 && room < height ? (room / height).toFixed(4) : '1');
  };
  new ResizeObserver(measure).observe(stage);
  measure();
}

/**
 * A PLACE'S SILHOUETTE — its route as a glyph, for a row's leading slot and
 * Tonight's place cards. No two places may share a length or a shape
 * (`test/night.test.ts`), which makes the shape a place's identity mark:
 * the same drawing as the field at a twelfth of the size, nodes as dots,
 * the hard road in the danger colour, Dawn in gold. It is the field's own
 * arithmetic on the same lanes, so the glyph cannot disagree with the map.
 */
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
