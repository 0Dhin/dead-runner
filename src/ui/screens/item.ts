// W13 an item's own page — a ball's, a shield's, a perk's, a survivor's, the
// pack's — and W22 Drops (docs/screens/camp.md). The row as itself, its
// name and line, then what changes against the baseline as paired bars, what
// it does, your record with it, and one action in view. Every row is a
// sidegrade, so a delta is quiet ink, never green or red. A change here
// redraws the whole stack under it (`stackOf`).

import { BALL_KINDS, CONFIG, DROP_KINDS, PACK_KINDS, SURVIVOR_KINDS, ZOMBIE_TYPES, marksOf, type BallDef, type BallGood, type BallKind, type Earned, type PaddleDef, type PaddleKind, type PerkTier, type SurvivorKind } from '../../config.ts';
import { buyBalls, buyLook, buyMark, buyPack, markPrice, packFor, packSlots, paddleFor, replacePrice, replaceShield, spend, unlockedBalls, unlockedPacks, wearLook, wearPack, unlockedPaddles, unlockedSurvivors, heldFor, unlockedPlaces, withKit, packKindFor } from '../../meta/profile.ts';
import type { NightRecord, RowRecord } from '../../meta/record.ts';
import { standColour } from '../art.ts';
import { el } from '../el.ts';
import { cssHex, num } from '../format.ts';
import { type SlotOpts, type TabId, type Tone, button, chip, footnote, group, row, scrap, sectionHeader, slots } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, dropArt, liveHero, packArt, packedList, paddleArt, perkGlyph, stashNote, survivorArt, wayIn, type PickActions, type WayIn } from './loadout.ts';
import { choosePaddle, packPicker } from './picker.ts';
import { betweenPage, equippedRows, openPage, stackOf, type Between, type Page } from './between-shell.ts';
import { nearestPay, rowContracts, tabDots } from './contracts.ts';
import './item.css';


/** where a page was opened from: the back chevron's word and the tab it
 *  lives under */
export interface From { back: string; tab: TabId }
export const FROM_CAMP: From = { back: 'Camp', tab: 'camp' };

export interface ItemOpts {
  id: string;
  back: string;
  /** the tab the page lives under; the Camp unless said */
  tab?: TabId;
  name: string;
  line: string;
  art: Node;
  /** the plate is the rig drawn live, taller */
  hero?: 'live';
  colour?: number;
  chip: { text: string; tone: Tone } | null;
  /** the tinted line: kind, and where it stands with you */
  eyebrow: string;
  body: (Node | null)[];
  foot: Node | null;
  /** one line under the foot: where the scrap a price still needs would come
   *  from (`nearestPay`) */
  footLine?: string | undefined;
}

export function itemScreen(c: Between, o: ItemOpts): Screen {
  return {
    id: o.id,
    chrome: {
      // an inline title (the large one is the name, in the page), and the tab
      // bar kept live: visible chrome is tappable chrome
      nav: { kind: 'inline', title: o.name, back: { text: o.back, onTap: () => c.shell.pop() } },
      tabs: { active: o.tab ?? 'camp', onPick: c.onTab, dots: tabDots(c) },
      scrim: 0.82,
    },
    body: el('div', { class: 'it', style: o.colour !== undefined ? `--row:${cssHex(o.colour)}` : '' },
      el('div', `it-hero${o.hero === 'live' ? ' it-hero--live' : ''}`, o.chip ? el('div', 'it-hero__chip', chip(o.chip.text, o.chip.tone)) : null, o.art),
      el('h1', { class: 'it-name t-large-title', text: o.name }),
      el('div', { class: 'it-kind t-subhead', text: o.eyebrow }),
      el('p', { class: 'it-line t-body', text: o.line }),
      // the one action sits under the name, in view before any scroll
      o.foot ? el('div', 'it-foot', o.foot) : null,
      o.footLine ? footnote(o.footLine) : null,
      ...o.body,
    ),
  };
}

/** where a row stands with you, said once for the chip and the eyebrow */
function standing(w: WayIn, noun: string): { eyebrow: string; chip: ItemOpts['chip'] } {
  switch (w.state) {
    case 'equipped': return { eyebrow: `${noun} · Equipped`, chip: { text: 'Equipped', tone: 'state' } };
    case 'owned': return { eyebrow: `${noun} · Yours`, chip: { text: 'Yours', tone: 'neutral' } };
    case 'hidden': return { eyebrow: `${noun} · Not yet revealed`, chip: null };
    case 'lost': return { eyebrow: `${noun} · ${w.note}`, chip: { text: w.note, tone: 'tint' } };
    // a locked row's eyebrow is the way in: the price, the road, or the feat
    default: return { eyebrow: `${noun} · ${w.note}`, chip: { text: 'Locked', tone: 'neutral' } };
  }
}

export function featRow(feat: NonNullable<WayIn['feat']>): HTMLElement {
  return el('div', 'it-feat',
    el('div', 'it-feat__head',
      el('div', { class: 'it-feat__line t-body', text: feat.line }),
      el('div', { class: 'it-feat__at t-footnote', text: `${num(feat.at)} of ${num(feat.n)}` }),
    ),
    el('div', 'it-feat__bar', el('i', { style: `width: ${Math.round((feat.at / Math.max(1, feat.n)) * 100)}%` })),
  );
}

/** the way in as rows: a feat and its progress, and under a waiting night
 *  when a change takes effect (a survivor's, the next night) */
function wayRows(c: Between, w: WayIn, next: 'board' | 'night' = 'board'): (Node | null)[] {
  return [
    w.feat && w.state !== 'equipped' && w.state !== 'owned' ? sectionHeader({ title: 'The way in' }) : null,
    w.feat && w.state !== 'equipped' && w.state !== 'owned' ? group(featRow(w.feat)) : null,

    c.suspended && w.state === 'owned'
      ? footnote(next === 'board' ? 'A change is the next board’s.' : 'A change is the next night’s.')
      : null,
  ];
}

