// W12 The collection — a roster (docs/screens/collection.md). The survivors
// as a deck, the one in the middle drawn live in their own kit; the card at
// rest is the survivor (swiping picks, no button). The dock is their kit
// strip, every slot a picker, over Play. Then the shop (for sale, restock,
// still to earn) and the shelves, where every tile opens its row's page.

import { BALL_KINDS, CONFIG, PACK_KINDS, PADDLE_KINDS, PERK_IDS, PLACES, SURVIVOR_KINDS, ZOMBIE_TYPES, type BallKind, type Earned, type PackKind, type PaddleKind, type SurvivorKind } from '../../config.ts';
import { hordePage } from './horde.ts';
import { places } from './place.ts';
import { beatable, buyBalls, buyPack, clearedFor, packFor, packKindFor, paddleFor, spend, unlockedBalls, unlockedPacks, unlockedPaddles, unlockedPlaces, unlockedSurvivors } from '../../meta/profile.ts';
import { el } from '../el.ts';
import { icon } from '../icon.ts';
import { num } from '../format.ts';
import { button, chip, deck, footnote, group, poster, row, scrap, sectionHeader, shelf, tile } from '../kit/index.ts';
import { ballArt, ballTiles, liveCard, packArt, packLine, paddleArt, paddleTiles, perkGlyph, survivorArt, wayIn, type PickActions, type WayIn } from './loadout.ts';
import { PERK_NOTE, ballPage, buySheet, dropsPage, featRow, kitStrip, paddlePage, perkPage, survivorPage } from './item.ts';
import { betweenPage, equippedRows, openPage, stackOf, type Between, type Page } from './between-shell.ts';
import './between.css';
import './collection.css';

/** how many of the places' difficulty cards are beaten, for the More row */
function cardCount(c: Between): { at: number; of: number } {
  let at = 0;
  for (const place of PLACES) at += clearedFor(c.profile, place).filter((t) => t).length;
  return { at, of: beatable() };
}

/** the perks' shelf: every row, as a browser */
function perkTiles(a: PickActions<string>): HTMLElement[] {
  return PERK_IDS.map((id) => {
    const def = CONFIG.perks[id];
    const note = PERK_NOTE[def.tier];
    return tile({ name: def.name, line: def.line, state: 'owned', note: note.text, noteTone: note.tone, art: perkGlyph(def.slot), onTap: () => a.onOpen?.(id) });
  });
}

/** every shelf here browses: a tile opens its page */
const browse = <K extends string>(page: (kind: K) => Page) => (c: Between, here: Page[]): PickActions<K> => ({ onOpen: (kind) => openPage(c, here, page(kind)) });

// ── the roster ────────────────────────────────────────────────────────────

interface RosterCard { kind: SurvivorKind; card: ReturnType<typeof poster>; plate: HTMLCanvasElement | null; way: WayIn }

/** what a survivor's card says at its foot: their kit, or the way in */
function factOf(c: Between, k: SurvivorKind, w: WayIn): { fact: string; tone: 'plain' | 'tint' | 'gold' } {
  const p = c.profile;
  if (w.state === 'equipped' || w.state === 'owned') {
    const packed = packLine(packFor(p, undefined, k));
    return { fact: `${CONFIG.paddles[paddleFor(p, k)].name} · ${CONFIG.stash.packs[packKindFor(p, k)].name}${packed ? ` · ${packed}` : ''}`, tone: 'plain' };
  }
  return { fact: w.feat ? `${w.feat.line} · ${num(w.feat.at)} of ${num(w.feat.n)}` : w.note, tone: 'tint' };
}

function rosterCard(c: Between, here: Page[], k: SurvivorKind): RosterCard {
  const p = c.profile;
  const def = CONFIG.survivors[k];
  const unlocked = unlockedSurvivors(p).includes(k);
  const w = wayIn(def, p, unlocked, k === p.survivor, true);
  const hidden = w.state === 'hidden';
  const live = hidden ? null : liveCard(k);
  const { fact, tone } = factOf(c, k, w);
  const card = poster({
    art: live?.node ?? null,
    eyebrow: 'Survivor',
    title: hidden ? 'Unknown survivor' : def.name,
    corner: unlocked ? null : chip(hidden ? 'Hidden' : 'Locked', 'neutral', icon('lock', 'k-chip__glyph')),
    line: hidden ? `${w.feat!.line} to reveal.` : def.hook,
    fact, factTone: tone,
    shut: !unlocked,
    // a tap on the card in the middle opens the survivor's page
    onTap: hidden ? undefined : () => openPage(c, here, survivorPage(k)),
    label: hidden ? 'Unknown survivor' : `${def.name}'s page`,
  });
  return { kind: k, card, plate: live?.plate ?? null, way: w };
}

