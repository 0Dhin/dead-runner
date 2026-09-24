// W13 AN ITEM — a ball's, a shield's, a perk's or a survivor's own page —
// and W22 Drops, the reference beside them (docs/screens/collection.md, 2026-09-17).
//
// THE PRODUCT-PAGE RHYTHM the design drew for Ember, cut for every table:
// the row as itself on a card with its state in the corner; the name; one
// tinted line saying where it stands with you; its line; then WHAT CHANGES
// against the baseline as paired bars — the row's bar in its own colour
// over the baseline's in grey, the delta beside; what it DOES, as rows;
// your RECORD with it (`meta/record.ts`); the way in, if it is not yet
// yours; and ONE action pinned at the foot — take it in, buy it, or nothing
// to do. A hidden row is a question mark with the feat under it, and
// nothing else: a page that names it has revealed it.
//
// NO GOOD, NO BAD. Every ball and shield is a sidegrade by law
// (docs/decisions/2026-09-15-every-row-is-a-sidegrade.md), so a delta is a number in quiet ink and never green or
// red — a page that coloured Ember's +2 hit good and its pace a cost would
// be arguing with the game.
//
// A change made here — equipping, buying — redraws the whole stack under
// it (`stackOf`), so backing out to the shelf and the hub shows now.

import { BALL_KINDS, CONFIG, DROP_KINDS, PACK_KINDS, SURVIVOR_KINDS, ZOMBIE_TYPES, marksOf, type BallDef, type BallGood, type BallKind, type Earned, type PaddleDef, type PaddleKind, type PerkTier, type SurvivorKind } from '../../config.ts';
import { buyBalls, buyLook, buyMark, buyPack, markPrice, packFor, packSlots, paddleFor, replacePrice, replaceShield, spend, unlockedBalls, unlockedPacks, wearLook, wearPack, unlockedPaddles, unlockedSurvivors, heldFor, unlockedPlaces, withKit, packKindFor } from '../../meta/profile.ts';
import type { NightRecord, RowRecord } from '../../meta/record.ts';
import { standColour } from '../art.ts';
import { el } from '../el.ts';
import { cssHex, num } from '../format.ts';
import { type SlotOpts, type Tone, button, chip, footnote, group, row, scrap, sectionHeader, slots } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, dropArt, liveHero, packArt, packedList, paddleArt, perkGlyph, stashNote, survivorArt, wayIn, type PickActions, type WayIn } from './loadout.ts';
import { choosePaddle, packPicker } from './picker.ts';
import { betweenPage, equippedRows, openPage, stackOf, type Between, type Page } from './between-shell.ts';
import { nearestPay, rowContracts, tabDots } from './contracts.ts';
import './item.css';

// ── the page shape ────────────────────────────────────────────────────────

export interface ItemOpts {
  id: string;
  back: string;
  name: string;
  line: string;
  art: Node;
  /** THE LIVE HERO (2026-09-24): the plate is the rig drawn live, taller */
  hero?: 'live';
  /** the row's own colour, for its bars */
  colour?: number;
  chip: { text: string; tone: Tone } | null;
  /** the tinted line: kind, and where it stands with you */
  eyebrow: string;
  body: (Node | null)[];
  foot: Node | null;
  /** one line under the foot: where the scrap a price still needs would
   *  come from (`nearestPay`) */
  footLine?: string | undefined;
}

