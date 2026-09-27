// W5 The Night — the run map — and W6, the road preview off it
// (docs/screens/map.md). Start at the top and Dawn at the bottom, so the road
// to choose moves down toward the thumb. The drawing is `route.ts`'s; this
// hands it the state. The tint is the road taken and red the hard road; a
// token's own colour is what it holds.

import { BALL_KINDS, CONFIG } from '../../config.ts';
import { boardFor, goodOn } from '../../meta/board.ts';
import { clockOf, type NightNode } from '../../meta/night.ts';
import { foundRow, type Ahead, type Run } from '../../meta/run.ts';
import { person, shortName, type Person } from '../../meta/people.ts';
import { besideBall } from '../../meta/record.ts';
import { el } from '../el.ts';
import { faceOf } from '../faces.ts';
import { count, cssHex, hhmm, num } from '../format.ts';
import { button, chip, group, row, sheetBody, type NodeState } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { forkCards, levelChrome, levelFacts, levelNotes, note, notes } from './level.ts';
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
  /** a road is taken only if both its ends are on the path, the last of it
   *  drawn in as the map arrives; the roads out of where you are stand up,
   *  being the only ones that can be tapped */
  const road = (from: NightNode, to: NightNode): RoadState => {
    if (walked.has(from.id) && walked.has(to.id)) return to.id === run.node.id ? 'arrived' : 'on';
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
          // the ball in play and what is left in the bag beside it
          subtitle: bagLine(run),
          detail: CONFIG.paddles[run.paddleKind].name,
          onTap: a.onLoadout,
        })),
        el('div', { class: 'ng-hint t-footnote', text: run.node.roads.length > 1 ? 'Two roads. Tap one to see what is down it.' : 'Tap the road ahead.' }),
      ),
    ),
  };
}

// ── W6 ────────────────────────────────────────────────────────────────────

/** the fallen on this board, said where the road is chosen: holding out,
 *  to be brought home by clearing it, or turned, to be put down */
function fallenNote(run: Run, who: Person | null): HTMLElement | null {
  const f = run.fallen;
  if (!f) return null;
  const name = who ? shortName(who) : 'Your fallen';
  const what = carried(f);
  const art = who ? faceOf(who) : null;
  return f.turned
    ? note({ tone: 'danger', art, lead: `${name} has turned.`, text: `Walks with them, carrying ${what}. Put them down to take it back.`, chip: chip('Turned', 'danger') })
    : note({ tone: 'tint', art, lead: `${name} is holding out here.`, text: `Clear this board yourself to bring them home, with ${what}.`, chip: chip('Missing', 'tint') });
}

/** the ball in play, and what the bag holds beside it: "Frost · Bag ·
 *  Wildfire ×2" */
const bagLine = (run: Run): string => {
  const left = packLine(besideBall(run.carried, run.ballKind));
  return `${CONFIG.balls[run.ballKind].name} · ${left ? `Bag · ${left}` : 'the bag empty'}`;
};

/** a ball the bag holds that suits this board, said only when there is one:
 *  the ball is switched on the shield before a serve, so this is a fact, not
 *  a choice. None on a siege, which carries the day's ball alone. */
function goodHere(run: Run, node: NightNode): HTMLElement | null {
  if (run.siege) return null;
  const board = boardFor(run.seed, node);
  const good = BALL_KINDS.filter((b) => b !== 'standard' && run.carried[b] > 0 && goodOn(b, node, board));
  if (!good.length) return null;
  return note({
    tone: 'tint',
    art: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(CONFIG.balls[good[0]].core)}` }),
    lead: 'Good here:',
    text: `${good.map((b) => CONFIG.balls[b].name).join(', ')}, in the bag.`,
  });
}

/** What the Scout saw down this road, in the find's and the trader's own
 *  words. A shelter says who is there or that nobody is; a draft is never
 *  seen ahead, since it is dealt off what the board spends. */
function aheadNotes(seen: Ahead, node: NightNode): HTMLElement[] {
  const out: HTMLElement[] = [];
  const found = seen.find ? foundRow(seen.find) : null;
  if (found) out.push(note({ tone: 'tint', lead: `${found.def.name}.`, text: `${found.kind === 'paddle' ? 'A shield' : 'A ball'}, found here and yours for good.` }));
  else if (seen.cache) out.push(note({ tone: 'tint', lead: `${CONFIG.balls[seen.cache.ball].name} ×${seen.cache.n}.`, text: 'A cache, into the bag.' }));
  else if (seen.scrap !== null) out.push(note({ tone: 'tint', lead: `${num(seen.scrap)} scrap.`, text: 'Nothing left here to find.' }));
  if (seen.wares) out.push(note({ tone: 'tint', lead: 'The trader’s stall.', text: seen.wares.map((w) => `${wareName(w)} for ${num(w.price)}`).join(' · ') }));
  if (seen.stranger !== null) {
    const who = person(seen.stranger, { joined: 'shelter' });
    out.push(note({
      tone: 'state', art: faceOf(who), lead: 'Someone is sheltering here.',
      text: `${kindName(who)} ${CONFIG.roles[who.role].word}. Clear it yourself, and they come home at dawn if there is a bunk.`,
      chip: chip('Stranger', 'state'),
    }));
  } else if (node.type === 'shelter') out.push(note({ tone: 'plain', lead: 'Nobody is sheltering here.' }));
  return out;
}

/** A road before it is walked: its three facts, or at a fork both roads side
 *  by side; then only what is out of the ordinary; then the way down it. */
function nodePreview(run: Run, node: NightNode, a: NightActions, shell: Shell): Screen {
  const bare = run.paddleKind === 'hands';
  const roads = run.node.roads.map((id) => run.night.nodes[id]);
  const held = a.holds?.(node) === true;

  return {
    id: 'preview',
    chrome: { sheet: levelChrome(node, `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}`, () => shell.pop()), scrim: 0.4 },
    body: sheetBody(
      roads.length > 1
        // the other road's sheet takes this one's place, quietly
        ? forkCards(roads, node, run.seed, bare, (other) => shell.replace(() => nodePreview(run, other, a, shell)))
        : levelFacts(node, run.seed, bare),
      notes([
        // the fallen first, when they are down this road: it is the reason
        run.fallenOn(node) ? fallenNote(run, a.fallen ?? null) : null,
        ...levelNotes(node, run.seed),
        // a board the Relief holds banks nothing, and opens no bag
        held ? note({ tone: 'neutral', lead: 'The Relief holds it.', text: 'You have cleared this board, so it plays itself on the Standard and counts for nothing.', chip: chip('Relief', 'neutral') }) : null,
        ...(a.ahead ? aheadNotes(a.ahead(node), node) : []),
        held ? null : goodHere(run, node),
      ]),
      button({ text: 'Walk this road', style: 'filled', role: 'primary', onTap: () => a.onWalk(node) }),
    ),
  };
}
