// W12 THE COLLECTION, and the pages off it: the shelf pages, W18 Places,
// W19 a place, W20 Practice; W13 an item and W22 Drops live in `item.ts`,
// W14 The horde in `horde.ts` (docs/ui.md, plan §8 P7 · reworked 2026-09-17).
//
// THE HUB IS SHELVES, NOT A SWITCH. It used to be one segmented control
// showing one of three shelves; now every table is on the page at once as
// a horizontal Shelf (`ui/kit/shelf.ts`) under its own header, with the
// count earned in the header and *See all* to the shelf's full grid. A tile
// OPENS ITS PAGE — equipping and buying live behind that page's one
// button — because a shelf you can only look at is what makes a collection
// feel like one, and a row that grows into upgrades needs a page to grow on.
//
// WHO YOU ARE comes first: the survivor (`CONFIG.survivors`) as a row with
// their art, above the shelves — a table of one today, laid so that a second
// is a row and not a code path.
//
// THE COLLECTOR'S NUMBER is what is yours to take in — shields, balls and
// survivors — over what there is, with the hour cards beside it; the cards
// alone read "1 of 1" when the collection was five things, and with fifteen
// they are one measure of two.
//
// EVERY LINE HERE IS THE PLAYER'S. The footnotes used to say "rows", "the
// config" and "the bug this replaced" — our notes, shipped. A player owns
// balls and places, not rows.

import { CONFIG, type BallKind, type PaddleKind, type SceneKind, type ZombieType } from '../../config.ts';
import { hordePage } from './horde.ts';
import { bandsOf, cardsFor, unlockedBalls, unlockedPaddles, unlockedPlaces, unlockedSurvivors } from '../../meta/profile.ts';
import { el, fill } from '../el.ts';
import { hhmm } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, segmented, shelf, tile } from '../kit/index.ts';
import { ballTiles, paddleTiles, perkGlyph, survivorArt, type PickActions } from './loadout.ts';
import { PERK_NOTE, ballPage, dropsPage, paddlePage, perkPage, survivorPage } from './item.ts';
import type { Screen } from '../shell.ts';
import { bandList, betweenPage, openPage, type Between, type Page } from './between-shell.ts';
import './between.css';

// ── W12 ───────────────────────────────────────────────────────────────────

/** hour cards: a pip per place per band, earned by being there */
function cardCount(c: Between): { at: number; of: number } {
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  let at = 0;
  for (const place of places) at += cardsFor(c.profile, place).filter(Boolean).length;
  return { at, of: places.length * CONFIG.night.bands.length };
}

/** the perk pool as tiles: the footprint glyph every card leads with, and
 *  the tier said as odds. A perk is never owned or bought — it is drafted
 *  on the road — so the shelf is a REFERENCE and every tile opens its page */
function perkTiles(a: PickActions<string>): HTMLElement[] {
  return Object.entries(CONFIG.perks).map(([id, def]) => {
    const t = PERK_NOTE[def.tier];
    return tile({
      name: def.name,
      line: def.line,
      state: 'owned',
      note: t.text,
      noteTone: t.tone,
      art: perkGlyph(def.slot, true),
      onTap: () => a.onOpen?.(id),
    });
  });
}

/** THE COLLECTOR'S NUMBER: what is yours over what there is, a hairline of
 *  it, and the hour cards beside */
function collected(have: number, total: number, cards: { at: number; of: number }): HTMLElement {
  return el('div', 'bt-collected',
    el('div', 'bt-collected__head',
      el('div', { class: 'bt-collected__n t-large-title', text: `${have} of ${total}` }),
      el('div', { class: 'bt-collected__c t-footnote', text: `${cards.at} of ${cards.of} hour cards` }),
    ),
    el('div', { class: 'bt-collected__l t-subhead', text: 'shields, balls and survivors yours to take in' }),
    el('div', 'bt-collected__bar', el('i', { style: `width: ${Math.round((have / Math.max(1, total)) * 100)}%` })),
  );
}

