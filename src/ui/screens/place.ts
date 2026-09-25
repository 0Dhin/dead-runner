// W18 Places and W19 a place, where a place is studied (from the collection
// or Tonight's card), and the level sheet off its itinerary
// (docs/screens/place.md). The route is drawn as an itinerary (`route.ts`),
// with the player's record laid over it (`stats.places`).

import { CONFIG, PLACES, TIERS, type SceneKind, type Tier } from '../../config.ts';
import { beaten, bestOf, chosenTier, entitled, heldFor, placeOrder, tierOpen, tierWayIn, unlockedPlaces, type Profile } from '../../meta/profile.ts';
import { dayIndex } from '../../meta/daily.ts';
import { clockOf, isSiege, lengthOf, nightFor, type Night, type NightNode } from '../../meta/night.ts';
import { el, fill } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, segmented, type TabId } from '../kit/index.ts';
import type { Screen, ScreenFactory } from '../shell.ts';
import { betweenPage, stackOf, statTile, tierPips, type Between, type Page } from './between-shell.ts';
import { lodgeStandings } from './standings.ts';
import { placeContracts } from './contracts.ts';
import { PAYS, hordeLine, levelHead, levelRows, levelSheetBody } from './level.ts';
import { IN_FULL_GAME } from './fullgame.ts';
import { waveOf } from './run.ts';
import { routeField, routeMark } from './route.ts';
import './between.css';
import './place.css';

/** a place's silhouette, its route as a glyph (the same at every difficulty) */
export const placeMark = (place: SceneKind): SVGSVGElement => routeMark(nightFor(place, 'easy'));

/** what opens a locked place, in the player's words (`CONFIG.unlocks`); a
 *  place the purchase opens says so first */
function featOf(p: Profile, place: SceneKind): string {
  if (!entitled(p, place)) return IN_FULL_GAME;
  const by = CONFIG.unlocks[place];
  return by ? `Beat ${CONFIG.scenes[by.after].name} on Easy to open` : 'Open from the start';
}

/** the place this one stands before on the chain: a built one by the unlock
 *  table, else the first still to come that names this one */
function nextAfter(place: SceneKind): string | null {
  const built = PLACES.find((k) => CONFIG.unlocks[k]?.after === place);
  if (built) return CONFIG.scenes[built].name;
  return CONFIG.night.coming.find((c) => c.after === CONFIG.scenes[place].name)?.name ?? null;
}

/** the shape of a night there, in one line: so many boards between these
 *  hours, or the one board that never ends */
export function nightLine(place: SceneKind): string {
  if (isSiege(place)) return 'Endless · one board, for as long as you last';
  const { from, span } = clockOf(place);
  const n = lengthOf(place);
  return `${n} ${n === 1 ? 'board' : 'boards'} · ${hhmm(from)} to ${hhmm((from + span) % 24)}`;
}

// ── W18 · Places ──────────────────────────────────────────────────────────

export function places(c: Between, here: Page[] = []): Screen {
  const open = unlockedPlaces(c.profile);
  const open_ = (k: SceneKind): void => {
    const o: PlacePageOpts = { back: 'Places', tab: 'collection', stack: stackOf([...here, (c2) => placePage(c2, k, o)]) };
    c.shell.push(() => placePage(c, k, o));
  };
  return betweenPage(c, { id: 'places', title: 'Places', back: 'Collection', tab: 'collection' },
    // a list, not a grid: a place is a paragraph and its pips. Every place is
    // on it, those to come as locked rows; each built one leads with its
    // silhouette, which no two places share
    group(
      ...placeOrder().map((k) => {
        const unlocked = open.includes(k);
        return row({
          kind: unlocked ? 'navigation' : 'plain',
          title: CONFIG.scenes[k].name,
          subtitle: unlocked ? CONFIG.scenes[k].rule : featOf(c.profile, k),
          icon: placeMark(k),
          detail: tierPips(c.profile, unlocked ? k : null),
          dim: !unlocked,
          onTap: unlocked ? () => open_(k) : undefined,
        });
      }),
      ...CONFIG.night.coming.map((p) => row({
        kind: 'plain',
        title: p.name,
        subtitle: `Beat ${p.after} to open`,
        // an empty slot keeps the text column where the built rows put it
        icon: el('span', 'pl-mark--none'),
        detail: tierPips(c.profile, null),
        dim: true,
      })),
    ),
  );
}

