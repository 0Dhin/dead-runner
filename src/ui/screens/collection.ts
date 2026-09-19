// W12 THE COLLECTION, and the pages off it: the shelf pages, W18 Places,
// W19 a place; W13 an item and W22 Drops live in `item.ts`,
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
// survivors — over what there is, with the DIFFICULTIES BEATEN beside it
// (the hour cards until 2026-09-18; they alone read "1 of 1" when the
// collection was five things, and the two are one measure of two).
//
// EVERY LINE HERE IS THE PLAYER'S. The footnotes used to say "rows", "the
// config" and "the bug this replaced" — our notes, shipped. A player owns
// balls and places, not rows.

import { CONFIG, type BallKind, type PaddleKind, type SceneKind, type ZombieType } from '../../config.ts';
import { hordePage } from './horde.ts';
import { TIERS, chosenTier, clearedFor, unlockedBalls, unlockedPaddles, unlockedPlaces, unlockedSurvivors } from '../../meta/profile.ts';
import { clockOf, lengthOf } from '../../meta/night.ts';
import { el } from '../el.ts';
import { hhmm } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, shelf, tile } from '../kit/index.ts';
import { ballTiles, paddleTiles, perkGlyph, survivorArt, type PickActions } from './loadout.ts';
import { PERK_NOTE, ballPage, dropsPage, paddlePage, perkPage, survivorPage } from './item.ts';
import type { Screen } from '../shell.ts';
import { betweenPage, openPage, tierList, tierPips, type Between, type Page } from './between-shell.ts';
import './between.css';

// ── W12 ───────────────────────────────────────────────────────────────────

/** THE DIFFICULTIES BEATEN, everywhere — what the hour cards used to count.
 *  A card said where you had BEEN; this says what you have BEATEN, which is
 *  the thing a campaign makes countable (docs/levels.md). */
function cardCount(c: Between): { at: number; of: number } {
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  let at = 0;
  for (const place of places) at += clearedFor(c.profile, place).filter(Boolean).length;
  return { at, of: places.length * TIERS.length };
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
 *  it, and the difficulties beaten beside it */
function collected(have: number, total: number, cards: { at: number; of: number }): HTMLElement {
  return el('div', 'bt-collected',
    el('div', 'bt-collected__head',
      el('div', { class: 'bt-collected__n t-large-title', text: `${have} of ${total}` }),
      el('div', { class: 'bt-collected__c t-footnote', text: `${cards.at} of ${cards.of} beaten` }),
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
        subtitle: `${unlockedPlaces(p).length} of ${Object.keys(CONFIG.scenes).length + CONFIG.night.coming.length} open · ${cards.at} of ${cards.of} beaten`,
        onTap: () => c.shell.push(() => places(c)),
      }),
      row({
        kind: 'navigation', title: 'The horde',
        subtitle: `${(Object.keys(CONFIG.zombies) as ZombieType[]).filter((t) => (p.stats.killsBy[t] ?? 0) > 0).length} of ${Object.keys(CONFIG.zombies).length} kinds met · how the crowd works`,
        onTap: () => openPage(c, here, hordePage),
      }),
      row({ kind: 'navigation', title: 'Drops', subtitle: 'What falls when a body goes down, and what it does', onTap: () => openPage(c, here, dropsPage) }),
    ),
    footnote('Scrap buys what is on the shelves and never power. Every shield and ball is a trade; a place is earned by beating the one before it, never bought.'),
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

/** what opens a locked place, in the player's words (`CONFIG.unlocks`) — the
 *  same line the coming places carry, derived rather than written twice */
function featOf(place: SceneKind): string {
  const by = CONFIG.unlocks[place];
  return by ? `Beat ${CONFIG.scenes[by.after].name} on Easy to open` : 'Open from the start';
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
          detail: tierPips(c.profile, unlocked ? k : null),
          dim: !unlocked,
          onTap: unlocked ? () => c.shell.push(() => aPlace(c, k)) : undefined,
        });
      }),
      ...CONFIG.night.coming.map((p) => row({
        kind: 'plain',
        title: p.name,
        subtitle: `Beat ${p.after} to open`,
        detail: tierPips(c.profile, null),
        dim: true,
      })),
    ),
    footnote('A place opens by beating the one before it, never by scrap. Each one changes one rule of the lane and nothing else.'),
  );
}

// ── W19 · a place ─────────────────────────────────────────────────────────

export function aPlace(c: Between, place: SceneKind): Screen {
  const def = CONFIG.scenes[place];
  const camp = clockOf(place);
  const open = unlockedPlaces(c.profile).includes(place);
  return betweenPage(c, { id: 'place', title: def.name, back: 'Places', tab: 'collection' },
    el('div', 'bt-rule',
      el('div', { class: 'bt-rule__eyebrow t-section', text: 'What changes here' }),
      el('p', { class: 'bt-rule__line t-body', text: place === 'street' ? 'Nothing. This is the street every other place is measured against, and the only one a new player sees.' : def.rule }),
    ),
    // THE THREE DIFFICULTIES, which is what a place's progress now is: the
    // same seven levels, asked harder. The list says what each one brings
    // and what you have scored on it, and a shut one says what opens it.
    sectionHeader({ title: 'How hard' }),
    tierList(c.profile, place),
    footnote('Beat a difficulty to open the next one here — and beating Easy opens the next place on the map.'),
    sectionHeader({ title: 'The place' }),
    group(
      row({ kind: 'plain', title: def.name, subtitle: def.story }),
      row({ kind: 'value', title: 'The night here', detail: `${lengthOf(place)} boards · ${hhmm(camp.from)} to ${hhmm((camp.from + camp.span) % 24)}` }),
    ),
    // a night under way holds the board and the run; starting another would
    // take both. Shown and disabled, never hidden, so the player learns why
    c.suspended ? footnote('Finish the night under way, or give it up on Tonight, before starting another.') : null,
    button({
      text: 'Play here', style: 'filled', role: 'primary',
      disabled: !open || c.suspended !== null,
      onTap: () => { c.onPick(place, chosenTier(c.profile, place)); c.onTab('tonight'); },
    }),
  );
}
