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
// THE MAP HAS TWO COLOURS, and each means one thing. The tint is the road
// TAKEN, as it always was. Red is the HARD ROAD (2026-09-18) — the game's
// danger colour everywhere else, spent here on the one thing at a fork that
// is genuinely dangerous — and it is the only place on this screen it
// appears. A fork has to read as a decision before it is tapped, or it is a
// tap; the ring, the label and the dashed road are that, and W6 says what it
// costs and what it pays.

import { CONFIG } from '../../config.ts';
import { boardFor } from '../../meta/board.ts';
import { clockOf, type NightNode } from '../../meta/night.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { hhmm } from '../format.ts';
import { button, chip, group, mapNode, row, type NodeState, type Tone } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import './night.css';
import { clamp } from '../../math.ts';

/** The field the nodes are placed in — the full content width at 393. The
 *  place band OVERLAYS its left edge rather than taking a column out of it:
 *  inset by the band's width, the route came out sitting 22 px right of the
 *  screen's centre, which you see as a tilt before you see anything else. */
const FIELD = 361;
/** The pitch between layers, and the room above the first and below the last.
 *  84 rather than the 76 the shorter labels allow: the field is CENTRED in
 *  what the clock and the foot leave it, so a shorter field does not move up,
 *  it just leaves more nothing at both ends — and a screen that has not GOT
 *  84 a layer scales the whole drawing to what it has (`fitRoute`), which is
 *  why this stayed one authored number when the Park went eight deep.
 *
 *  THE ROOM AT THE ENDS IS WHAT A LABEL NEEDS, measured: a node's half is
 *  26, its caption clears the halo by 11 and sets on 13 (`t-caption`), so 50
 *  is the least that CONTAINS the drawing rather than merely the circles. It
 *  was 28, and for as long as the field had slack around it nobody could
 *  tell — the stage centres it, so the overflow landed in the slack. On a
 *  375 × 667 phone there is none: Start's caption printed through the sky
 *  clock's line and Dawn's sat on the Loadout row. */
const ROW = 84;
const TOP = 50;
/** A forked layer puts its two roads here, as a fraction of the field. Wide
 *  rather than narrow, and that is a legibility choice: the shallower the
 *  fan, the closer a road runs to the label under the node it left, and at
 *  0.31/0.69 the two roads out of Start ran through the word "Start". */
const LANES = [0.27, 0.73];

/** the Node component's radius, and the air a road leaves around one */
const NODE_R = 26;
const GAP = 5;

/** How big a node is drawn. Full where you STAND and on the roads out of it —
 *  the decision — and receding with distance either way, which is hierarchy
 *  and a depth metaphor in one move. Dawn never recedes past `DAWN`: the
 *  whole map is pointed at it and it was coming out the dimmest thing on the
 *  screen. */
const SCALE = { step: 0.09, min: 0.62, dawn: 0.86 };

/**
 * Where a node sits. `x` is in the FIELD's own 361-wide space, which is also
 * the roads' SVG viewBox — the two halves of this drawing have to be stated
 * in one coordinate system or they only agree at one screen width.
 *
 * They did, and it was 393. The nodes were placed in absolute pixels and the
 * SVG was left to `preserveAspectRatio`'s default, which scales the viewBox to
 * FIT and centres it: on a 430-wide phone the roads sat 18 px right of the
 * nodes, and on a desktop 500. The nodes are a percentage of the field now and
 * the SVG stretches rather than fits, so both are the same fraction of
 * whatever width the field happens to have.
 */
const at = (node: NightNode, wide: boolean): { x: number; y: number } => ({
  x: FIELD * (wide ? LANES[node.lane] : 0.5),
  y: TOP + node.depth * ROW,
});

/** …the same x, as the percentage a DOM node is positioned by */
const pct = (x: number): string => `${((x / FIELD) * 100).toFixed(3)}%`;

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
  const lit = clamp(Math.round(threat / 1.8), 1, 5);
  return el('div', { class: 'ng-pips', 'aria-label': `threat ${lit} of 5` },
    ...Array.from({ length: 5 }, (_, i) => el('i', i < lit ? 'on' : '')));
}

/** what walks in, as a line. Straight off the generated board, so it is the
 *  horde you are actually about to meet rather than a description of one. */