/** a price the player cannot meet says where the rest would come from */
const wayLine = (c: Between, w: WayIn): string | undefined =>
  (w.state === 'locked' && w.price !== undefined && !w.canBuy ? nearestPay(c, w.price - c.profile.scrap) : undefined);

/** …and as the one button: take it in, buy it, or the reason there is
 *  nothing to press (Gray and disabled, never hidden) */
function wayFoot(c: Between, w: WayIn, def: Earned & { name: string }, art: () => Node, equip: () => void, buy: (cost: number) => void): Node | null {
  switch (w.state) {
    case 'equipped': return button({ text: 'Equipped', style: 'gray', disabled: true });
    case 'owned': return button({ text: 'Equip', style: 'filled', role: 'primary', onTap: equip });
    case 'hidden': return null;
    default:
      if (def.cost !== undefined) {
        const cost = def.cost;
        // buying asks first: the sheet is where the scrap is spent
        return w.canBuy
          ? button({
            text: `Buy · ${num(cost)} scrap`, label: el('span', null, 'Buy · ', scrap(cost)),
            style: 'filled', role: 'primary',
            onTap: () => c.shell.push(() => buySheet(c, def.name, art(), cost, () => buy(cost))),
          })
          : button({
            text: `${num(cost)} scrap · ${num(cost - c.profile.scrap)} more`,
            label: el('span', null, scrap(cost), ` · ${num(cost - c.profile.scrap)} more`),
            style: 'gray', disabled: true,
          });
      }
      if (def.find) return button({ text: 'Found on the road', style: 'gray', disabled: true });
      return null; // a feat: the row above says it
  }
}

/** The buy sheet: the row, its price, the balance before and after, and the
 *  one Filled button that spends — a price is a decision and a thumb slips. */
