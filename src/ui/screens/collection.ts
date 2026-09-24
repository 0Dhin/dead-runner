// W12 THE COLLECTION, and the pages off it: the shelf pages; W13 an item
// and W22 Drops live in `item.ts`, W14 The horde in `horde.ts`, W18 Places
// and W19 a place in `place.ts` (docs/ui.md, plan §8 P7 · reworked
// 2026-09-17).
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

import { BALL_KINDS, CONFIG, PADDLE_KINDS, PERK_IDS, PLACES, SURVIVOR_KINDS, ZOMBIE_TYPES, type BallKind, type PaddleKind } from '../../config.ts';
import { hordePage } from './horde.ts';
import { places } from './place.ts';
import { ballsIn, beatable, clearedFor, unlockedBalls, unlockedPaddles, unlockedPlaces, unlockedSurvivors } from '../../meta/profile.ts';
import { el } from '../el.ts';
import { chip, footnote, group, row, sectionHeader, shelf, tile } from '../kit/index.ts';
import { ballTiles, paddleTiles, perkGlyph, survivorArt, type PickActions } from './loadout.ts';
import { PERK_NOTE, ballPage, dropsPage, packPage, paddlePage, perkPage, survivorPage } from './item.ts';
import { betweenPage, equippedRows, openPage, type Between, type Page } from './between-shell.ts';
import './between.css';

// ── W12 ───────────────────────────────────────────────────────────────────

/** THE DIFFICULTIES BEATEN, everywhere — what the hour cards used to count.
 *  A card said where you had BEEN; this says what you have BEATEN, which is
 *  the thing a campaign makes countable (docs/levels.md). */
function cardCount(c: Between): { at: number; of: number } {
  let at = 0;
  for (const place of PLACES) at += clearedFor(c.profile, place).filter(Boolean).length;
  return { at, of: beatable() };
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
    el('div', { class: 'bt-collected__l t-subhead', text: 'collected' }),
    el('div', 'bt-collected__bar', el('i', { style: `width: ${Math.round((have / Math.max(1, total)) * 100)}%` })),
  );
}

export const collection: Page = (c, here) => {
  const p = c.profile;
  const who = CONFIG.survivors[p.survivor];
  const have = { paddles: unlockedPaddles(p).length, balls: unlockedBalls(p).length, survivors: unlockedSurvivors(p).length };
  const of = {
    paddles: PADDLE_KINDS.length,
    balls: BALL_KINDS.length,
    survivors: SURVIVOR_KINDS.length,
    perks: PERK_IDS.length,
  };
  const cards = cardCount(c);
  const browse = <K extends string>(page: (k: K) => Page): PickActions<K> => ({ onOpen: (k) => openPage(c, here, page(k)) });

  return betweenPage(c, { id: 'collection', title: 'Collection' },
    collected(have.paddles + have.balls + have.survivors, of.paddles + of.balls + of.survivors, cards),
    sectionHeader({ title: 'Survivor' }),
    group(row({
      kind: 'navigation',
      title: who.name,
      subtitle: who.hook,
      icon: survivorArt(p.survivor),
      chip: chip('Equipped', 'state'),
      onTap: () => openPage(c, here, survivorPage(p.survivor)),
    }),
    // THE PACK (2026-09-24): what the night's balls ride in, a row under
    // the survivor who wears it
    row({
      kind: 'navigation',
      title: CONFIG.stash.packs[p.packKind].name,
      subtitle: `${CONFIG.stash.packs[p.packKind].slots} balls a night · ${ballsIn(p.stock)} in the stash`,
      icon: el('span', 'ld-dot ld-dot--pack'),
      chip: chip('Worn', 'state'),
      onTap: () => openPage(c, here, packPage),
    })),
    // SHIELD is the player's word for the code's paddle row, everywhere on
    // screen. Every shield and every ball is a SIDEGRADE (docs/night.md):
    // what a shelf holds is a different skill to be tested, never a
    // stronger player
    sectionHeader({ title: `Shields · ${have.paddles} of ${of.paddles}`, action: { text: 'See all', onTap: () => openPage(c, here, shieldsPage) } }),
    shelf(paddleTiles(p, equippedRows(c).paddle, browse<PaddleKind>(paddlePage))),
    sectionHeader({ title: `Balls · ${have.balls} of ${of.balls}`, action: { text: 'See all', onTap: () => openPage(c, here, ballsPage) } }),
    shelf(ballTiles(p, browse<BallKind>(ballPage))),
    sectionHeader({ title: `Perks · ${of.perks} to draft`, action: { text: 'See all', onTap: () => openPage(c, here, perksPage) } }),
    shelf(perkTiles(browse<string>(perkPage))),
    sectionHeader({ title: 'More' }),
    group(
      row({
        kind: 'navigation', title: 'Places',
        subtitle: `${unlockedPlaces(p).length} of ${PLACES.length + CONFIG.night.coming.length} open · ${cards.at} of ${cards.of} beaten`,
        onTap: () => openPage(c, here, (c2, trail) => places(c2, trail)),
      }),
      row({
        kind: 'navigation', title: 'The horde',
        subtitle: `${ZOMBIE_TYPES.filter((t) => (p.stats.killsBy[t] ?? 0) > 0).length} of ${ZOMBIE_TYPES.length} met`,
        onTap: () => openPage(c, here, hordePage),
      }),
      row({ kind: 'navigation', title: 'Drops', subtitle: 'What a kill leaves behind', onTap: () => openPage(c, here, dropsPage) }),
    ),
  );
};

// ── the shelf pages: a table in full ─────────────────────────────────────

/** every row of a table as a grid, off *See all*. The same tiles the hub's
 *  shelf shows, so the two can never disagree about a row */
function shelfPage(id: string, title: string, tiles: (c: Between, here: Page[]) => HTMLElement[], note?: string): Page {
  const page: Page = (c, here) => betweenPage(c, { id, title, back: 'Collection', tab: 'collection' },
    el('div', 'bt-grid', ...tiles(c, here)),
    note ? footnote(note) : null,
  );
  return page;
}

// no note under the shields or the balls: every tile says its trade and
// its way in, and "none is stronger" was the game explaining its design
const shieldsPage = shelfPage('shields', 'Shields',
  (c, here) => paddleTiles(c.profile, equippedRows(c).paddle, { onOpen: (k) => openPage(c, here, paddlePage(k)) }));
const ballsPage = shelfPage('balls', 'Balls',
  (c, here) => ballTiles(c.profile, { onOpen: (k) => openPage(c, here, ballPage(k)) }));
const perksPage = shelfPage('perks', 'Perks',
  (c, here) => perkTiles({ onOpen: (id) => openPage(c, here, perkPage(id)) }),
  'Drafted on the road, three at a time. Gone at dawn.');
