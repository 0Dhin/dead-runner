// W5 The Night — the run map — and W6, the node preview that opens off it
// (docs/screens/map.md, plan §8 P5).
//
// The map IS the title: no nav bar, no large title, nothing above it but the
// sky clock. Its layers run top to bottom, Start at the top and Dawn at the
// bottom, so the road you are about to choose moves DOWN toward the thumb as
// the night goes on rather than away from it.
//
// This is one of the three screens that are ART rather than layout (the other
// two are the start menu's eye field and the find's halo). THE DRAWING ITSELF
// IS SHARED (`route.ts`, 2026-09-20): the place's page draws the same route
// as an itinerary, so the geometry — the field, the lanes, a road stopping
// at the edge of the circle it runs to — is written once and this screen
// hands it the STATE: where you stand, the roads you can take, how far off
// everything else is.
//
// THE MAP HAS TWO COLOURS, and each means one thing. The tint is the road
// TAKEN, as it always was. Red is the HARD ROAD (2026-09-18) — the game's
// danger colour everywhere else, spent here on the one thing at a fork that
// is genuinely dangerous — and it is the only place on this screen it
// appears. A fork has to read as a decision before it is tapped, or it is a
// tap; the ring, the label and the dashed road are that, and W6 says what it
// costs and what it pays.

import { BALL_KINDS, CONFIG } from '../../config.ts';
import { boardFor, goodOn } from '../../meta/board.ts';
import { clockOf, type NightNode } from '../../meta/night.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { bareName, cssHex, hhmm, num } from '../format.ts';
import { button, chip, group, row, type NodeState } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { PAYS, hordeLine, levelHead, levelRows, levelSheetBody } from './level.ts';
import { fitRoute, routeField, type RoadState, type RouteSpot } from './route.ts';
import { packLine } from './loadout.ts';
import './night.css';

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

/** How big a node is drawn. Full where you STAND and on the roads out of it —
 *  the decision — and receding with distance either way, which is hierarchy
 *  and a depth metaphor in one move. Dawn never recedes past `DAWN`: the
 *  whole map is pointed at it and it was coming out the dimmest thing on the
 *  screen. */
const SCALE = { step: 0.09, min: 0.62, dawn: 0.86 };

// ── the sky clock ─────────────────────────────────────────────────────────

/** A hairline from dusk to dawn with the hour marked on it. It is the run's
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
// now (docs/systems/night-and-board.md), so it was one label, repeated down the gutter, saying
// what the nav bar already said. The nav bar says it: the place, and how hard.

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
  /** THE NEXT BOARD'S BALL (2026-09-24): the Standard or one from the pack,
   *  picked on the preview where what walks in is read */
  onBall?: ((node: NightNode) => void) | undefined;
  /** WITH THE RELIEF ALONG: whether the unit will hold this node's board
   *  (a place and hour cleared by hand) or hand it over. Absent for any
   *  other survivor, and the preview says nothing. */
  holds?: ((node: NightNode) => boolean) | undefined;
}

export function nightMap(run: Run, a: NightActions, shell: Shell): Screen {
  const walked = new Set(run.path.map((n) => n.id));
  const reachable = new Set(run.node.roads);
  const here = run.node.depth;

  /** how a node is drawn tonight: where you stand and the roads out of it
   *  full, everything else receding with distance */
  const spot = (node: NightNode): RouteSpot => {
    const state: NodeState = node.id === run.node.id ? 'here' : walked.has(node.id) ? 'taken' : 'ahead';
    const live = reachable.has(node.id);
    const dawn = node.roads.length === 0;
    // how far off it is. The ROAD NOT TAKEN at your own layer is at distance
    // zero and was coming out the same size as you, which put two full-size
    // nodes on the one row that must not be ambiguous. It is a road you
    // cannot take: it recedes like one.
    const away = state === 'here' ? 0 : Math.max(1, Math.abs(node.depth - here));
    const scale = live || state === 'here'
      ? 1
      : Math.max(dawn ? SCALE.dawn : SCALE.min, 1 - SCALE.step * away);
    return { scale, state, live };
  };
  /** a road is `taken` only if BOTH its ends are on the path — the tint
   *  means the road walked, never a road that touches it — and the roads out
   *  of where you are stand up out of the field, because they are the only
   *  ones that can be tapped */
  const road = (from: NightNode, to: NightNode): RoadState => {
    if (walked.has(from.id) && walked.has(to.id)) return 'on';
    return from.id === run.node.id ? 'live' : '';
  };
  // A LABEL ONLY WHERE YOU CAN ACT. Seven of them, with Horde, Cache and
  // Shelter each appearing twice, read as noise down a column — and the
  // glyph is the label anyway. Where you stand, the roads out of it, and
  // the thing the whole map points at.
  // …and A HARD ROAD IS ALWAYS NAMED, wherever it sits, because it is the
  // one node on the map a player must not walk into by accident
  const label = (node: NightNode): string | undefined => {
    const s = spot(node);
    // …AND THE FALLEN'S LAYER IS ALWAYS NAMED (2026-09-24): the board where
    // your pack is waiting is the one thing on the map worth walking to
    if (run.fallenOn(node)) return 'Your fallen';
    const named = s.live || s.state === 'here' || node.roads.length === 0 || node.hard;
    return named ? (node.hard ? 'Hard road' : CONFIG.night.types[node.type].label) : undefined;
  };

  const route = routeField(run.night, {
    row: ROW,
    top: TOP,
    spot,
    road,
    label,
    // where you STAND at a fork, the label goes above. Two roads leave
    // downward and a caption between them sits in the V they make; there is
    // nothing above a node you are on but the one road you arrived by
    over: (node) => node.id === run.node.id && node.roads.length > 1,
    tap: (node) => reachable.has(node.id) ? () => shell.push(() => nodePreview(run, node, a, shell)) : undefined,
  });

  const stage = el('div', 'ng-stage', route.field);
  fitRoute(stage, route.field, route.height);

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
        title: `${CONFIG.scenes[run.place].name} · ${CONFIG.difficulty[run.tier].name}${run.dread > 0 ? ` · Dread ${run.dread}` : ''}`,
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
        // met with the Net without anyone's strength changing (docs/decisions/2026-09-15-every-row-is-a-sidegrade.md)
        group(row({
          kind: 'navigation',
          title: 'Loadout',
          // the shield, and what is left of the pack: the ball is the road's
          // to pick, on its preview
          subtitle: packLine(run.carried) ? `Pack · ${packLine(run.carried)}` : 'Pack · empty',
          detail: CONFIG.paddles[run.paddleKind].name,
          onTap: a.onLoadout,
        })),
        el('div', { class: 'ng-hint t-footnote', text: run.node.roads.length > 1 ? 'Two roads. Tap one to see what is down it.' : 'Tap the road ahead.' }),
      ),
    ),
  };
}