export const collection: Page = (c, here) => {
  const p = c.profile;
  const who = CONFIG.survivors[p.survivor];
  const have = { paddles: unlockedPaddles(p).length, balls: unlockedBalls(p).length, survivors: unlockedSurvivors(p).length };
  const of = {
    paddles: Object.keys(CONFIG.paddles).length,
    balls: Object.keys(CONFIG.balls).length,
    survivors: Object.keys(CONFIG.survivors).length,
    perks: Object.keys(CONFIG.perks).length,
  };
  const cards = cardCount(c);
  const browse = <K extends string>(page: (k: K) => Page): PickActions<K> => ({ onOpen: (k) => openPage(c, here, page(k)) });

  return betweenPage(c, { id: 'collection', title: 'Collection' },
    collected(have.paddles + have.balls + have.survivors, of.paddles + of.balls + of.survivors, cards),
    sectionHeader({ title: 'Survivor' }),
    group(row({
      kind: 'navigation',
      title: who.name,
      subtitle: who.ability ? who.ability.line : 'No trick and no edge. The shield, the ball, and nerve.',
      icon: survivorArt(p.survivor),
      chip: chip('Equipped', 'state'),
      onTap: () => openPage(c, here, survivorPage(p.survivor)),
    })),
    // SHIELD is the player's word for the code's paddle row, everywhere on
    // screen. Every shield and every ball is a SIDEGRADE (docs/night.md):
    // what a shelf holds is a different skill to be tested, never a
    // stronger player
    sectionHeader({ title: `Shields · ${have.paddles} of ${of.paddles}`, action: { text: 'See all', onTap: () => openPage(c, here, shieldsPage) } }),
    shelf(paddleTiles(p, c.run.paddleKind, browse<PaddleKind>(paddlePage))),
    sectionHeader({ title: `Balls · ${have.balls} of ${of.balls}`, action: { text: 'See all', onTap: () => openPage(c, here, ballsPage) } }),
    shelf(ballTiles(p, c.run.ballKind, browse<BallKind>(ballPage))),
    sectionHeader({ title: `Perks · ${of.perks} in the pool`, action: { text: 'See all', onTap: () => openPage(c, here, perksPage) } }),
    shelf(perkTiles(browse<string>(perkPage))),
    sectionHeader({ title: 'More' }),
    group(
      row({
        kind: 'navigation', title: 'Places',
        subtitle: `${unlockedPlaces(p).length} of ${Object.keys(CONFIG.scenes).length + CONFIG.night.coming.length} open · ${cards.at} of ${cards.of} hour cards`,
        onTap: () => c.shell.push(() => places(c)),
      }),
      row({
        kind: 'navigation', title: 'The horde',
        subtitle: `${(Object.keys(CONFIG.zombies) as ZombieType[]).filter((t) => (p.stats.killsBy[t] ?? 0) > 0).length} of ${Object.keys(CONFIG.zombies).length} kinds met · how the crowd works`,
        onTap: () => openPage(c, here, hordePage),
      }),
      row({ kind: 'navigation', title: 'Drops', subtitle: 'What falls when a body goes down, and what it does', onTap: () => openPage(c, here, dropsPage) }),
      row({ kind: 'navigation', title: 'Practice', subtitle: 'Any place, any hour. Pays nothing.', onTap: () => c.shell.push(() => practice(c)) }),
    ),
    footnote('Scrap buys what is on the shelves and never power. Every shield and ball is a trade; a place is earned by how deep into a night you get, never bought.'),
  );
};

// ── the shelf pages: a table in full ─────────────────────────────────────

/** every row of a table as a grid, off *See all*. The same tiles the hub's
 *  shelf shows, so the two can never disagree about a row */
function shelfPage(id: string, title: string, tiles: (c: Between, here: Page[]) => HTMLElement[], note: string): Page {
  const page: Page = (c, here) => betweenPage(c, { id, title, back: 'Collection', tab: 'collection' },
    el('div', 'bt-grid', ...tiles(c, here)),
    footnote(note),
  );
  return page;
}

