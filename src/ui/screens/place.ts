// W19 a place, where a place is studied (off Tonight's card), and the level
// sheet off its itinerary (docs/screens/place.md). The page is headed by the
// card that opened it; the difficulty and Play come next, then the night as
// a road from dusk to dawn (`route.ts`) with the player's record laid over
// it. Tonight's card is said here too, so the two never disagree.

import { CONFIG, PLACES, TIERS, type SceneKind, type Tier } from '../../config.ts';
import { beaten, bestOf, chosenTier, entitled, heldFor, tierOpen, tierWayIn, unlockedPlaces, type Profile } from '../../meta/profile.ts';
import { dayIndex } from '../../meta/daily.ts';
import { dailyKit } from '../../meta/kit.ts';
import { shortName } from '../../meta/people.ts';
import { clockOf, isSiege, lengthOf, levelsOf, nightFor, type Night, type NightNode } from '../../meta/night.ts';
import { portrait } from '../art.ts';
import { el, fill } from '../el.ts';
import { faceOf } from '../faces.ts';
import { count, hhmm, num } from '../format.ts';
import { icon } from '../icon.ts';
import { button, chip, footnote, group, poster, row, sectionHeader, segmented, sheetBody, type PosterTone, type TabId } from '../kit/index.ts';
import type { Screen, ScreenFactory } from '../shell.ts';
import { betweenPage, tierPips, watchPast, type Between } from './between-shell.ts';
import { lodgeStandings } from './standings.ts';
import { placeContracts } from './contracts.ts';
import { forkCards, levelChrome, levelFacts, levelNotes, note, notes } from './level.ts';
import { IN_FULL_GAME } from './fullgame.ts';
import { KIT_NOTE, ballArt, paddleArt } from './loadout.ts';
import { fallenLine } from './people.ts';
import { waveOf } from './run.ts';
import { routeField } from './route.ts';
import './between.css';
import './place.css';

// ── a place, as its card says it (Tonight's deck, and this page's head) ────

/** a night's shape in an eyebrow's width: so many boards a night, between
 *  these hours */
export function shapeOf(place: SceneKind, hours = true): string {
  if (isSiege(place)) return 'Endless';
  const { from, span } = clockOf(place);
  const n = `${count(lengthOf(place), 'board')} a night`;
  return hours ? `${n} · ${hhmm(from)}–${hhmm((from + span) % 24)}` : n;
}

export function lockChip(text: string): HTMLElement {
  return chip(text, 'neutral', icon('lock', 'k-chip__glyph'));
}

/** the difficulties beaten here, as a card's corner */
export function pipsChip(c: Between, place: SceneKind): HTMLElement {
  const pips = chip('', 'neutral', tierPips(c.profile, place));
  pips.classList.add('pl-pips');
  return pips;
}

/** what to say under the difficulty: what the chosen one asks, and the way
 *  into the next one shut */
export function tierNote(c: Between, place: SceneKind, tier: Tier): string {
  const next = TIERS.find((t) => !tierOpen(c.profile, place, t));
  const line = CONFIG.difficulty[tier].line;
  return next ? `${line} ${tierWayIn(next)}.` : `${line} Every difficulty here is open.`;
}

/** the line under a card: the best at the difficulty, and whether it is
 *  beaten — beaten outranks a score, so it never contradicts the pips */
export function factOf(c: Between, place: SceneKind, tier: Tier): { fact: string; factTone: PosterTone } {
  if (isSiege(place)) {
    const best = bestOf(c.profile, place, tier);
    const today = c.profile.siege.day === dayIndex() ? c.profile.siege : null;
    // your place on the day, when the standings have said it: the server's
    // best and rank, never the local best beside it
    const day = c.standings.cached(dayIndex());
    if (day?.you) return { fact: `Best today ${num(day.you.score)} · #${num(day.you.rank)} of ${num(day.total)}`, factTone: day.you.rank <= 3 ? 'gold' : 'plain' };
    if (today && today.best > 0) return { fact: `Best today ${num(today.best)} · wave ${today.wave + 1}`, factTone: 'plain' };
    // …and before you have played, the day itself
    if (day && day.total > 0 && day.top.length) return { fact: `${num(day.total)} on today’s standings · top ${num(day.top[0].score)}`, factTone: 'plain' };
    return { fact: best > 0 ? `Best ever ${num(best)} · not yet played today` : 'Not yet played', factTone: 'plain' };
  }
  const t = CONFIG.difficulty[tier].name;
  const best = bestOf(c.profile, place, tier);
  if (beaten(c.profile, place, tier)) return { fact: best > 0 ? `Beaten on ${t} · best ${num(best)}` : `Beaten on ${t}`, factTone: 'gold' };
  return { fact: best > 0 ? `${t} · best ${num(best)}` : `${t} · not yet beaten`, factTone: 'plain' };
}