/** the dock: the survivor in the middle's kit strip over Play — or, for a
 *  survivor not yet yours, the way in */
function dockOf(c: Between, here: Page[], r: RosterCard): (Node | null)[] {
  if (r.way.state === 'equipped' || r.way.state === 'owned') {
    return [
      kitStrip(c, here, r.kind),
      c.suspended
        ? button({ text: 'Continue the night', style: 'filled', role: 'primary', onTap: c.onContinue })
        : button({ text: `Play · ${CONFIG.scenes[c.run.place].name}`, style: 'filled', role: 'primary', onTap: c.onPlay }),
    ];
  }
  return [
    group(r.way.feat ? featRow(r.way.feat) : row({ kind: 'plain', title: r.way.note, subtitle: CONFIG.survivors[r.kind].hook })),
  ];
}

/** a plate that left the middle shows its portrait again */
function clearPlate(plate: HTMLCanvasElement | null): void {
  plate?.getContext('2d')?.clearRect(0, 0, plate.width, plate.height);
}

// ── the shop ──────────────────────────────────────────────────────────────

interface Ware { name: string; hook: string; cost: number; art: () => HTMLElement; buy: () => void }

/** a priced row not yet yours: bought here through `buySheet`, its price in
 *  quiet ink until the scrap is there */
function wareRow(c: Between, w: Ware): HTMLElement {
  const can = c.profile.scrap >= w.cost;
  return row({
    kind: 'value', title: w.name, subtitle: w.hook, icon: w.art(), dim: !can,
    detail: can
      ? button({ text: `${num(w.cost)} scrap`, label: scrap(w.cost), style: 'tinted', small: true, onTap: () => c.shell.push(() => buySheet(c, w.name, w.art(), w.cost, w.buy)) })
      : el('span', { class: 'cl-price t-footnote' }, scrap(w.cost)),
  });
}

/** the shop: for sale (cheapest first), restock, still to earn */
function shop(c: Between, here: Page[]): (Node | null)[] {
  const p = c.profile;
  const after = stackOf(here);
  const sale: Ware[] = [];
  const earn: { name: string; way: WayIn; art: HTMLElement | null }[] = [];
  const consider = (noun: string, def: Earned & { name: string; hook: string }, owned: boolean, art: () => HTMLElement, buy: () => void): void => {
    const w = wayIn(def, p, owned, false, true);
    if (w.state === 'locked' && w.price !== undefined) sale.push({ name: def.name, hook: def.hook, cost: w.price, art, buy });
    else if (w.state === 'locked' || w.state === 'hidden') earn.push({ name: w.state === 'hidden' ? `Unknown ${noun}` : def.name, way: w, art: w.state === 'hidden' ? null : art() });
  };
  for (const k of PADDLE_KINDS) consider('shield', CONFIG.paddles[k], unlockedPaddles(p).includes(k), () => paddleArt(k), () => c.onProfile(spend(c.profile, CONFIG.paddles[k].cost!, k), after));
  for (const k of BALL_KINDS) consider('ball', CONFIG.balls[k], unlockedBalls(p).includes(k), () => ballArt(k), () => c.onProfile(spend(c.profile, CONFIG.balls[k].cost!, k), after));
  for (const k of PACK_KINDS) consider('pack', CONFIG.stash.packs[k], unlockedPacks(p).includes(k), () => packArt(k), () => c.onProfile(buyPack(c.profile, k as PackKind), after));
  for (const k of SURVIVOR_KINDS) consider('survivor', CONFIG.survivors[k], unlockedSurvivors(p).includes(k), () => survivorArt(k), () => c.onProfile(spend(c.profile, CONFIG.survivors[k].cost!, k), after));
  sale.sort((a, b) => a.cost - b.cost);
  // restock: every ball row that is yours, a lot bought in one tap
  const mine = unlockedBalls(p).filter((k) => k !== 'standard');
  const lot = CONFIG.stash.lots[CONFIG.stash.lots.length - 1];
  return [
    sectionHeader({ title: 'For sale' }),
    sale.length ? group(...sale.map((w) => wareRow(c, w))) : group(row({ kind: 'plain', title: 'Nothing left to buy', subtitle: 'Every priced row is yours.' })),
    sectionHeader({ title: 'Restock' }),
    mine.length
      ? group(...mine.map((k) => {
        const cost = CONFIG.stash.price[k] * lot;
        const can = p.scrap >= cost;
        return row({
          kind: 'value', title: CONFIG.balls[k].name, subtitle: `${num(p.stock[k])} in the stash`, icon: ballArt(k),
          detail: button({ text: `Buy ${lot} · ${num(cost)} scrap`, label: el('span', null, `Buy ${lot} · `, scrap(cost)), style: 'tinted', small: true, disabled: !can, onTap: () => c.onProfile(buyBalls(c.profile, k, lot), after) }),
        });
      }))
      : group(row({ kind: 'plain', title: 'Nothing to restock yet', subtitle: 'The Standard never runs out. Other balls come with a few when they are yours.' })),
    footnote('One ball at a time, and the marks and looks, are on each row’s page.'),
    earn.length ? sectionHeader({ title: 'Still to earn' }) : null,
    earn.length
      ? group(...earn.map((e) => row({
        kind: 'value', title: e.name, subtitle: e.way.feat?.line ?? e.way.note, ...(e.art ? { icon: e.art } : {}),
        detail: e.way.feat ? `${num(e.way.feat.at)} of ${num(e.way.feat.n)}` : '',
      })))
      : null,
  ];
}