export function buySheet(c: Between, name: string, art: Node, cost: number, onBuy: () => void): Screen {
  const after = c.profile.scrap - cost;
  return {
    id: 'buy',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: el('div', 'it-buy',
      el('div', 'it-buy__head',
        el('div', 'it-buy__art', art),
        el('div', 'it-buy__text',
          el('h2', { class: 'it-buy__name t-title-2', text: name }),
          el('div', { class: 'it-buy__line t-footnote', text: 'Yours for good once bought.' }),
        ),
      ),
      group(
        row({ kind: 'value', title: 'Price', detail: scrap(cost) }),
        row({ kind: 'value', title: 'You have', detail: scrap(c.profile.scrap) }),
        row({ kind: 'value', title: 'After', detail: scrap(after) }),
      ),
      button({
        text: `Buy for ${num(cost)} scrap`, label: el('span', null, 'Buy for ', scrap(cost)),
        style: 'filled', role: 'primary',
        onTap: () => { c.shell.pop(); onBuy(); },
      }),
      button({ text: 'Not now', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}

/** The marks a row can take (`CONFIG.marks`): bought in order, once the row has
 *  cleared the boards each asks. Each says its price or boards to go, or Taken. */
function marksSection(c: Between, here: Page[], row_: string): (Node | null)[] {
  const ladder = marksOf(row_);
  if (!ladder.length) return [];
  const p = c.profile;
  const at = p.marks[row_] ?? 0;
  const next = markPrice(p, row_);
  return [
    sectionHeader({ title: 'Marks' }),
    group(...ladder.map((m, i) => {
      const taken = i < at;
      const isNext = i === at;
      const detail: Node | string = taken ? chip('Taken', 'state')
        : !isNext ? chip('After the last', 'neutral')
          : next && next.can
            ? button({ text: `${num(m.cost)} scrap`, label: scrap(m.cost), style: 'tinted', small: true, onTap: () => c.onProfile(buyMark(p, row_), stackOf(here)) })
            : el('span', { class: 'it-look__short t-footnote', text: next && next.boards < m.boards ? `${num(m.boards - next.boards)} boards to go` : `${num(m.cost - p.scrap)} short` });
      return row({ kind: 'value', title: `Mark ${['II', 'III'][i]} · ${m.name}`, subtitle: `${m.line}${!taken ? ` Clear ${m.boards} boards with it, ${num(m.cost)} scrap.` : ''}`, detail });
    })),
  ];
}

/** the looks a row can wear (`CONFIG.wardrobe`): a swatch each, and the one
 *  small button that buys, wears, or says it is worn */
function looksSection(c: Between, here: Page[], table: 'survivor' | 'paddle', row_: SurvivorKind | PaddleKind): (Node | null)[] {
  const p = c.profile;
  const looks = table === 'survivor'
    ? Object.entries(CONFIG.wardrobe.outfits).filter(([, l]) => l.survivor === row_).map(([id, l]) => ({ id, name: l.name, price: l.price, swatch: [...l.palette] }))
    : Object.entries(CONFIG.wardrobe.paints).filter(([, l]) => l.paddle === row_).map(([id, l]) => ({ id, name: l.name, price: l.price, swatch: [l.body, CONFIG.paddles[row_ as PaddleKind].edge] }));
  if (!looks.length) return [];
  const worn = table === 'survivor' ? p.worn.survivors[row_ as SurvivorKind] : p.worn.paddles[row_ as PaddleKind];
  const issued = table === 'survivor' ? [...CONFIG.survivors[row_ as SurvivorKind].palette] : [CONFIG.paddles[row_ as PaddleKind].body, CONFIG.paddles[row_ as PaddleKind].edge];
  const swatch = (cs: number[]): HTMLElement => el('span', 'it-swatch', ...cs.map((col) => el('i', { style: `background:${cssHex(col)}` })));
  const act = (id: string | null, price: number): Node => {
    if ((id ?? null) === (worn ?? null)) return chip('Worn', 'state');
    if (id === null || p.looks.includes(id)) return button({ text: 'Wear', style: 'tinted', small: true, onTap: () => c.onProfile(wearLook(p, id, row_), stackOf(here)) });
    return p.scrap >= price
      ? button({ text: `${num(price)} scrap`, label: scrap(price), style: 'tinted', small: true, onTap: () => c.onProfile(buyLook(p, id), stackOf(here)) })
      : el('span', { class: 'it-look__short t-footnote', text: `${num(price - p.scrap)} short` });
  };
  return [
    sectionHeader({ title: table === 'survivor' ? 'Outfits' : 'Paint' }),
    group(
      row({ kind: 'value', title: 'As issued', icon: swatch(issued), detail: act(null, 0) }),
      ...looks.map((l) => row({ kind: 'value', title: l.name, icon: swatch(l.swatch), detail: act(l.id, l.price) })),
    ),
  ];
}

/** whose kit is on the road: a night under way (waiting, or a walk's later
 *  leg) is walked with the survivor it went out as, and their kit is the
 *  run's until it ends. A siege touches nobody's. */
const kitInUse = (c: Between, who: SurvivorKind): boolean => !c.run.siege && who === c.run.survivorKind && (c.suspended !== null || c.run.leg > 0);

/** the pack picker from a page; closing it redraws the page under it */
function openPackPicker(c: Between, here: Page[], who: SurvivorKind): void {
  const sheet = (): Screen => packPicker(packFor(c.profile, undefined, who), c.profile, packSlots(c.profile, who), {
    onChange(next) { c.onPackSet(next, who); c.shell.replace(sheet); },
    onClose() { c.shell.pop(); c.onProfile(c.profile, stackOf(here)); },
  });
  c.shell.push(sheet);
}

/** a shield or a survivor picked from a page's slot: tonight's while a night
 *  is not under way, and every night's after */
function equipActions<K extends PaddleKind | SurvivorKind>(c: Between, here: Page[], table: 'paddle' | 'survivor', who: SurvivorKind): PickActions<K> & { onClose(): void } {
  return {
    onPick(kind) {
      c.shell.pop();
      if (table === 'paddle') equipPaddle(c, here, kind as PaddleKind, who);
      else c.onSurvivor(kind as SurvivorKind, stackOf(here));
    },
    onClose: () => c.shell.pop(),
  };
}

/** a shield equipped on a survivor (their kit); tonight's too while they are
 *  the run's and the night is not under way */
function equipPaddle(c: Between, here: Page[], kind: PaddleKind, who: SurvivorKind): void {
  if (who === c.run.survivorKind && !kitInUse(c, who) && !c.run.siege) c.run.paddleKind = kind;
  c.onProfile(withKit(c.profile, { paddle: kind }, who), stackOf(here));
}

/** the pack's slots, each the ball packed in it or empty — every one opens
 *  the pack picker; on the road a packed ball opens its page, backing to `back` */
function packSlotItems(c: Between, here: Page[], pack: Record<BallKind, number>, size: number, who: SurvivorKind, back: string): SlotOpts[] {
  const packed = packedList(pack);
  const onRoad = kitInUse(c, who);
  const out: SlotOpts[] = [];
  for (let i = 0; i < size; i++) {
    const k = packed[i];
    out.push(k
      ? { art: ballArt(k), name: CONFIG.balls[k].name, onTap: onRoad ? () => openPage(c, here, ballPage(k, { back, tab: 'camp' })) : () => openPackPicker(c, here, who) }
      : { art: null, name: 'Empty', empty: true, ...(onRoad ? {} : { onTap: () => openPackPicker(c, here, who) }) });
  }
  return out;
}

/** The pack's page is the inventory: the tier worn, its slots, the stash as
 *  rows leading to the balls' pages, and the tiers. */
export const packPage = (from: From = FROM_CAMP): Page => (c, here) => {
  const p = c.profile;
  const open = unlockedPacks(p);
  const who = p.survivor;
  const worn = packKindFor(p, who);
  const def = CONFIG.stash.packs[worn];
  const onRoad = kitInUse(c, who);
  const pack = onRoad ? c.run.carried : packFor(p, undefined, who);
  const size = onRoad ? c.run.slots : packSlots(p, who);
  const mine = BALL_KINDS.filter((k) => k !== 'standard' && unlockedBalls(p).includes(k));
  const tiers = PACK_KINDS.map((k) => {
    const t = CONFIG.stash.packs[k];
    const w = wayIn(t, p, open.includes(k), k === worn, false);
    const detail: Node | string = w.state === 'equipped' ? chip('Worn', 'state')
      : w.state === 'owned' ? button({ text: 'Wear', style: 'tinted', small: true, onTap: () => c.onProfile(wearPack(p, k), stackOf(here)) })
        : w.canBuy ? button({ text: `${num(t.cost!)} scrap`, label: scrap(t.cost!), style: 'tinted', small: true, onTap: () => c.shell.push(() => buySheet(c, t.name, packArt(k), t.cost!, () => c.onProfile(buyPack(p, k), stackOf(here)))) })
          : el('span', { class: 'it-look__short t-footnote', text: w.feat ? `${num(w.feat.at)} of ${num(w.feat.n)}` : w.note });
    return row({ kind: 'value', title: `${t.name} · ${t.slots} balls`, subtitle: w.state === 'locked' && w.feat ? `${t.line} ${w.feat.line}.` : t.line, detail, icon: packArt(k) });
  });
  return itemScreen(c, {
    id: 'pack', back: from.back, tab: from.tab, name: def.name, line: def.line,
    art: packArt(worn, true), colour: CONFIG.render.colors.fallen,
    chip: { text: `${def.slots} balls`, tone: 'tint' }, eyebrow: 'Pack · Worn',
    body: [
      sectionHeader({ title: onRoad ? 'In the pack tonight' : 'In the pack' }),
      slots(packSlotItems(c, here, pack, size, who, def.name)),
      footnote(onRoad ? 'A pack on the road stays packed. The next night packs again.' : 'Tap a slot to pack. Everything your fallen carries away rides in it.'),
      sectionHeader({ title: 'The stash' }),
      mine.length
        ? group(...mine.map((k) => row({ kind: 'navigation', title: CONFIG.balls[k].name, subtitle: CONFIG.balls[k].hook, icon: ballArt(k), detail: `${num(p.stock[k])}`, onTap: () => openPage(c, here, ballPage(k, { back: def.name, tab: from.tab })) })))
        : group(row({ kind: 'plain', title: 'Nothing yet', subtitle: 'The Standard never runs out. Other balls are earned, bought or found, and come with a few to start.' })),
      footnote('More are bought on their pages.'),
      sectionHeader({ title: 'Packs' }),
      group(...tiers),
    ],
    foot: null,
  });
};

function hiddenPage(c: Between, id: string, from: From, noun: string, feat: NonNullable<WayIn['feat']>): Screen {
  return itemScreen(c, {
    id, back: from.back, tab: from.tab,
    name: `Unknown ${noun}`,
    line: `${feat.line} to reveal.`,
    art: el('div', { class: 'it-unknown t-large-title', text: '?' }),
    chip: null,
    eyebrow: `${noun[0].toUpperCase()}${noun.slice(1)} · Not yet revealed`,
    body: [sectionHeader({ title: 'The way in' }), group(featRow(feat))],
    foot: null,
  });
}

// ── the trade, as paired bars ─────────────────────────────────────────────

export interface Stat<D> { key: keyof D; label: string; fmt: 'abs' | 'mult' | 'deg' }

const DEG = 180 / Math.PI;
const tidy = (n: number): string => String(+n.toFixed(2));

function said(v: number, fmt: Stat<unknown>['fmt']): string {
  if (fmt === 'deg') return `${Math.round(v * DEG)}°`;
  if (fmt === 'mult') return v === 1 ? 'the baseline' : `×${tidy(v)}`;
  return v === 0 ? 'none' : tidy(v);
}

function delta(v: number, b: number, fmt: Stat<unknown>['fmt']): string {
  if (v === b) return 'same';
  if (v === 0) return 'none';
  if (fmt === 'deg') return `${v > b ? '+' : '−'}${Math.round(Math.abs(v - b) * DEG)}°`;
  if (fmt === 'mult') return b === 0 ? said(v, 'abs') : `×${tidy(v / b)}`;
  return `${v > b ? '+' : '−'}${tidy(Math.abs(v - b))}`;
}

/** Only what differs, and one line for the rest; the baseline's own page
 *  shows every number. `baseName` is the player's word for that row. */
export function trade<D>(table: Record<string, D>, def: D, base: D, stats: Stat<D>[], isBase: boolean, baseName = ''): HTMLElement {
  const shown = isBase ? stats : stats.filter((s) => def[s.key] !== base[s.key]);
  const rest = stats.length - shown.length;
  const bars = group(...shown.map((s) => {
    const v = def[s.key] as unknown as number;
    const b = base[s.key] as unknown as number;
    const max = Math.max(1e-9, ...Object.values(table).map((d) => d[s.key] as unknown as number));
    const text = isBase ? said(v, s.fmt) : delta(v, b, s.fmt);
    return el('div', 'it-stat',
      el('div', 'it-stat__head',
        el('span', { class: 'it-stat__label t-body', text: s.label }),
        el('span', { class: `it-stat__delta t-subhead${text !== 'same' ? ' is-diff' : ''}`, text }),
      ),
      el('div', 'it-stat__bars',
        el('i', { class: 'it-stat__bar', style: `width: ${Math.round((v / max) * 100)}%` }),
        isBase ? null : el('i', { class: 'it-stat__base', style: `width: ${Math.round((b / max) * 100)}%` }),
      ),
    );
  }));
  if (isBase || rest === 0) return bars;
  return el('div', 'it-trade',
    shown.length ? bars : null,
    footnote(shown.length ? `Everything else as ${baseName}.` : `The same numbers as ${baseName}.`),
  );
}

function verbs(items: { title: string; subtitle: string }[]): (Node | null)[] {
  if (!items.length) return [];
  return [sectionHeader({ title: 'What it does' }), group(...items.map((v) => row({ kind: 'plain', ...v })))];
}

// ── the record ────────────────────────────────────────────────────────────

function rowRecord(r: RowRecord, lost: string, noun: string): (Node | null)[] {
  // a record with nothing in it is one line, not five zeros
  if (r.boards === 0) return [sectionHeader({ title: `With this ${noun}` }), group(row({ kind: 'plain', title: 'No boards yet.', dim: true }))];
  return [
    sectionHeader({ title: `With this ${noun}` }),
    group(
      row({ kind: 'value', title: 'Boards', detail: `${num(r.boards)} · ${num(r.cleared)} cleared` }),
      row({ kind: 'value', title: 'Put down', detail: num(r.kills) }),
      row({ kind: 'value', title: 'Hits landed', detail: num(r.hits) }),
      row({ kind: 'value', title: lost, detail: num(lost === 'Balls lost' ? r.ballsLost : r.breaches) }),
      row({ kind: 'value', title: 'Points scored', detail: num(r.points) }),
    ),
  ];
}

// ── W13 · a ball ──────────────────────────────────────────────────────────

// the numbers a player acts on, in words they use
const BALL_STATS: Stat<BallDef>[] = [
  { key: 'damage', label: 'Hit', fmt: 'abs' },
  { key: 'speed', label: 'Serve speed', fmt: 'abs' },
  { key: 'cap', label: 'Top speed', fmt: 'abs' },
  { key: 'gain', label: 'Faster per catch', fmt: 'mult' },
  { key: 'knock', label: 'Shove', fmt: 'mult' },
  { key: 'drops', label: 'Drops', fmt: 'mult' },
];

const WORDS: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
const word = (n: number): string => WORDS[n] ?? String(n);

function pacePart(p: number): string {
  if (Math.abs(p - 0.5) < 0.03) return 'half its pace';
  if (Math.abs(p - 1 / 3) < 0.03) return 'a third of its pace';
  if (Math.abs(p - 0.25) < 0.03) return 'a quarter of its pace';
  return `${Math.round(p * 100)} % of its pace`;
}

/** the boards a ball is right for (`BallDef.good`), in the player's words */
const GOOD_WORDS: Record<BallGood, string> = {
  brutes: 'Brutes', runners: 'Runners', crowd: 'A big crowd', sparse: 'A thin crowd', dark: 'The dark', hazard: 'A wreck in the lane',
};

function goodRow(def: BallDef): Node | null {
  if (!def.good.length) return null;
  return group(row({ kind: 'value', title: 'Good against', detail: def.good.map((g) => GOOD_WORDS[g]).join(' · ') }));
}

function ballVerbs(def: BallDef): { title: string; subtitle: string }[] {
  const out: { title: string; subtitle: string }[] = [];
  // a hit by kind (`vs`); the trade's Hit bar is the damage to everything else
  for (const t of ZOMBIE_TYPES) {
    const n = def.vs?.[t];
    if (n === undefined || n === def.damage) continue;
    const z = CONFIG.zombies[t];
    const name = z.name.toLowerCase();
    out.push(n >= z.hp
      ? { title: `Puts a ${name} down in one`, subtitle: `Hits a ${name} for ${word(n)}, and anything else for ${word(def.damage)}.` }
      : { title: `Hits a ${name} for ${word(n)}`, subtitle: `Anything else for ${word(def.damage)}.` });
  }
  if (def.chill) {
    out.push({ title: 'Chills what it hits', subtitle: `It walks at ${pacePart(def.chill.pace)} for ${def.chill.seconds} seconds, and staggers longer.` });
    if (def.chill.burst) out.push({ title: 'What it puts down shatters', subtitle: 'The ice chills every body standing near it, as if the ball had touched it.' });
  }
  if (def.plough) out.push({ title: 'Ploughs through', subtitle: 'Carries on through a body it puts down. One it only hurts still returns it.' });
  if (def.burn) {
    const b = def.burn;
    out.push({ title: 'Sets what it hits alight', subtitle: `${b.seconds} seconds of fire, and it spreads to the body beside it.` });
    out.push({ title: 'What burns runs', subtitle: `A burning body comes at you at ${Math.round(b.panic * 100)} % pace, and drops nothing when it goes down.` });
  }
  if (def.arc) {
    const a = def.arc;
    out.push({ title: 'A kill passes the charge on', subtitle: `To the nearest body within reach, and on again, ${word(a.hops)} times.` });
    const kills = ZOMBIE_TYPES.filter((t) => (a.vs?.[t] ?? a.damage) >= CONFIG.zombies[t].hp);
    if (kills.length) {
      const names = kills.map((t) => `${CONFIG.zombies[t].name.toLowerCase()}s`).join(' and ');
      out.push({ title: `The charge puts ${names} down`, subtitle: 'Anything heavier it lands on is flung aside instead.' });
    }
    out.push({ title: 'What it shocks is thrown apart', subtitle: 'Each body the charge lands on is knocked sideways, so the next jump finds fewer.' });
  }
  if (def.pull) {
    out.push({ title: 'Draws the horde', subtitle: 'Every body near it in flight is pulled toward it, and follows it home.' });
    out.push({ title: 'Unmakes what it puts down', subtitle: 'No body left on the road. The ground takes it.' });
  }
  if (def.charge) {
    const c = def.charge;
    out.push({ title: 'Hits harder the further it flies', subtitle: `A point more for every ${c.per} units flown since the last body, up to ${c.max}. A wall keeps the charge; a body spends it.` });
  }
  if (def.rift) {
    out.push({ title: 'Through the walls', subtitle: 'Out through one side, back in through the other at the same height. A boarded stretch is still a wall.' });
  }
  return out;
}

/** A ball that is yours is bought a few at a time, and the page says how many
 *  (the Standard never runs out). No sheet first: the count that moves under
 *  the button is the confirmation. */
function stockFoot(c: Between, kind: BallKind, here: Page[]): Node {
  if (kind === 'standard') return button({ text: 'Never runs out', style: 'gray', disabled: true });
  const price = CONFIG.stash.price[kind];
  const lots = CONFIG.stash.lots;
  return el('div', 'it-lots',
    ...lots.map((n, i) => {
      const cost = price * n;
      const can = c.profile.scrap >= cost;
      return button({
        text: `Buy ${n} · ${num(cost)} scrap`, label: el('span', null, `Buy ${n} · `, scrap(cost)),
        style: i === 0 && can ? 'filled' : 'gray', role: i === 0 ? 'primary' : 'secondary', disabled: !can,
        onTap: () => c.onProfile(buyBalls(c.profile, kind, n), stackOf(here)),
      });
    }),
  );
}

export const ballPage = (kind: BallKind, from: From = FROM_CAMP): Page => (c, here) => {
  const def = CONFIG.balls[kind];
  const owned = unlockedBalls(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, false, true);
  if (w.state === 'hidden') return hiddenPage(c, `ball-${kind}`, from, 'ball', w.feat!);
  const isBase = kind === 'standard';
  const st = standing(w, 'Ball');
  // a ball that is yours says how many there are
  if (owned) st.eyebrow = `Ball · ${stashNote(c.profile, kind)}`;
  const reserved = c.run.siege || c.run.done ? 0 : c.run.carried[kind];
  return itemScreen(c, {
    id: `ball-${kind}`, back: from.back, tab: from.tab, name: def.name, line: def.line, art: ballArt(kind, true), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: isBase ? 'The baseline' : 'What changes · against Standard' }),
      trade(CONFIG.balls, def, CONFIG.balls.standard, BALL_STATS, isBase, 'Standard'),
      goodRow(def),
      ...verbs(ballVerbs(def)),
      ...rowRecord(c.profile.stats.balls[kind], 'Balls lost', 'ball'),
      ...rowContracts(c, { ball: kind }, stackOf(here)),
      ...(owned ? marksSection(c, here, kind) : []),
      ...wayRows(c, w),
      // a night waiting with some packed: still the stash's until it is banked
      c.suspended && reserved > 0 ? footnote(`${reserved} of them packed for the night waiting.`) : null,
    ],
    footLine: wayLine(c, w),
    // yours: bought a lot at a time; not yet: the way in (a ball is packed,
    // never equipped)
    foot: owned ? stockFoot(c, kind, here) : wayFoot(c, w, def, () => ballArt(kind), () => {}, (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── a shield ──────────────────────────────────────────────────────────────

const PADDLE_STATS: Stat<PaddleDef>[] = [
  { key: 'w', label: 'Width', fmt: 'mult' },
  { key: 'weight', label: 'Weight', fmt: 'mult' },
  { key: 'maxAngle', label: 'Angle off the edge', fmt: 'deg' },
  { key: 'gain', label: 'Faster per catch', fmt: 'mult' },
  { key: 'slide', label: 'Bodies slide off', fmt: 'mult' },
  { key: 'contact', label: 'Hurts what leans on it', fmt: 'abs' },
];

function paddleVerbs(def: PaddleDef): { title: string; subtitle: string }[] {
  const out: { title: string; subtitle: string }[] = [];
  if (def.sticky) out.push({ title: 'Holds the ball', subtitle: 'Every catch holds it. Tap to serve it from where it sits.' });
  if (def.contact > 0) out.push({ title: 'Hurts what leans on it', subtitle: 'A body held against it takes a hit at a time.' });
  if (def.active) out.push({ title: 'Shove', subtitle: `Tap while the ball is up. ${def.active.charges} charges, one back every ${def.active.recharge} seconds.` });
  if (def.unfold) out.push({ title: 'Unfolds with the rally', subtitle: `${Math.round(def.unfold.from * 100)} % wide to start. Every clean catch opens it, full at ${def.unfold.at}. A lost ball folds it.` });
  if (def.hole) out.push({ title: 'Open in the middle', subtitle: 'The middle pane is gone. A ball into it goes straight through.' });
  if (def.lure) out.push({ title: 'Draws the horde', subtitle: 'Its light pulls every body toward the shield. They clump for the ball, and they press your line.' });
  if (def.english) out.push({ title: 'Bends with the swing', subtitle: `A catch on the move bends the return the way you were moving, up to ${Math.round(def.english.max * 180 / Math.PI)}°.` });
  if (def.ceiling) out.push({ title: 'Never gets frantic', subtitle: `The ball never comes off it faster than ${Math.round(def.ceiling * 100)} % of its top speed.` });
  return out;
}

export const paddlePage = (kind: PaddleKind, from: From = FROM_CAMP): Page => (c, here) => {
  const def = CONFIG.paddles[kind];
  const owned = unlockedPaddles(c.profile).includes(kind);
  const lost = c.profile.lost.includes(kind) ? { price: replacePrice(kind), onFallen: c.profile.fallen?.paddle === kind } : undefined;
  const w = wayIn(def, c.profile, owned, equippedRows(c).paddle === kind, true, lost);
  if (w.state === 'hidden') return hiddenPage(c, `shield-${kind}`, from, 'shield', w.feat!);
  const isBase = kind === 'cordon';
  const st = standing(w, 'Shield');
  return itemScreen(c, {
    id: `shield-${kind}`, back: from.back, tab: from.tab, name: def.name, line: def.line, art: paddleArt(kind, true), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: isBase ? 'The baseline' : 'What changes · against the Cordon' }),
      trade(CONFIG.paddles, def, CONFIG.paddles.cordon, PADDLE_STATS, isBase, 'the Cordon'),
      ...verbs(paddleVerbs(def)),
      ...(owned ? marksSection(c, here, kind) : []),
      ...(owned ? looksSection(c, here, 'paddle', kind) : []),
      ...rowRecord(c.profile.stats.paddles[kind], 'Got through', 'shield'),
      ...rowContracts(c, { paddle: kind }, stackOf(here)),
      ...wayRows(c, w),
    ],
    footLine: w.state === 'lost' && !w.canBuy ? nearestPay(c, w.price! - c.profile.scrap) : wayLine(c, w),
    // a lost shield is bought back for a share of its price, through the buy sheet
    foot: w.state === 'lost'
      ? (w.canBuy
        ? button({
          text: `Replace · ${num(w.price!)} scrap`, label: el('span', null, 'Replace · ', scrap(w.price!)), style: 'filled', role: 'primary',
          onTap: () => c.shell.push(() => buySheet(c, def.name, paddleArt(kind), w.price!, () => c.onProfile(replaceShield(c.profile, kind), stackOf(here)))),
        })
        : button({ text: `Replace · ${num(w.price!)} scrap`, label: el('span', null, 'Replace · ', scrap(w.price!)), style: 'gray', disabled: true }))
      : wayFoot(c, w, def, () => paddleArt(kind),
        () => equipPaddle(c, here, kind, c.profile.survivor),
        (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── a perk ────────────────────────────────────────────────────────────────

/** a tier on a shelf is its odds said plainly; the tones are the draft
 *  card's (violet scarce, gold prized) */
export const PERK_NOTE: Record<PerkTier, { text: string; tone?: Tone }> = {
  common: { text: 'Offered often' },
  scarce: { text: 'Offered rarely', tone: 'perk' },
  prized: { text: 'Almost never offered', tone: 'gold' },
};

/** the footprint as a word for the eyebrow, beside its glyph */
const SLOT_WORD: Record<string, string> = { shield: 'Shield', ball: 'Ball', night: 'Night' };

/** what a perk writes, in the player's words: one line per `RunMods` float */
function perkRows(id: string): HTMLElement[] {
  const def = CONFIG.perks[id];
  const m = def.mods ?? {};
  const out: HTMLElement[] = [];
  if (m.paddle !== undefined) out.push(row({ kind: 'value', title: 'Shield width', detail: `×${tidy(m.paddle)}` }));
  if (m.shield !== undefined) out.push(row({ kind: 'value', title: 'Shield pips', detail: String(m.shield) }));
  if (m.blast !== undefined) out.push(row({ kind: 'value', title: 'Blasts armed at every opening', detail: `+${m.blast}` }));
  if (m.pierce !== undefined) out.push(row({ kind: 'value', title: 'Pierce, from the first body', detail: `${m.pierce} s` }));
  if (m.drops !== undefined) out.push(row({ kind: 'value', title: 'Kills that drop something', detail: `×${tidy(m.drops)}` }));
  if (m.knock !== undefined) out.push(row({ kind: 'value', title: 'Shove on every hit', detail: `×${tidy(m.knock)}` }));
  // a ball's own verb, said as what that ball does, stronger
  if (m.burn !== undefined) out.push(row({ kind: 'value', title: 'How long and how far the fire burns', detail: `×${tidy(m.burn)}` }));
  if (m.chill !== undefined) out.push(row({ kind: 'value', title: 'How long a body stays slow', detail: `×${tidy(m.chill)}` }));
  if (m.arc !== undefined) out.push(row({ kind: 'value', title: 'Bodies the charge jumps', detail: `+${m.arc}` }));
  if (m.pull !== undefined) out.push(row({ kind: 'value', title: 'How hard it pulls', detail: `×${tidy(m.pull)}` }));
  if (m.charge !== undefined) out.push(row({ kind: 'value', title: 'How high the charge builds', detail: `×${tidy(m.charge)}` }));
  if (m.vs !== undefined) out.push(row({ kind: 'value', title: 'Every hit', detail: `×${tidy(m.vs)}` }));
  if (def.once?.pack) out.push(row({ kind: 'value', title: 'Of every ball in your pack, on taking it', detail: `+${def.once.pack}` }));
  if (def.ball) out.push(row({ kind: 'value', title: 'Dealt while your pack holds', detail: CONFIG.balls[def.ball].name }));
  if (def.once?.lives) out.push(row({ kind: 'value', title: def.once.lives === 1 ? 'A life, on taking it' : 'Lives, on taking it', detail: `+${def.once.lives}` }));
  if (def.once?.scrap) out.push(row({ kind: 'value', title: 'Scrap, on taking it', detail: scrap(def.once.scrap, { sign: '+' }) }));
  return out;
}

export const perkPage = (id: string): Page => (c) => {
  const def = CONFIG.perks[id];
  const note = PERK_NOTE[def.tier];
  const held = c.profile.stats.perks[id] ?? 0;
  return itemScreen(c, {
    id: `perk-${id}`, back: 'Perks', name: def.name, line: def.line, art: perkGlyph(def.slot, true),
    chip: def.tier === 'common' ? null : { text: def.tier === 'scarce' ? 'Scarce' : 'Prized', tone: note.tone ?? 'neutral' },
    eyebrow: `Perk · ${note.text} · ${SLOT_WORD[def.slot]}`,
    body: [
      sectionHeader({ title: 'What it changes' }),
      group(...perkRows(id)),
      sectionHeader({ title: 'With this perk' }),
      group(row({ kind: 'value', title: 'Dawns reached with it', detail: num(held) })),
      footnote('Drafted on the road. Gone at dawn.'),
    ],
    foot: null,
  });
};

// ── a survivor ────────────────────────────────────────────────────────────

const stat = (value: string, label: string): HTMLElement =>
  el('div', 'it-stat-n', el('div', { class: 'it-stat-n__value t-title-2', text: value }), el('div', { class: 'it-stat-n__label t-footnote', text: label }));

/** the record as a strip: the three numbers a night is judged by, then rows */
function nightRecord(r: NightRecord): (Node | null)[] {
  return [
    sectionHeader({ title: 'With this survivor' }),
    el('div', 'it-stats', stat(num(r.nights), 'Nights'), stat(num(r.dawns), 'Dawns'), stat(num(r.best), 'Best night')),
    group(
      row({ kind: 'value', title: 'Boards', detail: num(r.boards) }),
      row({ kind: 'value', title: 'Put down', detail: num(r.kills) }),
    ),
    r.nights === 0 ? footnote('No nights yet.') : null,
  ];
}

/** The kit strip: the shield (its mark in the corner), the pack and its
 *  slots. With a night waiting it is that night's; otherwise the next's.
 *  `back` names the page it sits on, for the pages its slots open. */
export function kitStrip(c: Between, here: Page[], who: SurvivorKind, back = 'Camp'): HTMLElement {
  const p = c.profile;
  const onRoad = kitInUse(c, who);
  const paddle = onRoad ? c.run.paddleKind : paddleFor(p, who);
  const pack = onRoad ? c.run.carried : packFor(p, undefined, who);
  const size = onRoad ? c.run.slots : packSlots(p, who);
  const mark = p.marks[paddle] ?? 0;
  // every slot opens its picker; on the road, the row's page instead
  const items: SlotOpts[] = [
    {
      art: paddleArt(paddle), name: CONFIG.paddles[paddle].name, note: 'Shield',
      ...(mark > 0 ? { mark: { text: mark === 1 ? 'II' : 'III', tone: 'tint' as Tone } } : {}),
      onTap: onRoad ? () => openPage(c, here, paddlePage(paddle, { back, tab: 'camp' })) : () => c.shell.push(() => choosePaddle(c.run, c.profile, equipActions<PaddleKind>(c, here, 'paddle', who))),
    },
    { art: packArt(packKindFor(p, who)), name: CONFIG.stash.packs[packKindFor(p, who)].name, note: `${size} balls`, onTap: () => openPage(c, here, packPage({ back, tab: 'camp' })) },
    ...packSlotItems(c, here, pack, size, who, back),
  ];
  return slots(items);
}

/** The Relief's page: the levels cleared by hand, per place and difficulty —
 *  Hard's version of a level cleared on Easy is a board not held. */
function watchesStood(c: Between): (Node | null)[] {
  const places = unlockedPlaces(c.profile);
  return [
    sectionHeader({ title: 'Boards it can hold' }),
    group(...places.map((place) => {
      const held = heldFor(c.profile, place);
      const stood = held.filter((h) => h.at > 0);
      return row({
        kind: 'plain',
        title: CONFIG.scenes[place].name,
        subtitle: stood.length
          ? stood.map((h) => `${CONFIG.difficulty[h.tier].name} ${h.at} of ${h.of}`).join(' · ')
          : 'None cleared here yet.',
        dim: stood.length === 0,
      });
    })),
  ];
}

export const survivorPage = (kind: SurvivorKind, from: From = FROM_CAMP): Page => (c, here) => {
  const def = CONFIG.survivors[kind];
  const owned = unlockedSurvivors(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, c.profile.survivor === kind, true);
  if (w.state === 'hidden') return hiddenPage(c, `survivor-${kind}`, from, 'survivor', w.feat!);
  const st = standing(w, 'Survivor');
  // typed through string: with one row in the table "every other row" is `never`
  const others = (SURVIVOR_KINDS as string[]).filter((k) => k !== kind) as SurvivorKind[];
  return itemScreen(c, {
    id: `survivor-${kind}`, back: from.back, tab: from.tab, name: def.name, line: def.line, art: liveHero(c.onHero, kind), hero: 'live', colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      // the kit first: it is what the hero above is wearing
      sectionHeader({ title: 'Standing in' }),
      kitStrip(c, here, kind, def.name),
      sectionHeader({ title: 'What they bring' }),
      group(
        def.ability
          ? row({ kind: 'plain', title: def.ability.name, subtitle: def.ability.line })
          : row({ kind: 'plain', title: 'Nothing but nerve', subtitle: 'The shield, the ball, and nerve.' }),
        // the dive's one price (its reach is in arena units, which mean nothing)
        def.dive ? row({ kind: 'value', title: 'Down after a save', detail: `${def.dive.down.toFixed(1)} s` }) : null,
      ),
      // the watches stood: what the Relief may hold
      ...(def.relief ? watchesStood(c) : []),
      ...(owned ? looksSection(c, here, 'survivor', kind) : []),
      ...nightRecord(c.profile.stats.survivors[kind]),
      ...rowContracts(c, { survivor: kind }, stackOf(here)),
      // every other survivor, locked ones with the way in
      others.length ? sectionHeader({ title: 'Others' }) : null,
      others.length
        ? group(...others.map((k) => {
          const o = CONFIG.survivors[k];
          const ow = wayIn(o, c.profile, unlockedSurvivors(c.profile).includes(k), c.profile.survivor === k, true);
          return row({
            kind: 'navigation', title: ow.state === 'hidden' ? 'Unknown survivor' : o.name,
            subtitle: ow.state === 'hidden' ? `${ow.feat!.line} to reveal.` : o.hook, detail: ow.note, dim: ow.state === 'locked' || ow.state === 'hidden',
            // nothing for one still hidden: you have not seen it yet
            icon: ow.state === 'hidden' ? undefined : survivorArt(k),
            onTap: () => openPage(c, here, survivorPage(k, { back: def.name, tab: from.tab })),
          });
        }))
        : null,
      ...wayRows(c, w, 'night'),
    ],
    footLine: wayLine(c, w),
    foot: wayFoot(c, w, def, () => survivorArt(kind),
      () => {
        // a night under way keeps its survivor: the change is the next night's
        c.onSurvivor(kind, stackOf(here));
      },
      (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── W22 · Drops ───────────────────────────────────────────────────────────

/** the three drops, drawn as themselves, with how many caught */
export const dropsPage: Page = (c) => {
  return betweenPage(c, { id: 'drops', title: 'Drops', back: 'Camp', tab: 'camp' },
    group(...DROP_KINDS.map((k) => {
      const def = CONFIG.drops.kinds[k];
      return row({ kind: 'plain', title: def.name, subtitle: def.line, icon: dropArt(k), detail: `${num(c.profile.stats.drops[k])} caught` });
    })),
    // the odds as a fraction: "one in four" is a fact about play
    footnote(`About one kill in ${word(Math.round(1 / CONFIG.drops.chance))} drops one. A Lantern or a perk raises the odds.`),
  );
};
