// W5 The Night — the run map — and W6, the node preview off it
// (docs/screens/map.md). Start at the top and Dawn at the bottom, so the road
// to choose moves down toward the thumb. The drawing is `route.ts`'s; this
// hands it the state. Two colours: the tint is the road taken, red the hard
// road, and red appears nowhere else here.

import { BALL_KINDS, CONFIG } from '../../config.ts';
import { boardFor, goodOn } from '../../meta/board.ts';
import { clockOf, type NightNode } from '../../meta/night.ts';
import { foundRow, type Ahead, type Run } from '../../meta/run.ts';
import { person, shortName, type Person } from '../../meta/people.ts';
import { el } from '../el.ts';
import { count, cssHex, hhmm, num } from '../format.ts';
import { button, chip, group, row, sectionHeader, sheetBody, type NodeState } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { hordeLine, levelChrome, levelRows, paysOf } from './level.ts';
import { fitRoute, routeField, type RoadState, type RouteSpot } from './route.ts';
import { packLine } from './loadout.ts';
import { carried, kindName } from './people.ts';
import { wareName } from './draft.ts';
import './night.css';

/** The pitch between layers, and the room at the ends. The field is centred
 *  and a screen short of 84 a layer scales the drawing (`fitRoute`). The ends
 *  need 50 to contain a node's caption, not just its circle. */
const ROW = 84;
const TOP = 50;

/** How big a node is drawn: full where you stand and on the roads out,
 *  receding with distance; Dawn never below `dawn`. */
const SCALE = { step: 0.09, min: 0.62, dawn: 0.86 };

// ── the sky clock ─────────────────────────────────────────────────────────

/** a hairline from dusk to dawn with the hour marked on it */
function clock(run: Run): HTMLElement {
  // the place's own clock (the Park 23:00–05:00, the Street 22:00–08:00)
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
      // how far there is to go, in boards (the hour is in the nav bar)
      el('span', { class: 't-caption ng-clock__at', text: left > 0 ? `Dawn in ${count(left, 'board')}` : 'Dawn' }),
      el('span', { class: 't-caption', text: `${hhmm((from + span) % 24)} dawn` }),
    ),
  );
}


// ── W5 ────────────────────────────────────────────────────────────────────