export function itemScreen(c: Between, o: ItemOpts): Screen {
  return {
    id: o.id,
    chrome: {
      // an inline title — the large one is the name, in the page — and the
      // tab bar kept live: visible chrome is tappable chrome
      nav: { kind: 'inline', title: o.name, back: { text: o.back, onTap: () => c.shell.pop() } },
      tabs: { active: 'collection', onPick: c.onTab, dots: tabDots(c) },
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
    // the WAY IN is the eyebrow of a locked row: the price, the road, or the
    // feat — the one fact about it worth reading before the line
    default: return { eyebrow: `${noun} · ${w.note}`, chip: { text: 'Locked', tone: 'neutral' } };
  }
}

/** the feat still to do, and how far along it is */
export function featRow(feat: NonNullable<WayIn['feat']>): HTMLElement {
  return el('div', 'it-feat',
    el('div', 'it-feat__head',
      el('div', { class: 'it-feat__line t-body', text: feat.line }),
      el('div', { class: 'it-feat__at t-footnote', text: `${num(feat.at)} of ${num(feat.n)}` }),
    ),
    el('div', 'it-feat__bar', el('i', { style: `width: ${Math.round((feat.at / Math.max(1, feat.n)) * 100)}%` })),
  );
}

/** THE WAY IN as rows: a feat and its progress, and — under a waiting
 *  night — when a change takes effect: the next board for a ball or a
 *  shield, the next night for a survivor, since a night is walked as one */
function wayRows(c: Between, w: WayIn, next: 'board' | 'night' = 'board'): (Node | null)[] {
  return [
    w.feat && w.state !== 'equipped' && w.state !== 'owned' ? sectionHeader({ title: 'The way in' }) : null,
    w.feat && w.state !== 'equipped' && w.state !== 'owned' ? group(featRow(w.feat)) : null,

    c.suspended && w.state === 'owned'
      ? footnote(next === 'board' ? 'A change is the next board’s.' : 'A change is the next night’s.')
      : null,
  ];
}

/** a price the player cannot meet says where the rest would come from,
 *  right under the button that says it */
const wayLine = (c: Between, w: WayIn): string | undefined =>
  (w.state === 'locked' && w.price !== undefined && !w.canBuy ? nearestPay(c, w.price - c.profile.scrap) : undefined);

/** …and as the one button: take it in, buy it, or the reason there is
 *  nothing to press — Gray and disabled, never hidden */
function wayFoot(c: Between, w: WayIn, def: Earned & { name: string }, art: () => Node, equip: () => void, buy: (cost: number) => void): Node | null {
  switch (w.state) {
    case 'equipped': return button({ text: 'Equipped', style: 'gray', disabled: true });
    case 'owned': return button({ text: 'Equip', style: 'filled', role: 'primary', onTap: equip });
    case 'hidden': return null;
    default:
      if (def.cost !== undefined) {
        const cost = def.cost;
        // BUYING ASKS FIRST (2026-09-21): the button opens the sheet, and
        // the sheet is where the scrap is spent — with the balance before
        // and after in front of the thumb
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

/**
 * THE BUY SHEET: the row, its price, the balance before and after, and the
 * one Filled button that spends. A tap on the page's Buy lands here rather
 * than spending, because a price is a decision and a phone thumb slips —
 * the same reason the give-up sheet exists. Not now is Gray; the ground
 * dismisses it too.
 */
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

/**
 * THE MARKS A ROW CAN TAKE (2026-09-24, `CONFIG.marks`): two past the row
 * as written, each a permanent share of the bag on boards played on this
 * row — bought in order, once the row has cleared the boards it asks. A
 * row says its next mark's price and how many boards are still to go,
 * and every mark before it says Taken.
 */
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

/**
 * THE LOOKS A ROW CAN WEAR (2026-09-24, `CONFIG.wardrobe`): the row as
 * issued, and each outfit or paint there is for it — a swatch of its
 * colours, and the one small button that buys it, wears it, or says it is
 * worn. A look is only ever a look, so the page says nothing more about one.
 */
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

/**
 * THE PACK'S PAGE (2026-09-24, `CONFIG.stash.packs`): what the bearer
 * carries the night's balls in, worn on his back — three tiers, each
 * earned like a row, the one worn saying so, and what the stash holds
 * under them. The one place the pack is chosen; the loadout's Pack sheet
 * only fills it.
 */
/** WHOSE KIT IS ON THE ROAD (2026-09-24, the roster): a night under way —
 *  waiting, or a walk's later leg — is walked with the survivor it went out
 *  as, and THEIR kit is the run's until it ends; every other survivor's is
 *  free to change. A siege takes the day's kit and touches nobody's. */
const kitInUse = (c: Between, who: SurvivorKind): boolean => !c.run.siege && who === c.run.survivorKind && (c.suspended !== null || c.run.leg > 0);

/** THE PACK PICKER FROM A PAGE (2026-09-24, `picker.ts`): a tap packs or
 *  unpacks one and the sheet redraws in place; closing it redraws the
 *  page under it, so the slots show what was packed */
function openPackPicker(c: Between, here: Page[], who: SurvivorKind): void {
  const sheet = (): Screen => packPicker(packFor(c.profile, undefined, who), c.profile, packSlots(c.profile, who), {
    onChange(next) { c.onPackSet(next, who); c.shell.replace(sheet); },
    onClose() { c.shell.pop(); c.onProfile(c.profile, stackOf(here)); },
  });
  c.shell.push(sheet);
}

/** A SHIELD OR A SURVIVOR PICKED FROM A PAGE'S SLOT: the page's own
 *  Equip, through the picker — tonight's while a night is not under way,
 *  and every night's after. A priced row is bought on its page. */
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

/** A SHIELD EQUIPPED ON A SURVIVOR (their kit); tonight's too, while that
 *  survivor is the run's and the night is not yet under way */
function equipPaddle(c: Between, here: Page[], kind: PaddleKind, who: SurvivorKind): void {
  if (who === c.run.survivorKind && !kitInUse(c, who) && !c.run.siege) c.run.paddleKind = kind;
  c.onProfile(withKit(c.profile, { paddle: kind }, who), stackOf(here));
}

/** THE PACK'S SLOTS (2026-09-24): as many as the pack holds, each the ball
 *  packed in it or empty — every one opens the pack picker, since a slot
 *  is where packing is done; on the road a packed ball opens its page */
function packSlotItems(c: Between, here: Page[], pack: Record<BallKind, number>, size: number, who: SurvivorKind): SlotOpts[] {
  const packed = packedList(pack);
  const onRoad = kitInUse(c, who);
  const out: SlotOpts[] = [];
  for (let i = 0; i < size; i++) {
    const k = packed[i];
    out.push(k
      ? { art: ballArt(k), name: CONFIG.balls[k].name, onTap: onRoad ? () => openPage(c, here, ballPage(k)) : () => openPackPicker(c, here, who) }
      : { art: null, name: 'Empty', empty: true, ...(onRoad ? {} : { onTap: () => openPackPicker(c, here, who) }) });
  }
  return out;
}

/** THE PACK'S PAGE IS THE INVENTORY (2026-09-24): the tier worn, photographed;
 *  its slots with what is packed, each a way into the pack picker; the
 *  stash as rows that lead to the balls' pages; and the tiers, each earned
 *  like a row. */
const packPage: Page = (c, here) => {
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
    id: 'pack', back: 'Collection', name: def.name, line: def.line,
    art: packArt(worn, true), colour: CONFIG.render.colors.fallen,
    chip: { text: `${def.slots} balls`, tone: 'tint' }, eyebrow: 'Pack · Worn',
    body: [
      sectionHeader({ title: onRoad ? 'In the pack tonight' : 'In the pack' }),
      slots(packSlotItems(c, here, pack, size, who)),
      footnote(onRoad ? 'A pack on the road stays packed. The next night packs again.' : 'Tap a slot to pack. Everything your fallen carries away rides in it.'),
      sectionHeader({ title: 'The stash' }),
      mine.length
        ? group(...mine.map((k) => row({ kind: 'navigation', title: CONFIG.balls[k].name, subtitle: CONFIG.balls[k].hook, icon: ballArt(k), detail: `${num(p.stock[k])}`, onTap: () => openPage(c, here, ballPage(k)) })))
        : group(row({ kind: 'plain', title: 'Nothing yet', subtitle: 'The Standard never runs out. Other balls are earned, bought or found, and come with a few to start.' })),
      footnote('More are bought on their pages.'),
      sectionHeader({ title: 'Packs' }),
      group(...tiers),
    ],
    foot: null,
  });
};

/** a hidden row's page: the question mark and the feat, nothing revealed */
function hiddenPage(c: Between, id: string, back: string, noun: string, feat: NonNullable<WayIn['feat']>): Screen {
  return itemScreen(c, {
    id, back,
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

/** a value on its own — the baseline's page */
function said(v: number, fmt: Stat<unknown>['fmt']): string {
  if (fmt === 'deg') return `${Math.round(v * DEG)}°`;
  if (fmt === 'mult') return v === 1 ? 'the baseline' : `×${tidy(v)}`;
  return v === 0 ? 'none' : tidy(v);
}

/** …and against the baseline */
function delta(v: number, b: number, fmt: Stat<unknown>['fmt']): string {
  if (v === b) return 'same';
  if (v === 0) return 'none';
  if (fmt === 'deg') return `${v > b ? '+' : '−'}${Math.round(Math.abs(v - b) * DEG)}°`;
  if (fmt === 'mult') return b === 0 ? said(v, 'abs') : `×${tidy(v / b)}`;
  return `${v > b ? '+' : '−'}${tidy(Math.abs(v - b))}`;
}

/** ONLY WHAT DIFFERS (2026-09-21). Ember's page drew seven bars and four
 *  of them said "same"; the trade is the rows that move, and one line under
 *  them says the rest is the baseline's. The baseline's own page shows
 *  every number, because there it is the reference. `baseName` is the
 *  player's word for that row. */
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

/** what a row DOES beyond its numbers: its verbs, as rows */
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

// the numbers a player ACTS on, in words they use. The light a row throws
// is a picture and went (2026-09-21)
const BALL_STATS: Stat<BallDef>[] = [
  { key: 'damage', label: 'Hit', fmt: 'abs' },
  { key: 'speed', label: 'Serve speed', fmt: 'abs' },
  { key: 'cap', label: 'Top speed', fmt: 'abs' },
  { key: 'gain', label: 'Faster per catch', fmt: 'mult' },
  { key: 'knock', label: 'Shove', fmt: 'mult' },
  { key: 'drops', label: 'Drops', fmt: 'mult' },
];

/** small numbers in words, the way the rest of the copy says them */
const WORDS: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
const word = (n: number): string => WORDS[n] ?? String(n);

/** a fraction of a body's pace, the way somebody would say it */
function pacePart(p: number): string {
  if (Math.abs(p - 0.5) < 0.03) return 'half its pace';
  if (Math.abs(p - 1 / 3) < 0.03) return 'a third of its pace';
  if (Math.abs(p - 0.25) < 0.03) return 'a quarter of its pace';
  return `${Math.round(p * 100)} % of its pace`;
}

/** THE BOARDS A BALL IS RIGHT FOR (`BallDef.good`, 2026-09-24), in the
 *  player's words — the same kinds the preview marks a ball against */
const GOOD_WORDS: Record<BallGood, string> = {
  brutes: 'Brutes', runners: 'Runners', crowd: 'A big crowd', sparse: 'A thin crowd', dark: 'The dark', hazard: 'A wreck in the lane',
};

function goodRow(def: BallDef): Node | null {
  if (!def.good.length) return null;
  return group(row({ kind: 'value', title: 'Good against', detail: def.good.map((g) => GOOD_WORDS[g]).join(' · ') }));
}

function ballVerbs(def: BallDef): { title: string; subtitle: string }[] {
  const out: { title: string; subtitle: string }[] = [];
  // A HIT BY KIND (`vs`): the Ember's brute in one, the Bowling's walker —
  // the trade's Hit bar is the row's damage to everything else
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

/** THE STASH'S FOOT (2026-09-24): a ball that is yours is BOUGHT a few at a
 *  time, and the page says how many there are — the Standard is free and
 *  never runs out. No sheet first: a ball is small change and the count
 *  that moves under the button is the confirmation */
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

export const ballPage = (kind: BallKind): Page => (c, here) => {
  const def = CONFIG.balls[kind];
  const owned = unlockedBalls(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, false, true);
  if (w.state === 'hidden') return hiddenPage(c, `ball-${kind}`, 'Balls', 'ball', w.feat!);
  const isBase = kind === 'standard';
  const st = standing(w, 'Ball');
  // a ball that is yours says how many there are, where "Yours" was
  if (owned) st.eyebrow = `Ball · ${stashNote(c.profile, kind)}`;
  const reserved = c.run.siege || c.run.done ? 0 : c.run.carried[kind];
  return itemScreen(c, {
    id: `ball-${kind}`, back: 'Balls', name: def.name, line: def.line, art: ballArt(kind, true), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: isBase ? 'The baseline' : 'What changes · against Standard' }),
      trade(CONFIG.balls, def, CONFIG.balls.standard, BALL_STATS, isBase, 'Standard'),
      goodRow(def),
      ...verbs(ballVerbs(def)),
      ...rowRecord(c.profile.stats.balls[kind], 'Balls lost', 'ball'),
      // the contracts written against this row, once it is yours
      ...rowContracts(c, { ball: kind }, stackOf(here)),
      // THE MARKS (2026-09-24): its ladder, once it is yours
      ...(owned ? marksSection(c, here, kind) : []),
      ...wayRows(c, w),
      // a night waiting with some of these packed: they are still the
      // stash's until it is banked, and the page says they are spoken for
      c.suspended && reserved > 0 ? footnote(`${reserved} of them packed for the night waiting.`) : null,
    ],
    footLine: wayLine(c, w),
    // yours: bought a lot at a time; not yet: the way in (never "Equip" — a
    // ball is packed, not equipped, so the equip branch is unreachable here)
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

export const paddlePage = (kind: PaddleKind): Page => (c, here) => {
  const def = CONFIG.paddles[kind];
  const owned = unlockedPaddles(c.profile).includes(kind);
  const lost = c.profile.lost.includes(kind) ? { price: replacePrice(kind), onFallen: c.profile.fallen?.paddle === kind } : undefined;
  const w = wayIn(def, c.profile, owned, equippedRows(c).paddle === kind, true, lost);
  if (w.state === 'hidden') return hiddenPage(c, `shield-${kind}`, 'Shields', 'shield', w.feat!);
  const isBase = kind === 'cordon';
  const st = standing(w, 'Shield');
  return itemScreen(c, {
    id: `shield-${kind}`, back: 'Shields', name: def.name, line: def.line, art: paddleArt(kind, true), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: isBase ? 'The baseline' : 'What changes · against the Cordon' }),
      trade(CONFIG.paddles, def, CONFIG.paddles.cordon, PADDLE_STATS, isBase, 'the Cordon'),
      ...verbs(paddleVerbs(def)),
      // THE MARKS (2026-09-24): its ladder, once it is yours
      ...(owned ? marksSection(c, here, kind) : []),
      // THE WARDROBE (2026-09-24): its paints, once it is yours
      ...(owned ? looksSection(c, here, 'paddle', kind) : []),
      ...rowRecord(c.profile.stats.paddles[kind], 'Got through', 'shield'),
      ...rowContracts(c, { paddle: kind }, stackOf(here)),
      ...wayRows(c, w),
    ],
    footLine: w.state === 'lost' && !w.canBuy ? nearestPay(c, w.price! - c.profile.scrap) : wayLine(c, w),
    // A LOST SHIELD IS REPLACED (2026-09-24): bought back for a share of
    // its price, through the same sheet a row is bought on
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

/** a tier on a shelf is its ODDS said plainly — how often the road offers
 *  it — because "Common" as a label teaches nothing and "almost never" is
 *  what a player actually wants to know about a prized row. The tones are
 *  the draft card's: violet for scarce, gold for prized. */
export const PERK_NOTE: Record<PerkTier, { text: string; tone?: Tone }> = {
  common: { text: 'Offered often' },
  scarce: { text: 'Offered rarely', tone: 'perk' },
  prized: { text: 'Almost never offered', tone: 'gold' },
};

/** the footprint, as a word for the eyebrow — the glyph beside it is the
 *  same fact drawn */
const SLOT_WORD: Record<string, string> = { shield: 'Shield', ball: 'Ball', night: 'Night' };

/** what a perk writes, in the player's words — each float of `RunMods`
 *  has one line here, and a row that adds a float adds one */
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
  // a ball's own verb (2026-09-24): said as what that ball does, stronger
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
    // how often the road offers it, and where it shows — the odds as a
    // percentage and a section explaining the footprint both went
    // (2026-09-21): the glyph is the footprint, drawn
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

/** one numeral of the record strip */
const stat = (value: string, label: string): HTMLElement =>
  el('div', 'it-stat-n', el('div', { class: 'it-stat-n__value t-title-2', text: value }), el('div', { class: 'it-stat-n__label t-footnote', text: label }));

/** THE RECORD AS A STRIP (2026-09-24): the three numbers a night is judged
 *  by, large, and the rest as rows */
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

/** THE KIT STRIP (2026-09-24): what the bearer is standing in — the shield
 *  equipped, its mark in the corner; the pack worn; and the pack's slots
 *  with what is packed — each a way to its page. With a night waiting it is
 *  that night's; otherwise what the next night takes. */
export function kitStrip(c: Between, here: Page[], who: SurvivorKind): HTMLElement {
  const p = c.profile;
  const onRoad = kitInUse(c, who);
  const paddle = onRoad ? c.run.paddleKind : paddleFor(p, who);
  const pack = onRoad ? c.run.carried : packFor(p, undefined, who);
  const size = onRoad ? c.run.slots : packSlots(p, who);
  const mark = p.marks[paddle] ?? 0;
  // every slot opens its picker (the loadout's rule, `picker.ts`); on the
  // road, where nothing is chosen, a slot opens the row's page instead
  const items: SlotOpts[] = [
    {
      art: paddleArt(paddle), name: CONFIG.paddles[paddle].name, note: 'Shield',
      ...(mark > 0 ? { mark: { text: mark === 1 ? 'II' : 'III', tone: 'tint' as Tone } } : {}),
      onTap: onRoad ? () => openPage(c, here, paddlePage(paddle)) : () => c.shell.push(() => choosePaddle(c.run, c.profile, equipActions<PaddleKind>(c, here, 'paddle', who))),
    },
    { art: packArt(packKindFor(p, who)), name: CONFIG.stash.packs[packKindFor(p, who)].name, note: `${size} balls`, onTap: () => openPage(c, here, packPage) },
    ...packSlotItems(c, here, pack, size, who),
  ];
  return slots(items);
}

/** The Relief's page: the boards it will hold, which are the LEVELS cleared
 *  by hand — per place, per difficulty (2026-09-18). It used to be an hour
 *  band, which was the right unit while a place's boards were never the same
 *  twice; with a campaign the level itself repeats, so "you have held this
 *  one before" can mean exactly that, and Hard's version of a level you
 *  cleared on Easy is honestly a board you have not held. */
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

export const survivorPage = (kind: SurvivorKind): Page => (c, here) => {
  const def = CONFIG.survivors[kind];
  const owned = unlockedSurvivors(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, c.profile.survivor === kind, true);
  if (w.state === 'hidden') return hiddenPage(c, `survivor-${kind}`, 'Collection', 'survivor', w.feat!);
  const st = standing(w, 'Survivor');
  // typed through string: with one row in the table the literal type makes
  // "every other row" `never`, and the roster is exactly what a second row adds
  const others = (SURVIVOR_KINDS as string[]).filter((k) => k !== kind) as SurvivorKind[];
  return itemScreen(c, {
    id: `survivor-${kind}`, back: 'Collection', name: def.name, line: def.line, art: liveHero(c.onHero, kind), hero: 'live', colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      // THE CHARACTER SHEET (2026-09-24): the kit first — it is what the
      // hero above is wearing
      sectionHeader({ title: 'Standing in' }),
      kitStrip(c, here, kind),
      sectionHeader({ title: 'What they bring' }),
      group(
        def.ability
          ? row({ kind: 'plain', title: def.ability.name, subtitle: def.ability.line })
          : row({ kind: 'plain', title: 'Nothing but nerve', subtitle: 'The shield, the ball, and nerve.' }),
        // the dive's one price, in the player's words. How far past the edge
        // it reaches is in arena units, which mean nothing to a player, and
        // the line already says "past the edge"
        def.dive ? row({ kind: 'value', title: 'Down after a save', detail: `${def.dive.down.toFixed(1)} s` }) : null,
      ),
      // THE WATCHES STOOD: which places, in which hours, the Relief may
      // hold — the profile's record of what you have cleared by hand, one
      // row per place with its three bands
      ...(def.relief ? watchesStood(c) : []),
      // THE WARDROBE (2026-09-24): their outfits, once they are yours
      ...(owned ? looksSection(c, here, 'survivor', kind) : []),
      ...nightRecord(c.profile.stats.survivors[kind]),
      ...rowContracts(c, { survivor: kind }, stackOf(here)),
      // THE ROSTER, when there is one: every other survivor, locked rows
      // with the way in, the same list the places keep — it says what there
      // is to reach. With one row it says the roster is coming, and no more
      others.length ? sectionHeader({ title: 'Others' }) : null,
      others.length
        ? group(...others.map((k) => {
          const o = CONFIG.survivors[k];
          const ow = wayIn(o, c.profile, unlockedSurvivors(c.profile).includes(k), c.profile.survivor === k, true);
          return row({
            kind: 'navigation', title: ow.state === 'hidden' ? 'Unknown survivor' : o.name,
            subtitle: ow.state === 'hidden' ? `${ow.feat!.line} to reveal.` : o.hook, detail: ow.note, dim: ow.state === 'locked' || ow.state === 'hidden',
            // the row as itself, the way the horde's roster does it — and
            // nothing for one still HIDDEN, whose whole point is that you
            // have not seen it yet
            icon: ow.state === 'hidden' ? undefined : survivorArt(k),
            onTap: () => openPage(c, here, survivorPage(k)),
          });
        }))
        : null,
      ...wayRows(c, w, 'night'),
    ],
    footLine: wayLine(c, w),
    foot: wayFoot(c, w, def, () => survivorArt(kind),
      () => {
        // a night under way is walked as one survivor: the change is the
        // next night's, and the profile is what carries it there
        // a siege's survivor is the day's kit: the profile's is the next campaign's
        c.onSurvivor(kind, stackOf(here));
      },
      (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── W22 · Drops ───────────────────────────────────────────────────────────

/** the three drops as a reference, each drawn as itself, with how many of
 *  each you have caught — the same silhouettes the street shows and the
 *  find's picker draws (`dropArt`) */
export const dropsPage: Page = (c) => {
  return betweenPage(c, { id: 'drops', title: 'Drops', back: 'Collection', tab: 'collection' },
    group(...DROP_KINDS.map((k) => {
      const def = CONFIG.drops.kinds[k];
      return row({ kind: 'plain', title: def.name, subtitle: def.line, icon: dropArt(k), detail: `${num(c.profile.stats.drops[k])} caught` });
    })),
    // the odds, and what raises them — said as a fraction, because "28 in
    // a hundred" is a tuning number and "one in four" is a fact about play.
    // How a drop shows on the ball and the bearer was a section here, and
    // it was the renderer explaining itself (2026-09-21)
    footnote(`About one kill in ${word(Math.round(1 / CONFIG.drops.chance))} drops one. A Lantern or a perk raises the odds.`),
  );
};