/** your fallen is here, said where the place's rule was */
export function fallenHere(c: Between, place: SceneKind): string | null {
  const f = c.profile.fallen;
  return f && f.place === place ? fallenLine(f) : null;
}

/** today's kit, on one row the height of the Segmented it stands in for */
export function todaysKit(): HTMLElement {
  const kit = dailyKit(dayIndex());
  const cell = (art: HTMLElement, name: string): HTMLElement =>
    el('div', 'pl-kit__cell', art, el('span', { class: 'pl-kit__name t-footnote-sb', text: name }));
  return el('div', { class: 'pl-kit', role: 'group', 'aria-label': 'Today’s kit' },
    cell(faceOf(kit.who), shortName(kit.who)),
    cell(ballArt(kit.ball), CONFIG.balls[kit.ball].name),
    cell(paddleArt(kit.paddle), CONFIG.paddles[kit.paddle].name),
  );
}

/** what opens a locked place, in the player's words (`CONFIG.unlocks`); a
 *  place the purchase opens says so first */
function featOf(p: Profile, place: SceneKind): string {
  if (!entitled(p, place)) return IN_FULL_GAME;
  const by = CONFIG.unlocks[place];
  return by ? `Beat ${CONFIG.scenes[by.after].name} on Easy to open it` : 'Open from the start';
}

/** the place this one stands before on the chain: a built one by the unlock
 *  table, else the first still to come that names this one */
function nextAfter(place: SceneKind): string | null {
  const built = PLACES.find((k) => CONFIG.unlocks[k]?.after === place);
  if (built) return CONFIG.scenes[built].name;
  return CONFIG.night.coming.find((c) => c.after === CONFIG.scenes[place].name)?.name ?? null;
}

/** where the place stands on the chain, in one footnote */
function chainLine(p: Profile, place: SceneKind): string {
  if (isSiege(place)) return `${featOf(p, place)}. A board that never ends: the waves climb until you fall, and the score is the point.`;
  const next = nextAfter(place);
  return `${featOf(p, place)}. Easy opens Medium here${next ? ` and ${next}` : ''}; Medium opens Hard.${next ? '' : ' Nothing stands past it yet.'}`;
}

// ── W19 · a place ─────────────────────────────────────────────────────────