function hordeLine(node: NightNode, seed: number): string {
  const counts = { walker: 0, runner: 0, brute: 0 };
  for (const w of boardFor(seed, node).waves) counts[w.type] += w.count;
  const parts: string[] = [];
  const say = (n: number, one: string): void => { if (n) parts.push(`${n} ${one}${n === 1 ? '' : 's'}`); };
  say(counts.walker, 'walker');
  say(counts.runner, 'runner');
  say(counts.brute, 'brute');
  return parts.join(' · ');
}

// ── the sky clock ─────────────────────────────────────────────────────────

/** A hairline from 22:00 to dawn with the hour marked on it. It is the run's
 *  structure, not decoration: the night's clock is what the route is laid out
 *  along, and the Underpass will need it shown here when it has no sky. */
function clock(run: Run): HTMLElement {
  // THE PLACE'S OWN CLOCK (`CampaignDef`): the Park runs 23:00 to 05:00 and
  // the Street 22:00 to 08:00, so the hairline is stated against the night
  // being walked rather than against the canonical ten hours
  const { from, span } = clockOf(run.place);
  const u = (run.node.hour - from + 24) % 24 / span;
  const left = run.length - 1 - run.depth;
  return el('div', 'ng-clock',
    el('div', 'ng-clock__line',
      el('div', { class: 'ng-clock__done', style: `width: ${(u * 100).toFixed(1)}%` }),
      el('div', { class: 'ng-clock__now', style: `left: ${(u * 100).toFixed(1)}%` }),
    ),
    el('div', 'ng-clock__ends',
      el('span', { class: 't-caption', text: hhmm(from) }),
      // how far there is to go, in the unit the map is drawn in. The hour
      // itself is in the nav bar; written here as well it sat beside the
      // left end reading "22:00 · 22:00" on every night's first screen
      el('span', { class: 't-caption ng-clock__at', text: left > 0 ? `Dawn in ${left} ${left === 1 ? 'board' : 'boards'}` : 'Dawn' }),
      el('span', { class: 't-caption', text: `${hhmm((from + span) % 24)} dawn` }),
    ),
  );
}

// THE PLACE BAND IS GONE (2026-09-18). It named the stretch of night each
// run of boards sat in, and it was the only thing on the map saying a night
// was a journey rather than seven boards in a row — but a night is ONE place
// now (docs/levels.md), so it was one label, repeated down the gutter, saying
// what the nav bar already said. The nav bar says it: the place, and how hard.

// ── where everything goes ─────────────────────────────────────────────────

/** A node's place on the field and how big it is drawn there. Worked out ONCE
 *  and handed to both halves, because a road has to stop at the edge of the
 *  circle it runs to and cannot do that without knowing how big the circle
 *  is. Drawing the two from separate arithmetic is how they drift apart. */
interface Spot { x: number; y: number; scale: number; state: NodeState; live: boolean; dawn: boolean }

function placeAll(run: Run): Map<number, Spot> {
  const walked = new Set(run.path.map((n) => n.id));
  const reachable = new Set(run.node.roads);
  const here = run.node.depth;
  const out = new Map<number, Spot>();
  for (const layer of run.night.layers) {
    for (const id of layer) {
      const node = run.night.nodes[id];
      const p = at(node, layer.length > 1);
      const state: NodeState = id === run.node.id ? 'here' : walked.has(id) ? 'taken' : 'ahead';
      const live = reachable.has(id);
      const dawn = node.roads.length === 0;
      // how far off it is. The ROAD NOT TAKEN at your own layer is at distance
      // zero and was coming out the same size as you, which put two full-size
      // nodes on the one row that must not be ambiguous. It is a road you
      // cannot take: it recedes like one.
      const away = state === 'here' ? 0 : Math.max(1, Math.abs(node.depth - here));
      const scale = live || state === 'here'
        ? 1
        : Math.max(dawn ? SCALE.dawn : SCALE.min, 1 - SCALE.step * away);
      out.set(id, { x: p.x, y: p.y, scale, state, live, dawn });
    }
  }
  return out;
}

// ── the roads ─────────────────────────────────────────────────────────────

/** Every node of a layer leads to every node of the next, so the roads are
 *  the layers zipped together. A road is `taken` only if BOTH its ends are on
 *  the path — the tint means the road walked, never a road that touches it.
 *
 *  Each one stops at the EDGE of the circles it joins rather than running
 *  centre to centre, which is what a line under every node and through every
 *  label looked like. */
