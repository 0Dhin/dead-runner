// W5 The Night — the run map — and W6, the node preview that opens off it
// (docs/ui.md, plan §8 P5).
//
// The map IS the title: no nav bar, no large title, nothing above it but the
// sky clock. Seven rows top to bottom, Start at the top and Dawn at the
// bottom, so the road you are about to choose moves DOWN toward the thumb as
// the night goes on rather than away from it.
//
// This is one of the three screens that are ART rather than layout (the other
// two are the start menu's eye field and the find's halo), so it owns a
// drawing of its own. Everything it draws is placed by arithmetic rather than
// measured off the DOM: the route's shape is known before a pixel exists —
// seven layers of one or two — so the roads can be an SVG under the nodes
// without waiting for a layout pass to tell it where anything went.
//
// The tint is the map's only colour and it means ONE thing: the road taken.

import { CONFIG } from '../../config.ts';
import { boardFor } from '../../meta/board.ts';
import type { NightNode } from '../../meta/night.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { hhmm } from '../format.ts';
import { button, chip, group, mapNode, row, type NodeState, type Tone } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import './night.css';

/** The field the nodes are placed in. 361 is the content width at 393; the
 *  gutter is the place band's, and is why the field is not centred. */
const GUTTER = 42;
const FIELD = 361 - GUTTER;
/** The pitch between layers. A node is 52 and carries a 14 pt label under it,
 *  so anything under about 80 puts one layer's label on the next layer's
 *  node — which is what 66 did, and it read as one muddled column. */
const ROW = 84;
const TOP = 34;
/** a forked layer puts its two roads here, as a fraction of the field */
const LANES = [0.31, 0.69];

const at = (node: NightNode, wide: boolean): { x: number; y: number } => ({
  x: GUTTER + FIELD * (wide ? LANES[node.lane] : 0.5),
  y: TOP + node.depth * ROW,
});

/** What a node pays: the one chip a row is allowed, and the line that says
 *  what the chip means. Showing what it pays is half of what makes a fork a
 *  decision — the other half is showing the road not taken. */
const PAYS: Record<string, { text: string; tone: Tone; line: string } | null> = {
  none: null,
  perk: { text: 'Draft', tone: 'perk', line: 'A draft of three. One lasts until dawn' },
  find: { text: 'Find', tone: 'tint', line: 'Scrap, and a drop to carry into the next board' },
  shield: { text: 'Pips', tone: 'state', line: `${CONFIG.night.pay.shield} shield pips back` },
};

/** threat as five pips — the node preview's only number, because a threat of
 *  6.4 means nothing to a player and four pips out of five does */
function pips(threat: number): HTMLElement {
  const lit = Math.max(1, Math.min(5, Math.round(threat / 1.8)));
  return el('div', { class: 'ng-pips', 'aria-label': `threat ${lit} of 5` },
    ...Array.from({ length: 5 }, (_, i) => el('i', i < lit ? 'on' : '')));
}

/** what walks in, as a line. Straight off the generated board, so it is the
 *  horde you are actually about to meet rather than a description of one. */
function hordeLine(node: NightNode, seed: number): string {
  const counts = { walker: 0, runner: 0, brute: 0 };
  for (const w of boardFor(seed, node).waves) counts[w.type] += w.count;
  const parts: string[] = [];
  if (counts.walker) parts.push(`${counts.walker} walkers`);
  if (counts.runner) parts.push(`${counts.runner} runners`);
  if (counts.brute) parts.push(`${counts.brute} brutes`);
  return parts.join(' · ');
}

// ── the sky clock ─────────────────────────────────────────────────────────

/** A hairline from 22:00 to dawn with the hour marked on it. It is the run's
 *  structure, not decoration: the night's clock is what the route is laid out
 *  along, and the Underpass will need it shown here when it has no sky. */
function clock(run: Run): HTMLElement {
  const { from, span } = CONFIG.night;
  const u = (run.node.hour - from + 24) % 24 / span;
  return el('div', 'ng-clock',
    el('div', 'ng-clock__line',
      el('div', { class: 'ng-clock__done', style: `width: ${(u * 100).toFixed(1)}%` }),
      el('div', { class: 'ng-clock__now', style: `left: ${(u * 100).toFixed(1)}%` }),
    ),
    el('div', 'ng-clock__ends',
      el('span', { class: 't-caption', text: hhmm(from) }),
      el('span', { class: 't-caption ng-clock__at', text: hhmm(run.node.hour) }),
      el('span', { class: 't-caption', text: `${hhmm((from + span) % 24)} dawn` }),
    ),
  );
}

// ── the place band ────────────────────────────────────────────────────────

/** The gutter's band: one label per RUN of boards in a place, which is the
 *  only thing on the map that says a night is a journey rather than seven
 *  boards in a row. One place unlocked is one band (docs/night.md). */
function bands(run: Run): HTMLElement[] {
  const out: HTMLElement[] = [];
  const spine = run.night.layers.map((l) => run.night.nodes[l[0]]);
  let start = 0;
  for (let d = 1; d <= spine.length; d++) {
    if (d < spine.length && spine[d].scene === spine[start].scene) continue;
    out.push(el('div', {
      class: 'ng-band',
      style: `top: ${TOP + start * ROW - 22}px; height: ${(d - start - 1) * ROW + 44}px`,
    }, el('span', { class: 'ng-band__name t-caption', text: CONFIG.scenes[spine[start].scene].name })));
    start = d;
  }
  return out;
}

// ── the roads ─────────────────────────────────────────────────────────────