const shieldsPage = shelfPage('shields', 'Shields',
  (c, here) => paddleTiles(c.profile, c.run.paddleKind, { onOpen: (k) => openPage(c, here, paddlePage(k)) }),
  'Every shield tests a different skill. None is stronger, and each has a page.');
const ballsPage = shelfPage('balls', 'Balls',
  (c, here) => ballTiles(c.profile, c.run.ballKind, { onOpen: (k) => openPage(c, here, ballPage(k)) }),
  'Every ball tests a different skill. None is stronger, and each has a page.');
const perksPage = shelfPage('perks', 'Perks',
  (c, here) => perkTiles({ onOpen: (id) => openPage(c, here, perkPage(id)) }),
  'Drafted on the road, three at a time, and gone at dawn. The note under each is how often the road offers it.');

// ── W18 · Places ──────────────────────────────────────────────────────────

/** the row of hour-card pips a place has — W19's row of three, in miniature */
function pips(c: Between, place: SceneKind | null): HTMLElement {
  const got = place ? cardsFor(c.profile, place) : CONFIG.night.bands.map(() => false);
  return el('div', { class: 'bt-cards', 'aria-label': 'hour cards' },
    ...got.map((on) => el('i', on ? 'on' : '')));
}

/** what opens a locked place, in the player's words (`CONFIG.unlocks`) —
 *  the same line the coming places carry, derived rather than written twice */
function featOf(place: SceneKind): string {
  const by = CONFIG.unlocks[place];
  if (!by) return 'Open from the start';
  if (by.hour !== undefined) return `Reach ${hhmm((CONFIG.night.from + by.hour) % 24)} to unlock`;
  if (by.nests !== undefined) return by.nests === 1 ? 'Clear a Nest to unlock' : `Clear ${by.nests} Nests to unlock`;
  if (by.dawns !== undefined) return by.dawns === 1 ? 'Survive to morning to unlock' : `Reach ${by.dawns} dawns to unlock`;
  return 'Locked';
}

export function places(c: Between): Screen {
  const open = unlockedPlaces(c.profile);
  const all = Object.keys(CONFIG.scenes) as SceneKind[];
  return betweenPage(c, { id: 'places', title: 'Places', back: 'Collection', tab: 'collection' },
    // a LIST, not a grid: a place is a paragraph and a set of pips, and a tile
    // would have nowhere to put the one rule. Every place is on it — the four
    // still to come are locked rows with the feat that opens them, which is
    // what the list is FOR: it says what there is to reach.
    group(
      ...all.map((k) => {
        const unlocked = open.includes(k);
        return row({
          kind: unlocked ? 'navigation' : 'plain',
          title: CONFIG.scenes[k].name,
          subtitle: unlocked ? CONFIG.scenes[k].rule : featOf(k),
          detail: pips(c, k),
          dim: !unlocked,
          onTap: unlocked ? () => c.shell.push(() => aPlace(c, k)) : undefined,
        });
      }),
      ...CONFIG.night.coming.map((p) => row({
        kind: 'plain',
        title: p.name,
        subtitle: p.feat,
        detail: pips(c, null),
        dim: true,
      })),
    ),
    footnote('A place opens by how deep into a night you get, never by scrap. Each one changes one rule of the lane and nothing else.'),
  );
}

// ── W19 · a place ─────────────────────────────────────────────────────────