function roads(run: Run, spots: Map<number, Spot>, height: number): SVGSVGElement {
  const walked = new Set(run.path.map((n) => n.id));
  const lines: string[] = [];
  run.night.layers.forEach((layer, d) => {
    if (d + 1 >= run.night.layers.length) return;
    for (const fromId of layer) {
      for (const toId of run.night.layers[d + 1]) {
        const a = spots.get(fromId)!;
        const b = spots.get(toId)!;
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        const ra = NODE_R * a.scale + GAP;
        const rb = NODE_R * b.scale + GAP;
        const on = walked.has(fromId) && walked.has(toId);
        // the roads out of where you are stand up out of the field, because
        // they are the only ones that can be tapped — and the one that leads
        // to the HARD road is dashed, which is the line saying what the ring
        // at its end says
        const live = !on && fromId === run.node.id;
        const hard = run.night.nodes[toId].hard;
        const cls = [on ? 'on' : live ? 'live' : '', hard ? 'hard' : ''].filter(Boolean).join(' ');
        lines.push(`<line x1="${(a.x + ux * ra).toFixed(1)}" y1="${(a.y + uy * ra).toFixed(1)}" x2="${(b.x - ux * rb).toFixed(1)}" y2="${(b.y - uy * rb).toFixed(1)}" class="${cls}"/>`);
      }
    }
  });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'ng-roads');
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
 * THE ROUTE FITS THE ROOM IT IS GIVEN, and shrinks rather than re-pitching.
 *
 * The field states its own height — the layers at the one authored pitch —
 * and a screen with less than that scales the WHOLE drawing: nodes, roads
 * and the air between them together, so nothing has to learn a second set of
 * numbers and a road still stops at the edge of the circle it runs to. The
 * alternative was a second pitch for a deep night, which is a magic number
 * per depth and still wrong on a short phone.
 *
 * It is the Park that needed it (eight layers, 644 px). On a 375 × 667 phone
 * the stage has about 450, and a flex item's automatic minimum is its own
 * content — so the field simply refused to shrink and pushed the Loadout row
 * and the hint clean off the bottom of the screen, with Start written
 * through the sky clock. `.ng-stage`'s `min-height: 0` is the other half:
 * without it the stage is stretched by the field and there is nothing to
 * measure against.
 *
 * MEASURED rather than stated, because what is left is the clock's and the
 * foot's and both of those are type. It is the second place in the app that
 * reads a layout back — `cutWindow` in `shell.ts` is the first, for this
 * screen's cousin, the hero window — and for the same reason: the number is
 * not knowable before the browser has laid the page out.
 */
function fitRoute(stage: HTMLElement, field: HTMLElement, height: number): void {
  const measure = (): void => {
    const room = stage.clientHeight;
    field.style.setProperty('--ng-k', room > 0 && room < height ? (room / height).toFixed(4) : '1');
  };
  new ResizeObserver(measure).observe(stage);
  measure();
}

// ── W5 ────────────────────────────────────────────────────────────────────

export interface NightActions {
  /** walk a road: the board on that node opens */
  onWalk(node: NightNode): void;
  /** LEAVE FOR NOW, from the map: the night waits here, and Tonight offers
   *  it back. Nothing ends — the map's way out used to end the night, and
   *  ending it now is Tonight's business, behind a confirm. */
  onHome(): void;
  /** change what the next board is played with: the loadout, over the map */
  onLoadout(): void;
  /** WITH THE RELIEF ALONG: whether the unit will hold this node's board
   *  (a place and hour cleared by hand) or hand it over. Absent for any
   *  other survivor, and the preview says nothing. */
  holds?: ((node: NightNode) => boolean) | undefined;
}