export interface NightActions {
  /** walk a road: the board on that node opens */
  onWalk(node: NightNode): void;
  /** leave for now: the night waits here, and Tonight offers it back */
  onHome(): void;
  /** change what the next board is played with: the loadout, over the map */
  onLoadout(): void;
  /** the next board's ball, picked on the preview where what walks in is read */
  onBall?: ((node: NightNode) => void) | undefined;
  /** with the Relief along, whether the unit will hold this node's board.
   *  Absent for any other survivor. */
  holds?: ((node: NightNode) => boolean) | undefined;
  /** with the Scout out, what a road holds before it is walked (`Run.ahead`).
   *  Absent for any other survivor. */
  ahead?: ((node: NightNode) => Ahead) | undefined;
  /** who the night left on the road here, if anyone: the run knows only
   *  where, never who */
  fallen?: Person | null | undefined;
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
    // the road not taken at your own layer recedes too, or two full-size
    // nodes share the one row that must not be ambiguous
    const away = state === 'here' ? 0 : Math.max(1, Math.abs(node.depth - here));
    const scale = live || state === 'here'
      ? 1
      : Math.max(dawn ? SCALE.dawn : SCALE.min, 1 - SCALE.step * away);
    return { scale, state, live };
  };
  /** a road is taken only if both its ends are on the path; the roads out of
   *  where you are stand up, being the only ones that can be tapped */
  const road = (from: NightNode, to: NightNode): RoadState => {
    if (walked.has(from.id) && walked.has(to.id)) return 'on';
    return from.id === run.node.id ? 'live' : '';
  };
  // A label only where you can act (the glyph is the label anyway): where you
  // stand, the roads out, Dawn — and a hard road always, wherever it sits.
  const label = (node: NightNode): string | undefined => {
    const s = spot(node);
    // …and the fallen's layer: where your pack is waiting
    if (run.fallenOn(node)) return a.fallen ? shortName(a.fallen) : 'Your fallen';
    const named = s.live || s.state === 'here' || node.roads.length === 0 || node.hard;
    return named ? (node.hard ? 'Hard road' : CONFIG.night.types[node.type].label) : undefined;
  };

  const route = routeField(run.night, {
    row: ROW,
    top: TOP,
    spot,
    road,
    label,
    // at a fork, where you stand the label goes above, out of the V the two
    // roads make
    over: (node) => node.id === run.node.id && node.roads.length > 1,
    tap: (node) => reachable.has(node.id) ? () => shell.push(() => nodePreview(run, node, a, shell)) : undefined,
  });

  const stage = el('div', 'ng-stage', route.field);
  fitRoute(stage, route.field, route.height);

  return {
    id: 'map',
    // The board stays under it: a light ground with a gradient where the
    // nodes are (`ng-veil`), since a flat scrim put the corpses through the
    // route. The way out is the nav bar's leading slot, never a button at the
    // foot; the map's action is a road.
    chrome: {
      // the nav bar names the night: which place, and how hard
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
        // what the next board is played with, changeable here: the sim copies
        // a row at a board's opening, so a swap is the next board's alone
        group(row({
          kind: 'navigation',
          title: 'Loadout',
          // the shield, and what is left of the pack (the ball is picked on
          // the preview)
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

/** The road not taken, as a row: what makes routing a decision rather than a tap. */
function otherRoad(run: Run, node: NightNode, a: NightActions, shell: Shell): HTMLElement | null {
  const other = run.node.roads.map((id) => run.night.nodes[id]).find((n) => n.id !== node.id);
  if (!other) return null;
  const def = CONFIG.night.types[other.type];
  const pay = paysOf(other, run.paddleKind === 'hands');
  // the other road's hazard rides its subtitle
  const hz = boardFor(run.seed, other).hazardLine;
  return group(row({
    kind: 'navigation',
    title: other.hard ? `${def.label} · the hard road` : def.label,
    subtitle: hz ? `${hordeLine(other, run.seed)} · ${hz}` : hordeLine(other, run.seed),
    chip: other.hard ? chip('Hard', 'danger') : pay ? chip(pay.text, pay.tone) : undefined,
    onTap: () => { shell.pop(); shell.push(() => nodePreview(run, other, a, shell)); },
  }));
}

/** the fallen on this board, said where the road is chosen: holding out,
 *  to be brought home by clearing it, or turned, to be put down */
export function fallenRow(run: Run, who: Person | null): HTMLElement | null {
  const f = run.fallen;
  if (!f) return null;
  const name = who ? shortName(who) : 'Your fallen';
  const what = carried(f);
  return f.turned
    ? row({ kind: 'plain', title: `${name} has turned`, subtitle: `Walks with them, carrying ${what}. Put them down to take it back.`, chip: chip('Turned', 'danger') })
    : row({ kind: 'plain', title: `${name} is holding out here`, subtitle: `Clear this board yourself to bring them home, with ${what}.`, chip: chip('Missing', 'tint') });
}

/** the next board's ball, as a row the preview can open */
function ballRow(run: Run, node: NightNode, a: NightActions): HTMLElement | null {
  if (!a.onBall) return null;
  const k = run.ballKind;
  const any = packLine(run.carried) !== '';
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

/** What the Scout saw down this road, in the find's and the trader's own
 *  words. A shelter says who is there or that nobody is; a draft is never
 *  seen ahead, since it is dealt off what the board spends. */
function aheadRows(seen: Ahead, node: NightNode): Node[] {
  const rows: HTMLElement[] = [];
  const found = seen.find ? foundRow(seen.find) : null;
  if (found) rows.push(row({ kind: 'plain', title: found.def.name, subtitle: `${found.kind === 'paddle' ? 'A shield' : 'A ball'}, found here and yours for good.` }));
  else if (seen.cache) rows.push(row({ kind: 'plain', title: `${CONFIG.balls[seen.cache.ball].name} ×${seen.cache.n}`, subtitle: 'A cache, into the pack.' }));
  else if (seen.scrap !== null) rows.push(row({ kind: 'plain', title: `${num(seen.scrap)} scrap`, subtitle: 'Nothing left here to find.' }));
  if (seen.wares) rows.push(row({ kind: 'plain', title: 'The trader’s stall', subtitle: seen.wares.map((w) => `${wareName(w)} for ${num(w.price)}`).join(' · ') }));
  if (seen.stranger !== null) {
    const who = person(seen.stranger, { joined: 'shelter' });
    rows.push(row({
      kind: 'plain', title: 'Someone is sheltering here',
      subtitle: `${kindName(who)} ${CONFIG.roles[who.role].word}. Clear it yourself, and they come home at dawn if there is a bunk.`,
      chip: chip('Stranger', 'state'),
    }));
  } else if (node.type === 'shelter') rows.push(row({ kind: 'plain', title: 'Nobody is sheltering here' }));
  return rows.length ? [sectionHeader({ title: 'Scouted' }), group(...rows)] : [];
}

export function nodePreview(run: Run, node: NightNode, a: NightActions, shell: Shell): Screen {
  const other = otherRoad(run, node, a, shell);
  const bare = run.paddleKind === 'hands';

  return {
    id: 'preview',
    chrome: { sheet: levelChrome(node, `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}`, () => shell.pop(), bare), scrim: 0.4 },
    body: sheetBody(
      // the fallen first, when they are down this road: it is the reason
      run.fallenOn(node) ? group(fallenRow(run, a.fallen ?? null)) : null,
      group(
        // the facts every level has (`level.ts`)
        ...levelRows(node, run.seed, bare),
        // …and who holds it: a board the Relief holds banks nothing
        a.holds
          ? row({
            kind: 'plain', title: 'Who holds it',
            subtitle: a.holds(node) ? 'The Relief. You have cleared this board, so it plays itself and counts for nothing.' : 'You. The Relief has not held this board.',
            chip: a.holds(node) ? chip('Relief', 'neutral') : undefined,
          })
          : null,
      ),
      ...(a.ahead ? aheadRows(a.ahead(node), node) : []),
      a.onBall ? group(ballRow(run, node, a)) : null,
      other ? el('div', { class: 'lv-other t-section', text: 'The other road' }) : null,
      other,
      button({ text: 'Walk this road', style: 'filled', role: 'primary', onTap: () => a.onWalk(node) }),
    ),
  };
}