export interface PlacePageOpts {
  /** the screen this was pushed over, for the back chevron */
  back: string;
  /** …and the tab it keeps live beneath */
  tab: TabId;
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

function bestTier(p: Profile, place: SceneKind): Tier | null {
  let best: Tier | null = null;
  let at = 0;
  for (const t of TIERS) {
    const n = bestOf(p, place, t);
    if (n > at) { at = n; best = t; }
  }
  return best;
}

/** a record's number: its name, the number, one fact under it */
const stat = (label: string, value: string, sub: string): HTMLElement =>
  el('div', 'pl-stat',
    el('div', { class: 'pl-stat__l t-caption', text: label }),
    el('div', { class: 'pl-stat__n t-title-2', text: value }),
    el('div', { class: 'pl-stat__s t-caption', text: sub }),
  );

export function placePage(c: Between, place: SceneKind, o: PlacePageOpts): Screen {
  const p = c.profile;
  const def = CONFIG.scenes[place];
  const open = unlockedPlaces(p).includes(place);
  const rec = p.stats.places[place];
  const siege = isSiege(place);
  // the difficulty shown: Tonight's run's if it is set here, else the one
  // remembered, and only ever an open one
  let tier: Tier = c.run.place === place && tierOpen(p, place, c.run.tier) ? c.run.tier : chosenTier(p, place);
  // what a shelter pays is the bearer's to say (`paysFor`)
  const bare = c.run.paddleKind === 'hands';

  // ── the head: the card that opened this page ──
  const card = poster({
    art: portrait('places', place),
    eyebrow: shapeOf(place),
    title: def.name,
    corner: !open ? lockChip(entitled(p, place) ? 'Locked' : 'Full game') : siege ? chip('Daily') : pipsChip(c, place),
    line: fallenHere(c, place) ?? def.rule,
    ...factOf(c, place, tier),
    shut: !open,
    hero: true,
  });
  const title = card.el.querySelector<HTMLElement>('.k-poster__title')!;

  /** The itinerary at the difficulty shown, rebuilt in place (`fill`) when
   *  the difficulty changes, so the page does not jump under the thumb. */
  const itinerary = (): HTMLElement => {
    const night = nightFor(place, tier);
    const held = (p.held[place] ?? {})[tier] ?? 0;
    const ended = rec.overruns[tier];
    const route = routeField(night, {
      // this scrolls with the page, and every node's caption and special
      // need their room (the ends by the same arithmetic)
      row: 90,
      top: 40,
      bottom: 62,
      spot: () => ({ scale: 0.84, state: 'ahead', live: false }),
      road: () => '',
      label: (node) => CONFIG.night.types[node.type].label,
      marks: (node) => ({ cleared: ((held >> node.id) & 1) !== 0, ended: ended[node.id] ?? 0 }),
      tap: (node) => () => c.shell.push(() => levelSheet(c, place, night, node, bare)),
      cls: 'rt--page',
    });
    return el('div', { class: 'pl-route', style: `--rt-h: ${route.height}px` },
      el('div', 'pl-route__hours', ...night.layers.map((ids, d) =>
        el('span', { class: 't-caption', style: `top: ${route.y(d)}px`, text: hhmm(night.nodes[ids[0]].hour) }))),
      route.field,
      el('div', 'pl-route__side'),
    );
  };

  /** what the drawing means, under it — said for the difficulty shown */
  const legend = (): string => {
    const held = heldFor(p, place).find((h) => h.tier === tier)!;
    const name = CONFIG.difficulty[tier].name;
    const any = rec.overruns[tier].some((n) => n > 0);
    const cleared = held.at > 0
      ? `${held.at === held.of ? `All ${held.of}` : `${held.at} of ${held.of}`} boards cleared on ${name}, each with a check.`
      : `A board you clear on ${name} gets a check.`;
    return `Tap a board to see what walks in. ${cleared}${any ? ` A red count is nights that ended there on ${name}.` : ''}`;
  };

  // the day's record is today's only while the day is
  const today = siege && p.siege.day === dayIndex() ? p.siege : null;
  // a siege has no itinerary: the page says the climb instead
  const climb = (): HTMLElement => {
    const L = CONFIG.night.siege;
    return group(
      row({ kind: 'plain', title: 'The waves', subtitle: 'Heavier each time, and they never stop.' }),
      row({ kind: 'plain', title: 'A surge', subtitle: `Every ${L.surge.every} waves, one comes harder.` }),
      row({ kind: 'plain', title: 'A rest', subtitle: `Every ${L.rest.every} waves the shield is restored.` }),
      row({ kind: 'plain', title: 'The score', subtitle: 'Every point is worth more the deeper you are.' }),
    );
  };
  const routeSlot = siege ? null : el('div', 'pl-route-slot', itinerary());
  const legendSlot = siege ? null : footnote(legend());

  // ── the dock: the difficulty, a line on it, and Play ──
  const same = (): boolean => c.run.place === place && c.run.tier === tier;
  const play = (): void => {
    // a change remakes the run and lands on Tonight (`onPick`); no change,
    // and this page steps aside for the loadout
    if (same()) c.shell.pop(); else c.onPick(place, tier);
    c.onPlay();
  };
  const shut = !open || c.suspended !== null;
  const playButton = (): HTMLElement => button({ text: 'Play', style: 'filled', role: 'primary', disabled: shut, onTap: play });
  const said = el('p', { class: 'pl-dock__note t-footnote', text: siege ? KIT_NOTE : tierNote(c, place, tier) });
  // a night under way holds the board and the run: shown and disabled
  if (c.suspended) said.textContent = 'Finish or give up the night under way first.';
  else if (!open) said.textContent = `${featOf(p, place)}.`;
  const dockPlay = playButton();
  const dock = el('div', 'pl-dock',
    siege ? todaysKit() : segmented({
      labels: TIERS.map((t) => CONFIG.difficulty[t].name),
      selected: Math.max(0, TIERS.indexOf(tier)),
      disabled: TIERS.map((_, i) => i).filter((i) => !tierOpen(p, place, TIERS[i])),
      onPick: (i) => setTier(TIERS[i]),
    }),
    said,
    dockPlay,
  );
  function setTier(t: Tier): void {
    tier = t;
    card.update(factOf(c, place, t));
    if (!c.suspended && open) said.textContent = tierNote(c, place, t);
    if (routeSlot && legendSlot) {
      fill(routeSlot, itinerary());
      legendSlot.textContent = legend();
    }
  }

  // …and once the dock's Play has scrolled away, the same Play pinned at the
  // foot over the tab bar, so it is never a scroll away; a shut one is not
  // worth the room
  const pin = shut ? null : el('div', { class: 'pl-pin', inert: true }, playButton());
  const pinned = pin ? watchPast(dockPlay, (past) => {
    pin.classList.toggle('is-shown', past);
    pin.inert = !past;
  }) : null;

  // ── your record here: three numbers ──
  const bestHere = Math.max(rec.best, ...TIERS.map((t) => bestOf(p, place, t)));
  const on = bestTier(p, place);
  const record = el('div', 'pl-record',
    siege
      ? stat('Runs', num(rec.nights), today ? `${num(today.runs)} today · ${waveOf(today.wave)}` : 'None today')
      : stat('Nights', num(rec.nights), rec.nights ? `${num(rec.dawns)} reached dawn` : 'None yet'),
    stat(siege ? 'Best run' : 'Best night', bestHere > 0 ? num(bestHere) : '—', siege ? (bestHere > 0 ? 'Best ever' : 'Not yet played') : on ? `on ${CONFIG.difficulty[on].name}` : 'Not yet played'),
    siege
      ? stat('Best today', today && today.best > 0 ? num(today.best) : '—', today && today.best > 0 ? 'Resets at midnight' : 'Not yet today')
      : stat('Put down', num(rec.kills), `${num(rec.breaches)} got through`),
  );

  const screen = betweenPage(c, { id: 'place', title: def.name, back: o.back, tab: o.tab, hero: title },
    el('div', 'pl-head', card.el),
    dock,
    // a siege's page is where its day is read, so the standings lead
    ...(siege ? lodgeStandings(c, o.tab) : [sectionHeader({ title: `The night · ${levelsOf(place)} boards` }), routeSlot, legendSlot]),
    siege ? sectionHeader({ title: 'The climb' }) : null,
    siege ? climb() : null,
    sectionHeader({ title: 'Your record here' }),
    record,
    // a save from before the record has nights it cannot place: say so
    rec.nights === 0 && p.stats.nights > 0 ? footnote(`${siege ? 'Runs' : 'Nights'} here are counted from your next one.`) : null,
    // the contracts written against this place, done ones first
    ...placeContracts(c, place, o.stack),
    sectionHeader({ title: 'The place' }),
    group(
      row({ kind: 'plain', title: def.name, subtitle: def.story }),
      row({ kind: 'plain', title: 'The horde here', subtitle: hordeWords(place) }),
      def.lane ? row({ kind: 'plain', title: 'The lane', subtitle: def.lane.line }) : null,
    ),
    footnote(chainLine(p, place)),
    pin,
  );
  const off = screen.release;
  screen.release = () => { off?.(); pinned?.disconnect(); };
  return screen;
}

// ── the level sheet, off the itinerary ────────────────────────────────────

/** A level, as a sheet: the road preview's shape (`level.ts`) — at a fork
 *  both roads, this one picked — then your record on it at the difficulty
 *  shown. No *Walk this road*: this is a reference, and the road is walked
 *  from the map. */
function levelSheet(c: Between, place: SceneKind, night: Night, node: NightNode, bare: boolean): Screen {
  const p = c.profile;
  const name = CONFIG.difficulty[night.tier].name;
  const roads = night.layers[node.depth].map((id) => night.nodes[id]);
  // a board the Relief held is not cleared
  const heldOn = TIERS.filter((t) => ((((p.held[place] ?? {})[t] ?? 0) >> node.id) & 1) !== 0).map((t) => CONFIG.difficulty[t].name);
  const ended = p.stats.places[place].overruns[night.tier][node.id] ?? 0;
  return {
    id: 'level',
    chrome: {
      sheet: levelChrome(node, `${hhmm(node.hour)} · ${name}`, () => c.shell.pop()),
      scrim: 0.4,
    },
    body: sheetBody(
      roads.length > 1
        // the other road's sheet takes this one's place, quietly
        ? forkCards(roads, node, night.seed, bare, (other) => c.shell.replace(() => levelSheet(c, place, night, other, bare)))
        : levelFacts(node, night.seed, bare),
      notes([
        ...levelNotes(node, night.seed),
        heldOn.length
          ? note({ tone: 'gold', lead: 'Cleared', text: `on ${heldOn.join(', ')}.` })
          : note({ tone: 'plain', lead: 'Not cleared yet.' }),
        ended > 0 ? note({ tone: 'danger', lead: `${count(ended, 'night')} ended here`, text: `on ${name}.` }) : null,
      ]),
    ),
  };
}