/** Every node of a layer leads to every node of the next, so the roads are
 *  the layers zipped together. A road is `taken` only if BOTH its ends are on
 *  the path — the tint means the road walked, never a road that touches it. */
function roads(run: Run, height: number): SVGSVGElement {
  const walked = new Set(run.path.map((n) => n.id));
  const lines: string[] = [];
  run.night.layers.forEach((layer, d) => {
    if (d + 1 >= run.night.layers.length) return;
    const next = run.night.layers[d + 1];
    for (const fromId of layer) {
      for (const toId of next) {
        const a = at(run.night.nodes[fromId], layer.length > 1);
        const b = at(run.night.nodes[toId], next.length > 1);
        const on = walked.has(fromId) && walked.has(toId);
        // the roads out of where you are stand up out of the field, because
        // they are the only ones that can be tapped
        const live = !on && fromId === run.node.id;
        lines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${on ? 'on' : live ? 'live' : ''}"/>`);
      }
    }
  });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'ng-roads');
  s.setAttribute('viewBox', `0 0 361 ${height}`);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = lines.join('');
  return s;
}

// ── W5 ────────────────────────────────────────────────────────────────────

export interface NightActions {
  /** walk a road: the board on that node opens */
  onWalk(node: NightNode): void;
  /** leave the night from the map */
  onLeave(): void;
}

export function nightMap(run: Run, a: NightActions, shell: Shell): Screen {
  const height = TOP + (run.night.layers.length - 1) * ROW + TOP;
  const walked = new Set(run.path.map((n) => n.id));
  const reachable = new Set(run.node.roads);

  // the bands, the roads and the nodes all live in the FIELD, so they share
  // one coordinate system — the stage only centres it in what room is left
  const field = el('div', { class: 'ng-field', style: `height: ${height}px` }, ...bands(run), roads(run, height));
  for (const layer of run.night.layers) {
    for (const id of layer) {
      const node = run.night.nodes[id];
      const p = at(node, layer.length > 1);
      const state: NodeState = id === run.node.id ? 'here' : walked.has(id) ? 'taken' : 'ahead';
      const live = reachable.has(id);
      const dot = el('div', {
        class: `ng-at${live ? ' ng-at--live' : ''}`,
        style: `left: ${p.x}px; top: ${p.y}px`,
      }, mapNode(node.type, state, CONFIG.night.types[node.type].label));
      if (live) {
        const open = (): void => { shell.push(() => nodePreview(run, node, a, shell)); };
        dot.append(el('button', { class: 'ng-hit', type: 'button', 'aria-label': `Preview ${CONFIG.night.types[node.type].label}`, onclick: open }));
      }
      field.append(dot);
    }
  }

  return {
    id: 'map',
    // the board stays under it. The map is where a night is read, and the
    // street it is read over is the one just survived
    chrome: { scrim: 0.74 },
    body: el('div', 'ng',
      clock(run),
      el('div', 'ng-stage', field),
      el('div', { class: 'ng-hint t-footnote', text: run.node.roads.length > 1 ? 'Two roads. Tap one to see what is down it.' : 'Tap the road ahead.' }),
      // Gray, because leaving a run shares the neutral role with banking
      // scrap and skipping a draft. The map has no Filled button: its primary
      // action is a road, and a road is not a button.
      button({ text: 'Leave the night', style: 'gray', role: 'secondary', onTap: a.onLeave }),
    ),
  };
}

// ── W6 ────────────────────────────────────────────────────────────────────

/** The road NOT taken, as a row. Showing the other road is what makes
 *  routing a decision rather than a tap (docs/night.md). */
function otherRoad(run: Run, node: NightNode, a: NightActions, shell: Shell): HTMLElement | null {
  const other = run.node.roads.map((id) => run.night.nodes[id]).find((n) => n.id !== node.id);
  if (!other) return null;
  const def = CONFIG.night.types[other.type];
  const pay = PAYS[def.pays];
  return group(row({
    kind: 'navigation',
    title: def.label,
    subtitle: hordeLine(other, run.seed),
    chip: pay ? chip(pay.text, pay.tone) : undefined,
    onTap: () => { shell.pop(); shell.push(() => nodePreview(run, other, a, shell)); },
  }));
}

export function nodePreview(run: Run, node: NightNode, a: NightActions, shell: Shell): Screen {
  const def = CONFIG.night.types[node.type];
  const pay = PAYS[def.pays];
  const other = otherRoad(run, node, a, shell);

  return {
    id: 'preview',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => shell.pop(),
    body: el('div', 'ng-pre',
      el('div', 'ng-pre__head',
        mapNode(node.type, 'ahead'),
        el('div', 'ng-pre__name',
          el('h2', { class: 't-title-2', text: def.label }),
          el('div', { class: 'ng-pre__where t-footnote', text: `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}` }),
        ),
        pay ? chip(pay.text, pay.tone) : null,
      ),
      group(
        row({ kind: 'value', title: 'Threat', detail: pips(node.threat) }),
        row({ kind: 'plain', title: 'What walks in', subtitle: hordeLine(node, run.seed) }),
        // …and what it pays. `bodyCount` is deliberately NOT a row: "15
        // bodies" beside "15 walkers" is the same fact twice, and a preview
        // that repeats itself reads as having less to say than it does
        row({ kind: 'plain', title: 'What it pays', subtitle: pay ? pay.line : 'Nothing but the road on' }),
      ),
      other ? el('div', { class: 'ng-pre__other t-section', text: 'The road not taken' }) : null,
      other,
      button({ text: 'Walk this road', style: 'filled', role: 'primary', onTap: () => a.onWalk(node) }),
    ),
  };
}
