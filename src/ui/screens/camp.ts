// W12 The Camp (docs/screens/camp.md): three parts under one control pinned
// with the title. SURVIVORS is the roster — the survivors as a deck, the one
// in the middle drawn live in their own kit (the card at rest is the
// survivor), over a dock of their kit strip and Play. GEAR is what is yours,
// a tile each. SHOP is what is not: for sale, restock, still to earn. A row
// has one home: yours in Gear, not yet yours in the Shop.

import { BALL_KINDS, CONFIG, PACK_KINDS, PERK_IDS, SURVIVOR_KINDS, ZOMBIE_TYPES, type Earned, type SurvivorKind } from '../../config.ts';
import { hordePage } from './horde.ts';
import { buyBalls, packFor, packKindFor, paddleFor, unlockedBalls, unlockedPacks, unlockedPaddles, unlockedSurvivors } from '../../meta/profile.ts';
import { el } from '../el.ts';
import { icon } from '../icon.ts';
import { num } from '../format.ts';
import { button, chip, deck, group, poster, row, scrap, sectionHeader, segmented, tile } from '../kit/index.ts';
import { PADDLE_ORDER, ballArt, ballTile, liveCard, packArt, packLine, packTile, paddleArt, paddleTile, perkGlyph, survivorArt, survivorTile, wayIn, type WayIn } from './loadout.ts';
import { PERK_NOTE, ballPage, dropsPage, featRow, kitStrip, packPage, paddlePage, perkPage, survivorPage } from './item.ts';
import { betweenPage, campAt, equippedRows, openPage, stackOf, type Between, type CampPart, type Page } from './between-shell.ts';
import './between.css';
import './camp.css';

const PARTS: { id: CampPart; label: string }[] = [
  { id: 'survivors', label: 'Survivors' },
  { id: 'gear', label: 'Gear' },
  { id: 'shop', label: 'Shop' },
];

/** the tile grid, two across */
const tiles = (items: HTMLElement[]): HTMLElement => el('div', 'ld-tiles', ...items);

// ── Survivors: the roster ─────────────────────────────────────────────────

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

function survivors(c: Between, here: Page[]): Node[] {
  const p = c.profile;
  const roster = SURVIVOR_KINDS.map((k) => rosterCard(c, here, k));
  const start = Math.max(0, SURVIVOR_KINDS.indexOf(p.survivor));
  const dock = el('div', 'cp-dock');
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
  return [el('div', 'cp-roster', d.el), dock];
}

// ── Gear: what is yours ───────────────────────────────────────────────────

function gear(c: Between, here: Page[], go: (part: CampPart) => void): Node[] {
  const p = c.profile;
  // a lost shield is still yours: its page is where it is bought back
  const shields = PADDLE_ORDER.filter((k) => unlockedPaddles(p).includes(k));
  const balls = BALL_KINDS.filter((k) => unlockedBalls(p).includes(k));
  const packs = PACK_KINDS.filter((k) => unlockedPacks(p).includes(k));
  const rest = PADDLE_ORDER.length + BALL_KINDS.length + PACK_KINDS.length - shields.length - balls.length - packs.length;
  const eq = equippedRows(c).paddle;
  const met = ZOMBIE_TYPES.filter((t) => (p.stats.killsBy[t] ?? 0) > 0).length;
  return [
    // shield is the player's word for the code's paddle, everywhere on screen
    sectionHeader({ title: `Shields · ${shields.length} of ${PADDLE_ORDER.length}` }),
    tiles(shields.map((k) => paddleTile(p, k, eq, { onOpen: () => openPage(c, here, paddlePage(k)) }))),
    sectionHeader({ title: `Balls · ${balls.length} of ${BALL_KINDS.length}` }),
    tiles(balls.map((k) => ballTile(p, k, { onOpen: () => openPage(c, here, ballPage(k)) }))),
    sectionHeader({ title: `Packs · ${packs.length} of ${PACK_KINDS.length}` }),
    tiles(packs.map((k) => packTile(p, k, { onOpen: () => openPage(c, here, packPage()) }))),
    rest > 0
      ? group(row({ kind: 'navigation', title: 'The rest', subtitle: `${num(rest)} more in the Shop, to buy or to earn`, onTap: () => go('shop') }))
      : null,
    sectionHeader({ title: 'More' }),
    group(
      row({ kind: 'navigation', title: 'Perks', subtitle: `${PERK_IDS.length} to draft on the road`, onTap: () => openPage(c, here, perksPage) }),
      row({ kind: 'navigation', title: 'The horde', subtitle: `${met} of ${ZOMBIE_TYPES.length} met`, onTap: () => openPage(c, here, hordePage) }),
      row({ kind: 'navigation', title: 'Drops', subtitle: 'What a kill leaves behind', onTap: () => openPage(c, here, dropsPage) }),
    ),
  ].filter((n): n is HTMLElement => n !== null);
}

// ── Shop: what is not yours yet ───────────────────────────────────────────

/** a row still to earn: the feat and how far along, a find, or the question
 *  mark of one not yet revealed */
function earnTile(noun: string, def: Earned & { name: string; hook: string }, w: WayIn, art: () => HTMLElement, onOpen: () => void): HTMLElement {
  if (w.state === 'hidden') return tile({ name: `Unknown ${noun}`, line: `${w.feat!.line} to reveal.`, state: 'hidden', note: w.note, onTap: onOpen });
  return tile({
    name: def.name, line: w.feat?.line ?? def.hook, state: 'locked', art: art(), onTap: onOpen,
    note: w.feat ? `${num(w.feat.at)} of ${num(w.feat.n)}` : w.note,
  });
}