export function aPlace(c: Between, place: SceneKind): Screen {
  const def = CONFIG.scenes[place];
  const got = cardsFor(c.profile, place);
  return betweenPage(c, { id: 'place', title: def.name, back: 'Places', tab: 'collection' },
    el('div', 'bt-rule',
      el('div', { class: 'bt-rule__eyebrow t-section', text: 'What changes here' }),
      el('p', { class: 'bt-rule__line t-body', text: place === 'street' ? 'Nothing. This is the street every other place is measured against, and the only one a new player sees.' : def.rule }),
    ),
    sectionHeader({ title: 'Hour cards' }),
    bandList(got, 'Earned'),
    footnote('An hour card is earned by playing a place in that band. Practice does not earn one.'),
    sectionHeader({ title: 'The place' }),
    group(
      row({ kind: 'plain', title: def.name, subtitle: def.story }),
    ),
    // a night under way holds the board and the run; a practice board would
    // take both. Shown and disabled, never hidden, so the player learns why
    c.suspended ? footnote('Finish the night under way, or give it up on Tonight, before practising.') : null,
    button({ text: 'Practice here', style: 'filled', role: 'primary', disabled: c.suspended !== null, onTap: () => c.onPractice(place, bandsOf(place)[0]) }),
  );
}

// ── W20 · Practice ────────────────────────────────────────────────────────

/** The only place a player picks a level. Unscored, and it pays nothing at
 *  all — which is what keeps the collection fillable only by real nights and
 *  the daily a fair contest. What it gives instead is the thing a skill
 *  player actually wants: the same board until it stops costing you balls.
 *  That it pays nothing is said ONCE, in the footnote; it was three rows of
 *  "Nothing". */
export function practice(c: Between): Screen {
  const open = unlockedPlaces(c.profile);
  const all = Object.keys(CONFIG.scenes) as SceneKind[];
  let place = open[0];
  let band = bandsOf(place)[0];

  // the hour picker is rebuilt when the place changes, because WHICH bands are
  // greyed is the place's answer and not a constant
  const hours = el('div', 'bt-hours');
  const rows = new Map<SceneKind, HTMLElement>();

  const pickPlace = (k: SceneKind): void => {
    place = k;
    if (!bandsOf(place).includes(band)) band = bandsOf(place)[0];
    draw();
  };

  const draw = (): void => {
    for (const [k, node] of rows) node.classList.toggle('bt-chosen', k === place);
    const can = bandsOf(place);
    fill(hours, segmented({
      labels: CONFIG.night.bands.map((b) => b.name),
      selected: band,
      // a band a place cannot open at is SHOWN and disabled, never hidden, so
      // the player learns the place's shape (docs/night.md)
      disabled: CONFIG.night.bands.map((_, i) => i).filter((i) => !can.includes(i)),
      onPick: (i) => { band = i; },
    }));
  };

  for (const k of all) {
    const unlocked = open.includes(k);
    const node = row({
      // a Value row, not Navigation: this picker SELECTS, and a chevron on it
      // would promise a screen behind it. A locked place is not a choice at
      // all, so it gets no action either.
      kind: 'value',
      title: CONFIG.scenes[k].name,
      subtitle: bandsOf(k).length === CONFIG.night.bands.length
        ? 'Opens at every hour'
        : bandsOf(k).map((i) => CONFIG.night.bands[i].name).join(' · '),
      detail: unlocked ? undefined : 'Locked',
      dim: !unlocked,
      onTap: unlocked ? () => pickPlace(k) : undefined,
    });
    rows.set(k, node);
  }
  draw();

  return betweenPage(c, { id: 'practice', title: 'Practice', back: 'Collection', tab: 'collection' },
    sectionHeader({ title: 'Place' }),
    group(...rows.values()),
    sectionHeader({ title: 'Hour' }),
    hours,
    // A NIGHT UNDER WAY BLOCKS PRACTICE (2026-09-17): there is one board
    // and one run in the app, and the night waiting on Tonight holds both.
    // The button stays, disabled, with the reason — the same rule the
    // hour bands follow. Stashing a night to practise beside it was the
    // alternative, and two runs in flight is the kind of state that leaks.
    footnote(c.suspended
      ? 'A night is under way. Finish it, or give it up on Tonight, before practising.'
      : 'Practice pays nothing: no scrap, no finds, no hour cards. It never spends today’s attempt.'),
    button({ text: 'Start practice', style: 'filled', role: 'primary', disabled: c.suspended !== null, onTap: () => c.onPractice(place, band) }),
  );
}