// ── the page ──────────────────────────────────────────────────────────────

export const collection: Page = (c, here) => {
  const p = c.profile;
  const of = { paddles: PADDLE_KINDS.length, balls: BALL_KINDS.length, perks: PERK_IDS.length, survivors: SURVIVOR_KINDS.length };
  const have = { paddles: unlockedPaddles(p).length, balls: unlockedBalls(p).length, survivors: unlockedSurvivors(p).length };
  const cards = cardCount(c);

  const roster = SURVIVOR_KINDS.map((k) => rosterCard(c, here, k));
  const start = Math.max(0, SURVIVOR_KINDS.indexOf(p.survivor));
  const dock = el('div', 'cl-dock');
  let heroAt = -1;
  const settle = (i: number): void => {
    const r = roster[i];
    // a card at rest is the survivor, if yours: taken up with their kit, no
    // redraw
    if (r.way.state === 'owned') c.onSurvivor(r.kind);
    if (heroAt !== i) { clearPlate(roster[heroAt]?.plate ?? null); heroAt = i; }
    if (r.plate) c.onHero(r.plate, r.kind);
    dock.replaceChildren(...dockOf(c, here, r).filter((n): n is Node => n !== null));
  };
  const d = deck({
    cards: roster.map((r) => r.card.el),
    names: roster.map((r) => (r.way.state === 'hidden' ? 'Unknown survivor' : CONFIG.survivors[r.kind].name)),
    start,
    label: 'Survivors',
    onSettle: settle,
  });
  settle(start);

  return betweenPage(c, { id: 'collection', title: 'Collection' },
    el('div', 'cl-roster', d.el),
    dock,
    ...shop(c, here),
    // shield is the player's word for the code's paddle, everywhere on screen
    sectionHeader({ title: `Shields · ${have.paddles} of ${of.paddles}`, action: { text: 'See all', onTap: () => openPage(c, here, shieldsPage) } }),
    shelf(paddleTiles(p, equippedRows(c).paddle, browse<PaddleKind>(paddlePage)(c, here))),
    sectionHeader({ title: `Balls · ${have.balls} of ${of.balls}`, action: { text: 'See all', onTap: () => openPage(c, here, ballsPage) } }),
    shelf(ballTiles(p, browse<BallKind>(ballPage)(c, here))),
    sectionHeader({ title: `Perks · ${of.perks} to draft`, action: { text: 'See all', onTap: () => openPage(c, here, perksPage) } }),
    shelf(perkTiles(browse<string>(perkPage)(c, here))),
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
      row({ kind: 'plain', title: 'Collected', subtitle: `${num(have.paddles + have.balls + have.survivors)} of ${num(of.paddles + of.balls + of.survivors)} rows` }),
    ),
  );
};

// ── See all: every row of a table, two across, as a browser ───────────────

const shieldsPage: Page = (c, here) => betweenPage(c, { id: 'shields', title: 'Shields', back: 'Collection', tab: 'collection' },
  el('div', 'ld-tiles', ...paddleTiles(c.profile, equippedRows(c).paddle, browse<PaddleKind>(paddlePage)(c, here))));
const ballsPage: Page = (c, here) => betweenPage(c, { id: 'balls', title: 'Balls', back: 'Collection', tab: 'collection' },
  el('div', 'ld-tiles', ...ballTiles(c.profile, browse<BallKind>(ballPage)(c, here))));
const perksPage: Page = (c, here) => betweenPage(c, { id: 'perks', title: 'Perks', back: 'Collection', tab: 'collection' },
  el('div', 'ld-tiles', ...perkTiles(browse<string>(perkPage)(c, here))));