// ── W19 · a place ─────────────────────────────────────────────────────────

export interface PlacePageOpts {
  /** the screen this was pushed over, for the back chevron */
  back: string;
  /** …and the tab it keeps live beneath */
  tab: TabId;
  /** opened from Tonight's card: the one button goes into the night */
  from?: 'tonight';
  /** the trail to this page, tab first (`stackOf`), so a contract taken here
   *  redraws everything under it */
  stack?: ((c: Between) => ScreenFactory[]) | undefined;
}

/** the horde a place brings, in words: the crowd against the street's */
function hordeWords(place: SceneKind): string {
  const h = CONFIG.scenes[place].horde;
  if (!h) return `Up to ${CONFIG.board.maxBodies} at once.`;
  return `A crowd: ${h.budget}× the street’s, up to ${h.cap} at once, over longer rounds.`;
}

function bestTier(p: Between['profile'], place: SceneKind): Tier | null {
  let best: Tier | null = null;
  let at = 0;
  for (const t of TIERS) {
    const n = bestOf(p, place, t);
    if (n > at) { at = n; best = t; }
  }
  return best;
}

export function placePage(c: Between, place: SceneKind, o: PlacePageOpts): Screen {
  const p = c.profile;
  const def = CONFIG.scenes[place];
  const open = unlockedPlaces(p).includes(place);
  const rec = p.stats.places[place];
  // the difficulty shown: Tonight's run's if it is set here, else the one
  // remembered, and only ever an open one
  let tier: Tier = c.run.place === place && tierOpen(p, place, c.run.tier) ? c.run.tier : chosenTier(p, place);

  /** The itinerary at the difficulty shown, rebuilt in place (`fill`) when
   *  the difficulty changes, so the page does not jump under the thumb. */
  const itinerary = (): HTMLElement => {
    const night = nightFor(place, tier);
    const held = (p.held[place] ?? {})[tier] ?? 0;
    const route = routeField(night, {
      // 72 and nodes at 0.8: this scrolls with the page, and every node's
      // caption needs its room (the ends by the same arithmetic)
      row: 72,
      top: 34,
      bottom: 56,
      spot: (node) => ({ scale: 0.8, state: ((held >> node.id) & 1) ? 'taken' : 'ahead', live: false }),
      road: () => '',
      label: (node) => CONFIG.night.types[node.type].label,
      tap: (node) => () => c.shell.push(() => levelSheet(c, place, night, node)),
      cls: 'rt--page',
    });
    const column = (cls: string, text: (depth: number, ids: number[]) => string | null): HTMLElement =>
      el('div', `pl-route__col ${cls}`, ...night.layers.map((ids, d) => {
        const t = text(d, ids);
        return t ? el('span', { class: 't-caption', style: `top: ${route.y(d)}px`, text: t }) : null;
      }));
    const ended = night.layers.map((ids) => ids.reduce((n, id) => n + (rec.overruns[id] ?? 0), 0));
    return el('div', { class: 'pl-route', style: `--rt-h: ${route.height}px` },
      column('pl-route__hours', (_, ids) => hhmm(night.nodes[ids[0]].hour)),
      route.field,
      column('pl-route__ended', (d) => ended[d] > 0 ? `${ended[d]} ended` : null),
    );
  };

  /** what the drawing means, under it — said for the difficulty shown */
  const legend = (): string => {
    const any = rec.overruns.some((n) => n > 0);
    const held = heldFor(p, place).find((h) => h.tier === tier)!;
    const ring = held.at > 0
      ? `A ring is a board you have cleared on ${CONFIG.difficulty[tier].name}.`
      : `A board you clear on ${CONFIG.difficulty[tier].name} wears a ring.`;
    return `Tap a board to see what walks in. ${ring}${any ? ' A red count is nights that ended there.' : ''}`;
  };

  // a siege has no itinerary: the page says the climb instead
  const siege = isSiege(place);
  // the day's record is today's only while the day is
  const today = siege && p.siege.day === dayIndex() ? p.siege : null;
  const climb = (): HTMLElement => {
    const L = CONFIG.night.siege;
    return group(
      row({ kind: 'plain', title: 'The waves', subtitle: 'Heavier each time, and they never stop.' }),
      row({ kind: 'plain', title: 'A surge', subtitle: `Every ${L.surge.every} waves, one comes harder.` }),
      row({ kind: 'plain', title: 'A rest', subtitle: `Every ${L.rest.every} waves the shield is restored.` }),
      row({ kind: 'plain', title: 'The score', subtitle: 'Every point is worth more the deeper you are.' }),
    );
  };
  const routeSlot = siege ? climb() : el('div', 'pl-route-slot', itinerary());
  const legendSlot = siege ? null : footnote(legend());
  const setTier = (t: Tier): void => {
    tier = t;
    if (siege || !legendSlot) return;
    fill(routeSlot, itinerary());
    legendSlot.textContent = legend();
  };

  // the three difficulties: what each asks, the best on it, how many levels
  // held by hand, and what opens a shut one (dim, never hidden)
  const tiers = group(...TIERS.map((t) => {
    const isOpen = tierOpen(p, place, t);
    const best = bestOf(p, place, t);
    const won = beaten(p, place, t);
    const held = heldFor(p, place).find((h) => h.tier === t)!;
    const hand = held.at > 0 ? ` ${held.at} of ${held.of} boards cleared.` : '';
    return row({
      kind: 'value',
      title: CONFIG.difficulty[t].name,
      subtitle: isOpen ? `${won ? 'Beaten.' : CONFIG.difficulty[t].line}${hand}` : `${tierWayIn(t)}.`,
      detail: best > 0 ? `Best ${num(best)}` : isOpen ? 'Not yet played' : 'Locked',
      detailTone: won ? 'gold' : undefined,
      dim: !isOpen,
    });
  }));

  const bestHere = Math.max(rec.best, ...TIERS.map((t) => bestOf(p, place, t)));
  const on = bestTier(p, place);
  const next = nextAfter(place);
  const same = c.run.place === place && c.run.tier === tier;

  return betweenPage(c, { id: 'place', title: def.name, back: o.back, tab: o.tab },
    el('div', 'pl-head',
      // one word: a night is so many boards deep
      el('div', { class: 'pl-head__where t-section', text: nightLine(place) }),
      el('p', { class: 'pl-head__rule t-body', text: def.rule }),
    ),
    // the picker rides above the drawing it changes; a siege has none
    isSiege(place) ? null : el('div', 'pl-pick', segmented({
      labels: TIERS.map((t) => CONFIG.difficulty[t].name),
      selected: Math.max(0, TIERS.indexOf(tier)),
      disabled: TIERS.map((_, i) => i).filter((i) => !tierOpen(p, place, TIERS[i])),
      onPick: (i) => setTier(TIERS[i]),
    })),
    routeSlot,
    legendSlot,
    // a siege's page is where its day is read, so the standings lead
    ...(siege ? lodgeStandings(c, o.tab) : []),
    sectionHeader({ title: 'Your record here' }),
    el('div', 'bt-stats',
      siege
        ? statTile('Runs', num(rec.nights), today ? `${num(today.runs)} today · ${waveOf(today.wave)} at the deepest` : 'None today')
        : statTile('Nights', num(rec.nights), rec.nights ? `${num(rec.dawns)} reached dawn` : 'None yet'),
      statTile(siege ? 'Best run' : 'Best night', bestHere > 0 ? num(bestHere) : '—', siege ? (bestHere > 0 ? 'Best ever' : 'Not yet played') : on ? `on ${CONFIG.difficulty[on].name}` : 'Not yet played'),
      siege
        ? statTile('Best today', today && today.best > 0 ? num(today.best) : '—', today && today.best > 0 ? 'Resets at midnight' : 'Not yet played today')
        : statTile('Boards', num(rec.boards), rec.nights ? `${(rec.boards / rec.nights).toFixed(1)} a night` : 'None yet'),
      statTile('Put down', num(rec.kills), `${num(rec.breaches)} got through`),
    ),
    // a save from before the record has nights it cannot place: say so
    rec.nights === 0 && p.stats.nights > 0 ? footnote(`${siege ? 'Runs' : 'Nights'} here are counted from your next one.`) : null,
    isSiege(place) ? null : sectionHeader({ title: 'How hard' }),
    isSiege(place) ? null : tiers,
    // the contracts written against this place, done ones first
    ...placeContracts(c, place, o.stack),
    sectionHeader({ title: 'The place' }),
    group(
      row({ kind: 'plain', title: def.name, subtitle: def.story }),
      row({ kind: 'plain', title: 'The horde here', subtitle: hordeWords(place) }),
      def.lane ? row({ kind: 'plain', title: 'The lane', subtitle: def.lane.line }) : null,
    ),
    sectionHeader({ title: 'The chain' }),
    group(
      row({ kind: 'plain', title: 'What opens it', subtitle: `${featOf(p, place)}.` }),
      isSiege(place)
        ? row({ kind: 'plain', title: 'What it is', subtitle: 'A board that never ends. The waves climb until you fall, and the score is the point — the day’s best, and the best ever.' })
        : row({
          kind: 'plain', title: 'What beating it opens',
          subtitle: `Easy opens Medium here${next ? ` and ${next}` : ''}. Medium opens Hard.${next ? '' : ' Nothing stands past it yet.'}`,
        }),
    ),
    // a night under way holds the board and the run: shown and disabled
    c.suspended ? footnote('Finish or give up the night under way first.') : null,
    button({
      text: o.from === 'tonight' ? 'Play' : 'Play here',
      style: 'filled', role: 'primary',
      disabled: !open || c.suspended !== null,
      onTap: () => {
        if (o.from === 'tonight') {
          // from the card: a change remakes the run and lands on Tonight
          // (`onPick`); no change, and this page steps aside for the loadout
          if (same) c.shell.pop(); else c.onPick(place, tier);
          c.onPlay();
        } else {
          c.onPick(place, tier);
          c.onTab('tonight');
        }
      },
    }),
  );
}