/** every ball that is yours, a lot bought in one tap — the count that moves
 *  is the confirmation, as on the ball's own page */
function restock(c: Between, here: Page[]): Node[] {
  const p = c.profile;
  const mine = unlockedBalls(p).filter((k) => k !== 'standard');
  const lot = CONFIG.stash.lots[CONFIG.stash.lots.length - 1];
  return [
    sectionHeader({ title: 'Restock' }),
    mine.length
      ? el('div', 'cp-stock', ...mine.map((k) => {
        const cost = CONFIG.stash.price[k] * lot;
        return el('div', 'cp-stock__cell',
          ballArt(k),
          el('div', { class: 'cp-stock__name t-footnote-sb', text: CONFIG.balls[k].name }),
          el('div', { class: 'cp-stock__count t-caption', text: `${num(p.stock[k])} in the stash` }),
          button({
            text: `Buy ${lot} · ${num(cost)} scrap`, label: el('span', null, `Buy ${lot} · `, scrap(cost)),
            style: 'tinted', small: true, disabled: p.scrap < cost,
            onTap: () => c.onProfile(buyBalls(c.profile, k, lot), stackOf(here)),
          }),
        );
      }))
      : group(row({ kind: 'plain', title: 'Nothing to restock yet', subtitle: 'The Standard never runs out. Other balls come with a few when they are yours.' })),
  ];
}

function shop(c: Between, here: Page[]): Node[] {
  const p = c.profile;
  const sale: { cost: number; tile: HTMLElement }[] = [];
  const earn: HTMLElement[] = [];
  /** a row not yet yours goes on sale if it has a price, else to be earned */
  const consider = (noun: string, def: Earned & { name: string; hook: string }, owned: boolean,
    art: () => HTMLElement, page: Page, saleTile: (a: { onOpen: () => void }) => HTMLElement): void => {
    if (owned) return;
    const w = wayIn(def, p, false, false, true);
    const onOpen = (): void => openPage(c, here, page);
    if (w.state === 'locked' && w.price !== undefined) sale.push({ cost: w.price, tile: saleTile({ onOpen }) });
    else earn.push(earnTile(noun, def, w, art, onOpen));
  };
  for (const k of PADDLE_ORDER) consider('shield', CONFIG.paddles[k], unlockedPaddles(p).includes(k), () => paddleArt(k), paddlePage(k), (a) => paddleTile(p, k, null, a));
  for (const k of BALL_KINDS) consider('ball', CONFIG.balls[k], unlockedBalls(p).includes(k), () => ballArt(k), ballPage(k), (a) => ballTile(p, k, a));
  for (const k of PACK_KINDS) consider('pack', CONFIG.stash.packs[k], unlockedPacks(p).includes(k), () => packArt(k), packPage(), (a) => packTile(p, k, a));
  for (const k of SURVIVOR_KINDS) consider('survivor', CONFIG.survivors[k], unlockedSurvivors(p).includes(k), () => survivorArt(k), survivorPage(k), (a) => survivorTile(p, k, null, a));
  sale.sort((a, b) => a.cost - b.cost);
  return [
    sectionHeader({ title: 'For sale' }),
    sale.length
      ? tiles(sale.map((s) => s.tile))
      : group(row({ kind: 'plain', title: 'Nothing left to buy', subtitle: 'Every priced row is yours.' })),
    ...restock(c, here),
    earn.length ? sectionHeader({ title: 'Still to earn' }) : null,
    earn.length ? tiles(earn) : null,
  ].filter((n): n is HTMLElement => n !== null);
}

// ── the page ──────────────────────────────────────────────────────────────

export const camp: Page = (c, here) => {
  const holder = el('div', 'bt-part cp');
  const show = (part: CampPart): void => {
    campAt.part = part;
    holder.replaceChildren(...(part === 'survivors' ? survivors(c, here) : part === 'gear' ? gear(c, here, go) : shop(c, here)));
  };
  // a part chosen from inside another (Gear's "The rest") moves the control too
  const go = (part: CampPart): void => {
    const i = PARTS.findIndex((x) => x.id === part);
    seg.querySelectorAll<HTMLElement>('.k-seg__item')[i]?.click();
  };
  const seg = segmented({
    labels: PARTS.map((x) => x.label),
    selected: PARTS.findIndex((x) => x.id === campAt.part),
    onPick: (i) => {
      show(PARTS[i].id);
      // a part opens at its top
      const body = holder.closest('.sh-body');
      if (body) body.scrollTop = 0;
    },
  });
  seg.setAttribute('aria-label', 'Camp');
  show(campAt.part);
  return betweenPage(c, { id: 'camp', title: 'Camp', accessory: seg }, holder);
};

// ── the perks: every row, two across, as a browser ────────────────────────

const perksPage: Page = (c, here) => betweenPage(c, { id: 'perks', title: 'Perks', back: 'Camp', tab: 'camp' },
  tiles(PERK_IDS.map((id) => {
    const def = CONFIG.perks[id];
    const note = PERK_NOTE[def.tier];
    return tile({ name: def.name, line: def.line, state: 'owned', note: note.text, noteTone: note.tone, art: perkGlyph(def.slot), onTap: () => openPage(c, here, perkPage(id)) });
  })));