export function nightMap(run: Run, a: NightActions, shell: Shell): Screen {
  const height = TOP + (run.night.layers.length - 1) * ROW + TOP;
  const spots = placeAll(run);

  // the bands, the roads and the nodes all live in the FIELD, so they share
  // one coordinate system — the stage only centres it in what room is left
  const field = el('div', { class: 'ng-field', style: `--ng-h: ${height}px` }, roads(run, spots, height));
  for (const [id, spot] of spots) {
    const node = run.night.nodes[id];
    // A LABEL ONLY WHERE YOU CAN ACT. Seven of them, with Horde, Cache and
    // Shelter each appearing twice, read as noise down a column — and the
    // glyph is the label anyway. Where you stand, the roads out of it, and
    // the thing the whole map points at.
    // …and A HARD ROAD IS ALWAYS NAMED, wherever it sits, because it is the
    // one node on the map a player must not walk into by accident
    const label = node.hard ? 'Hard road' : CONFIG.night.types[node.type].label;
    const named = spot.live || spot.state === 'here' || spot.dawn || node.hard;
    // …and where you STAND at a fork, the label goes above. Two roads leave
    // downward and a caption between them sits in the V they make; there is
    // nothing above a node you are on but the one road you arrived by.
    const fanning = spot.state === 'here' && node.roads.length > 1;
    const dot = el('div', {
      class: `ng-at${spot.live ? ' ng-at--live' : ''}${spot.dawn ? ' ng-at--dawn' : ''}${fanning ? ' ng-at--over' : ''}`
        + `${node.hard ? ' ng-at--hard' : ''}${node.special ? ' ng-at--special' : ''}`,
      style: `left: ${pct(spot.x)}; top: ${spot.y}px; --s: ${spot.scale.toFixed(3)}`,
    }, mapNode(node.type, spot.state, named ? label : undefined));
    // a SPECIAL wears a mark of its own on the node — the picture is about to
    // change and the preview will say how, but a player scanning the map has
    // to see that one of these levels is not like the others
    if (node.special) {
      dot.append(el('span', { class: 'ng-mark', title: CONFIG.specials[node.special].name, 'aria-hidden': true }));
    }
    if (spot.live) {
      dot.append(el('button', {
        class: 'ng-hit', type: 'button', 'aria-label': `Preview ${label}`,
        onclick: () => shell.push(() => nodePreview(run, node, a, shell)),
      }));
    }
    field.append(dot);
  }

  const stage = el('div', 'ng-stage', field);
  fitRoute(stage, field, height);

  return {
    id: 'map',
    // the board stays under it — the map is where a night is read, and the
    // street it is read over is the one just survived. A FLAT scrim put the
    // corpses and the lamps straight through the middle of the route, so the
    // ground is light and the gradient behind does the work where the nodes
    // are (`ng-veil`).
    //
    // The way OUT is the nav bar's leading slot, where Apple puts it, and the
    // hour rides the trailing one. It was a Gray button at the foot — the one
    // action you least want pressed, given the most reachable place on the
    // screen. The map has no Filled button at all: its action is a road.
    // The slot names where it goes — Tonight — because the night is kept,
    // not left (2026-09-17).
    chrome: {
      // THE NAV BAR NAMES THE NIGHT: which place, and how hard. It said "The
      // Night" while there was only one; there are six, and which one you are
      // in is the single most useful thing a glance at this screen can give.
      nav: {
        kind: 'inline',
        title: `${CONFIG.scenes[run.place].name} · ${CONFIG.difficulty[run.tier].name}`,
        back: { text: 'Tonight', onTap: a.onHome },
        detail: hhmm(run.node.hour),
      },
      scrim: 0.34,
    },
    back: el('div', 'ng-veil'),
    body: el('div', 'ng',
      clock(run),
      stage,
      el('div', 'ng-foot',
        // WHAT THE NEXT BOARD IS PLAYED WITH, changeable here: the sim copies
        // a row at a board's opening and never reads it again, so a shield
        // swapped on the map is the next board's and only the next board's
        // — a row is a sidegrade, so a fork against a broken cordon may be
        // met with the Net without anyone's strength changing (docs/night.md)
        group(row({
          kind: 'navigation',
          title: 'Loadout',
          detail: `${CONFIG.paddles[run.paddleKind].name} · ${CONFIG.balls[run.ballKind].name}`,
          onTap: a.onLoadout,
        })),
        el('div', { class: 'ng-hint t-footnote', text: run.node.roads.length > 1 ? 'Two roads. Tap one to see what is down it.' : 'Tap the road ahead.' }),
      ),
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
  // the other road's hazard rides its subtitle: a fork against a broken
  // cordon is exactly the comparison this row exists for
  const hz = boardFor(run.seed, other).hazardLine;
  return group(row({
    kind: 'navigation',
    title: other.hard ? `${def.label} · the hard road` : def.label,
    subtitle: hz ? `${hordeLine(other, run.seed)} · ${hz}` : hordeLine(other, run.seed),
    chip: other.hard ? chip('Hard', 'danger') : pay ? chip(pay.text, pay.tone) : undefined,
    onTap: () => { shell.pop(); shell.push(() => nodePreview(run, other, a, shell)); },
  }));
}

/** what stands in the board's lane, if anything — a broken cordon carries
 *  the danger tone, an obstacle stays plain */
function hazardRow(node: NightNode, seed: number): HTMLElement | null {
  const enc = boardFor(seed, node);
  if (!enc.hazardLine) return null;
  return row({
    kind: 'plain',
    title: 'The street',
    subtitle: enc.hazardLine,
    // the cordon starts BOARDED and fails under hits, so the warning is
    // about weakness, not a hole that is already there — unless the gap is
    // OPEN from the first tick, which is a place's drop and says so
    chip: enc.gap ? chip(enc.gap.open ? 'Drop' : 'Weak', 'danger') : undefined,
  });
}

function nodePreview(run: Run, node: NightNode, a: NightActions, shell: Shell): Screen {
  const def = CONFIG.night.types[node.type];
  const pay = PAYS[def.pays];
  const other = otherRoad(run, node, a, shell);
  const HR = CONFIG.night.hardRoad;
  const special = node.special ? CONFIG.specials[node.special] : null;

  return {
    id: 'preview',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => shell.pop(),
    body: el('div', `ng-pre${node.hard ? ' ng-pre--hard' : ''}`,
      el('div', 'ng-pre__head',
        mapNode(node.type, 'ahead'),
        el('div', 'ng-pre__name',
          el('h2', { class: 't-title-2', text: def.label }),
          el('div', { class: 'ng-pre__where t-footnote', text: `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}` }),
        ),
        // THE HARD ROAD'S CHIP OUTRANKS WHAT IT PAYS, and that is the point:
        // the first thing a player reads about this road is that it is the
        // dangerous one. What it pays is a row below, beside what it costs.
        node.hard ? chip('Hard road', 'danger') : pay ? chip(pay.text, pay.tone) : null,
      ),
      group(
        // …AND WHAT THE HARD ROAD IS WORTH, said before anything else on it:
        // a fork is only a decision if both halves are on screen, so the
        // price and the pay are one row and they lead (docs/levels.md)
        node.hard
          ? row({
            kind: 'plain',
            title: 'The hard road',
            subtitle: `Far more of them, for ${HR.score}× the score and ${HR.scrap} scrap on clearing it.`,
            chip: chip('Danger', 'danger'),
          })
          : null,
        // a SPECIAL, in its own words — the light is about to change, and a
        // player must never meet that as a surprise
        special ? row({ kind: 'plain', title: special.name, subtitle: special.line, chip: chip('Special', 'perk') }) : null,
        row({ kind: 'value', title: 'Threat', detail: pips(node.threat) }),
        row({ kind: 'plain', title: 'What walks in', subtitle: hordeLine(node, run.seed) }),
        // the board's hazard, said before it is walked into: a wreck is a
        // surprise once, a choice every time after — and a broken cordon
        // is the one thing a player must never meet unwarned
        hazardRow(node, run.seed),
        // …and what it pays. `bodyCount` is deliberately NOT a row: "15
        // bodies" beside "15 walkers" is the same fact twice, and a preview
        // that repeats itself reads as having less to say than it does
        row({ kind: 'plain', title: 'What it pays', subtitle: pay ? pay.line : 'Nothing but the road on' }),
        // …and who holds it, when the Relief is along: a board it holds
        // banks nothing, and the preview is where that is a choice
        a.holds
          ? row({
            kind: 'plain', title: 'Who holds it',
            subtitle: a.holds(node) ? 'The Relief. You have held this hour here; it plays itself and banks nothing.' : 'You. The Relief has not held this hour here.',
            chip: a.holds(node) ? chip('Relief', 'neutral') : undefined,
          })
          : null,
      ),
      other ? el('div', { class: 'ng-pre__other t-section', text: 'The road not taken' }) : null,
      other,
      el('div', 'ng-pre__foot',
        button({ text: 'Walk this road', style: 'filled', role: 'primary', onTap: () => a.onWalk(node) }),
        button({ text: 'Back to the map', style: 'plain', role: 'secondary', onTap: () => shell.pop() }),
      ),
    ),
  };
}