// ── W6 ────────────────────────────────────────────────────────────────────

/** The road NOT taken, as a row. Showing the other road is what makes
 *  routing a decision rather than a tap (docs/systems/night-and-board.md). */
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

/** THE FALLEN ON THIS BOARD, said where the road is chosen: who, and what
 *  they carry — the reason to walk it */
export function fallenRow(run: Run): HTMLElement | null {
  const f = run.fallen;
  if (!f) return null;
  const carried = [packLine(f.balls), f.scrap > 0 ? `${num(f.scrap)} scrap` : ''].filter(Boolean).join(' · ');
  return row({
    kind: 'plain',
    title: `Your fallen ${bareName(CONFIG.survivors[f.survivor].name)}`,
    subtitle: `Walks with them, carrying ${carried}. Put them down to take it back.`,
    chip: chip('Fallen', 'tint'),
  });
}

/** the next board's ball, as a row the preview can open */
function ballRow(run: Run, node: NightNode, a: NightActions): HTMLElement | null {
  if (!a.onBall) return null;
  const k = run.ballKind;
  const any = packLine(run.carried) !== '';
  // the packed balls right for this board (`goodOn`), said first
  const board = boardFor(run.seed, node);
  const good = BALL_KINDS.filter((b) => b !== 'standard' && run.carried[b] > 0 && goodOn(b, node, board)).map((b) => CONFIG.balls[b].name);
  const packed = k === 'standard' ? (any ? `In the pack · ${packLine(run.carried)}` : 'Nothing in the pack') : `${run.carried[k]} in the pack · spent on this board`;
  return row({
    kind: any ? 'navigation' : 'value',
    title: 'Ball',
    subtitle: good.length && !good.includes(CONFIG.balls[k].name) ? `Good here: ${good.join(', ')}` : packed,
    detail: CONFIG.balls[k].name,
    icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(CONFIG.balls[k].core)}` }),
    onTap: any ? () => a.onBall!(node) : undefined,
  });
}

export function nodePreview(run: Run, node: NightNode, a: NightActions, shell: Shell): Screen {
  const other = otherRoad(run, node, a, shell);

  return {
    id: 'preview',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => shell.pop(),
    body: levelSheetBody(node,
      levelHead(node, `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}`),
      // the fallen first, when they are down this road: it is the reason
      run.fallenOn(node) ? group(fallenRow(run)) : null,
      group(
        // the facts every level has (`level.ts`): the hard road's price, the
        // special, the threat, what walks in, the lane, what it pays…
        ...levelRows(node, run.seed),
        // …and who holds it, when the Relief is along: a board it holds
        // banks nothing, and the preview is where that is a choice
        a.holds
          ? row({
            kind: 'plain', title: 'Who holds it',
            subtitle: a.holds(node) ? 'The Relief. You have cleared this board, so it plays itself and counts for nothing.' : 'You. The Relief has not held this board.',
            chip: a.holds(node) ? chip('Relief', 'neutral') : undefined,
          })
          : null,
      ),
      // …and what it is played with: picked here, where what walks in is read
      a.onBall ? group(ballRow(run, node, a)) : null,
      other ? el('div', { class: 'lv-other t-section', text: 'The other road' }) : null,
      other,
      el('div', 'lv-foot',
        button({ text: 'Walk this road', style: 'filled', role: 'primary', onTap: () => a.onWalk(node) }),
        button({ text: 'Back to the map', style: 'plain', role: 'secondary', onTap: () => shell.pop() }),
      ),
    ),
  };
}