// ── the level sheet, off the itinerary ────────────────────────────────────

/** the other road at this level's fork, as a row that opens its sheet */
function otherLevel(c: Between, place: SceneKind, night: Night, node: NightNode): HTMLElement | null {
  const other = night.layers[node.depth].map((id) => night.nodes[id]).find((n) => n.id !== node.id);
  if (!other) return null;
  const def = CONFIG.night.types[other.type];
  const pay = PAYS[def.pays];
  return group(row({
    kind: 'navigation',
    title: other.hard ? `${def.label} · the hard road` : def.label,
    subtitle: hordeLine(other, night.seed),
    chip: other.hard ? chip('Hard', 'danger') : pay ? chip(pay.text, pay.tone) : undefined,
    onTap: () => { c.shell.pop(); c.shell.push(() => levelSheet(c, place, night, other)); },
  }));
}

/** A level, as a sheet: W6's shape (`level.ts`), then your record on it. No
 *  *Walk this road*: this is a reference, and the road is walked from the map. */
function levelSheet(c: Between, place: SceneKind, night: Night, node: NightNode): Screen {
  const p = c.profile;
  const heldOn = TIERS.filter((t) => ((((p.held[place] ?? {})[t] ?? 0) >> node.id) & 1) !== 0).map((t) => CONFIG.difficulty[t].name);
  const ended = p.stats.places[place].overruns[node.id] ?? 0;
  return {
    id: 'level',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: levelSheetBody(node,
      levelHead(node, `Board ${node.depth + 1} of ${night.layers.length} · ${hhmm(node.hour)} · ${CONFIG.difficulty[night.tier].name}`),
      group(...levelRows(node, night.seed)),
      sectionHeader({ title: 'Your record' }),
      group(
        // a board the Relief held is not cleared
        row({ kind: 'value', title: 'Cleared', detail: heldOn.length ? heldOn.join(' · ') : 'Not yet' }),
        row({ kind: 'value', title: 'Nights ended here', detail: ended > 0 ? num(ended) : 'None' }),
      ),
      otherLevel(c, place, night, node) ? el('div', { class: 'lv-other t-section', text: 'The other road' }) : null,
      otherLevel(c, place, night, node),
      el('div', 'lv-foot',
        button({ text: `Back to ${CONFIG.scenes[place].name}`, style: 'plain', role: 'secondary', onTap: () => c.shell.pop() }),
      ),
    ),
  };
}
