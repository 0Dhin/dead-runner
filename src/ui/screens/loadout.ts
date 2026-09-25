// W3 Loadout (docs/screens/loadout.md), and the rows' shared art and tiles
// that the pickers and the Camp draw.

import { BALL_KINDS, CONFIG, PADDLE_KINDS, SURVIVOR_KINDS, type BallDef, type BallKind, type DropKind, type Earned, type PackKind, type PaddleKind, type PerkSlot, type SurvivorKind } from '../../config.ts';
import { type Profile, replacePrice, statOf, unlockedBalls, unlockedPacks, unlockedPaddles, unlockedSurvivors, packKindFor, heldBy } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import type { NightNode } from '../../meta/night.ts';
import { boardFor, goodOn } from '../../meta/board.ts';
import { portrait, portraitPlate, standColour } from '../art.ts';
import { el, svg } from '../el.ts';
import { bareName, cssHex, num } from '../format.ts';
import { button, footnote, group, row, scrap, sectionHeader, slots, tile, type SlotOpts } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import './loadout.css';

/** before the first board (`night`), or between boards off the map (`road`) */
export type LoadoutMode = 'night' | 'road';

export interface LoadoutActions {
  /** into the night before the first board, or back to the map (Done) */
  onStart(): void;
  onBack(): void;
  /** the scrap in the nav bar goes where scrap is spent: the Camp's Shop */
  onShop(): void;
  /** the shield slot's picker; absent on a siege, whose rows are the day's kit */
  onChoosePaddle?: (() => void) | undefined;
  /** …the next board's ball: the Standard, or one from the pack */
  onChooseBall?: (() => void) | undefined;
  /** the pack: chosen before the night begins, read-only after */
  onPack?: (() => void) | undefined;
  /** …and the survivor's, whenever the table has more than one row; absent on
   *  the road, where a night is walked as one survivor */
  onChooseSurvivor?: (() => void) | undefined;
  /** the live hero (`render/hero.ts`): the app draws the rig into this plate */
  onHero?: ((plate: HTMLCanvasElement, survivor: SurvivorKind) => void) | undefined;
}

/** What a sheet or a shelf can do with a row: a picker picks or buys, a
 *  browser (the shelves) opens the row's page. */
export interface PickActions<K extends string> {
  /** an unlocked row, taken into tonight and remembered */
  onPick?(kind: K): void;
  /** a priced row, bought — never on credit (`spend`) */
  onBuy?(kind: K, cost: number): void;
  onOpen?(kind: K): void;
}
export type PaddleActions = PickActions<PaddleKind>;
export type BallActions = PickActions<BallKind>;
export type SurvivorActions = PickActions<SurvivorKind>;

/** A shield as itself: photographed, in the box the whole table shares, so a
 *  narrower bar is narrower in its picture. The player's word is shield. */
export const paddleArt = (kind: PaddleKind, big = false): HTMLElement =>
  (kind === 'hands' ? handsArt(big) : portraitPlate(portrait('shields', kind), standColour(kind), big ? 'ld-portrait--big' : ''));

/** bare hands are no object: two open palms on the shields' plate */
function handsArt(big: boolean): HTMLElement {
  const plate = portraitPlate(null, standColour('hands'), big ? 'ld-portrait--big' : '');
  plate.append(svg(big ? 96 : 40,
    '<path d="M6.2 13.4V7.2a1.1 1.1 0 0 1 2.2 0v4.6M8.4 11.8V5.6a1.1 1.1 0 0 1 2.2 0v6.2M10.6 11.8V6.4a1.1 1.1 0 0 1 2.2 0v5.4M12.8 11.8V7.6a1.1 1.1 0 0 1 2.2 0v6.2c0 3.6-2 6-4.9 6-2.4 0-3.9-1.3-4.6-3.2L4 11.9a1 1 0 0 1 1.8-.9l1 2.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    { class: 'ld-hands', style: `color:${cssHex(standColour('hands'))}` }));
  return plate;
}

/** A drop as itself: photographed, in the frame it shares with the balls.
 *  The motion signature lives in the street. */
export const dropArt = (kind: DropKind, big = false): HTMLElement =>
  portraitPlate(portrait('drops', kind), standColour(kind), big ? 'ld-portrait--big' : '');

/** a perk's footprint glyph, which every screen naming a perk leads with */
export function perkGlyph(slot: PerkSlot, big = false): HTMLElement {
  return el('span', { class: `ld-perk ld-perk--${slot}${big ? ' ld-perk--big' : ''}`, 'aria-hidden': true });
}

/** the way into a row in words, for a tile's note and its page's button alike,
 *  so the two never disagree */
export interface WayIn {
  state: 'equipped' | 'owned' | 'locked' | 'hidden' | 'lost';
  /** the tile's bottom line */
  note: string;
  noteTone?: 'state' | 'tint' | undefined;
  /** a priced row the player can afford right now */
  canBuy: boolean;
  /** a feat still to do: the counter's progress toward it */
  feat?: { line: string; at: number; n: number } | undefined;
  /** a priced row's price, for the tile to draw with its glyph */
  price?: number | undefined;
}

export function wayIn(def: Earned, profile: Profile, owned: boolean, equipped: boolean, browse: boolean, lost?: { price: number; onFallen: boolean }): WayIn {
  const feat = def.unlock && !owned
    ? { line: def.unlock.line, at: Math.min(def.unlock.n, statOf(profile, def.unlock.stat)), n: def.unlock.n }
    : undefined;
  if (def.hidden && !owned && feat) return { state: 'hidden', note: `${feat.at} of ${feat.n} so far`, canBuy: false, feat };
  // a shield lost to the fallen: on them, or gone with one and bought back
  if (lost) return { state: 'lost', note: lost.onFallen ? 'With your fallen' : 'Lost', noteTone: undefined, canBuy: profile.scrap >= lost.price, price: lost.price };
  const canBuy = !owned && def.cost !== undefined && profile.scrap >= def.cost;
  // one word: Equipped
  if (equipped) return { state: 'equipped', note: 'Equipped', noteTone: 'state', canBuy: false };
  if (owned) return { state: 'owned', note: browse ? 'Yours' : 'Tap to equip', canBuy: false };
  return {
    state: 'locked',
    note: def.cost !== undefined ? `${num(def.cost)} scrap` : def.find ? 'Found on the road' : feat?.line ?? 'Locked',
    noteTone: canBuy ? 'tint' : undefined,
    canBuy,
    feat,
    price: def.cost,
  };
}

/** One row as a tile in the kit's states; a hidden row still locked is the
 *  question mark with its feat. `noun` is the player's word for the table;
 *  `worn` the word for an equipped one where Equipped is wrong (a pack). */
function earnedTile<K extends string>(
  id: K, def: Earned & { name: string; hook: string }, noun: string, profile: Profile, owned: boolean, equipped: boolean,
  art: HTMLElement, a: PickActions<K>, ownNote?: string, lost?: { price: number; onFallen: boolean }, worn?: string,
): HTMLElement {
  const browse = !!a.onOpen;
  const w = wayIn(def, profile, owned, equipped, browse, lost);
  // an owned row may say something of its own (a ball, how many there are)
  if (ownNote !== undefined && w.state === 'owned') w.note = ownNote;
  if (worn !== undefined && w.state === 'equipped') w.note = worn;
  if (w.state === 'hidden') {
    return tile({
      name: `Unknown ${noun}`, line: `${w.feat!.line} to reveal.`, state: 'hidden', note: w.note,
      onTap: browse ? () => a.onOpen!(id) : undefined,
    });
  }
  return tile({
    name: def.name,
    // the hook, not the line: it never truncates on a shelf
    line: def.hook,
    // a lost row is drawn locked, and says why in its note
    state: w.state === 'lost' ? 'locked' : w.state,
    badge: w.state === 'equipped' ? worn : undefined,
    note: w.state !== 'lost' && w.price !== undefined ? scrap(w.price) : w.note,
    noteTone: w.noteTone,
    art,
    onTap: browse ? () => a.onOpen!(id)
      : w.state === 'lost' ? undefined
        : owned && !equipped ? () => a.onPick?.(id)
          : w.canBuy ? () => a.onBuy?.(id, def.cost!)
            : undefined,
  });
}

/** "On the Keeper": which other survivor of yours holds a row, on a browsing
 *  tile — never one not yet yours, whose kit is only the one they start with */
function onOthers(profile: Profile, holders: SurvivorKind[]): string | undefined {
  const others = holders.filter((w) => w !== profile.survivor && unlockedSurvivors(profile).includes(w));
  return others.length ? `On the ${others.map((w) => bareName(CONFIG.survivors[w].name)).join(', the ')}` : undefined;
}

export function paddleTile(profile: Profile, id: PaddleKind, equipped: PaddleKind | null, a: PaddleActions): HTMLElement {
  const def = CONFIG.paddles[id];
  const lost = profile.lost.includes(id) ? { price: replacePrice(id), onFallen: profile.fallen?.paddle === id } : undefined;
  // browsing, a shield another survivor holds says so
  const note = a.onOpen ? onOthers(profile, heldBy(profile, id)) : undefined;
  return earnedTile(id, def, 'shield', profile, unlockedPaddles(profile).includes(id), id === equipped, paddleArt(id), a, note, lost);
}

/** bare hands lead the table */
export const PADDLE_ORDER: PaddleKind[] = ['hands', ...PADDLE_KINDS.filter((k) => k !== 'hands')];

/** every shield as a tile, or those `only` keeps */
export function paddleTiles(profile: Profile, equipped: PaddleKind | null, a: PaddleActions, only?: (kind: PaddleKind) => boolean): HTMLElement[] {
  return PADDLE_ORDER.filter((k) => !only || only(k)).map((id) => paddleTile(profile, id, equipped, a));
}

/** A ball as itself: photographed in the studio, in the frame the balls and
 *  the drops share. `big` is a page's hero; the default is a row's icon. */
export const ballArt = (kind: BallKind, big = false): HTMLElement =>
  portraitPlate(portrait('balls', kind), standColour(kind), big ? 'ld-portrait--big' : '');

/** a ball row as a tile; one that is yours says how many the stash holds
 *  (the Standard never runs out), and never equipped: a ball is packed and spent */
export const ballTile = (profile: Profile, id: BallKind, a: BallActions): HTMLElement =>
  earnedTile(id, CONFIG.balls[id], 'ball', profile, unlockedBalls(profile).includes(id), false, ballArt(id), a, stashNote(profile, id));

/** every ball row as a tile, or those `only` keeps */
export function ballTiles(profile: Profile, a: BallActions, only?: (kind: BallKind) => boolean): HTMLElement[] {
  return BALL_KINDS.filter((k) => !only || only(k)).map((id) => ballTile(profile, id, a));
}

export const stashNote = (profile: Profile, id: BallKind): string =>
  (id === 'standard' ? 'Never runs out' : profile.stock[id] > 0 ? `${num(profile.stock[id])} in the stash` : 'None left');

/** what the pack holds, as a line: "Wildfire ×2 · Frost", or nothing */
export function packLine(pack: Record<BallKind, number>): string {
  const parts = BALL_KINDS.filter((k) => k !== 'standard' && pack[k] > 0)
    .map((k) => (pack[k] > 1 ? `${CONFIG.balls[k].name} ×${pack[k]}` : CONFIG.balls[k].name));
  return parts.join(' · ');
}

/** The next board's ball: the Standard and every ball still in the pack. The
 *  pick is that board's alone; the board after goes back to the Standard. */
export function packTiles(run: Run, a: BallActions, node?: NightNode): HTMLElement[] {
  // good here (`BallDef.good`, `goodOn`): what the board ahead is, against
  // what each ball is measured to be right for
  const board = node ? boardFor(run.seed, node) : null;
  return BALL_KINDS.filter((id) => run.canPlay(id)).map((id) => {
    const def = CONFIG.balls[id];
    const picked = id === run.ballKind;
    const n = run.carried[id];
    const good = node && board ? goodOn(id, node, board) : false;
    const count = id === 'standard' ? 'Never runs out' : `${n} in the pack`;
    return tile({
      name: def.name,
      line: def.hook,
      state: picked ? 'equipped' : 'owned',
      badge: picked ? 'Picked' : undefined,
      note: good ? `Good here · ${count}` : count,
      noteTone: good ? 'tint' : picked ? 'state' : undefined,
      art: ballArt(id),
      onTap: picked ? undefined : () => a.onPick?.(id),
    });
  });
}

export const packedCount = (pack: Record<BallKind, number>): number => BALL_KINDS.reduce((n, k) => n + (k === 'standard' ? 0 : pack[k]), 0);

/** the balls a pack holds, one entry each, in the order slots are drawn */
export function packedList(pack: Record<BallKind, number>): BallKind[] {
  const out: BallKind[] = [];
  for (const k of BALL_KINDS) for (let i = 0; i < (k === 'standard' ? 0 : pack[k]); i++) out.push(k);
  return out;
}

/** a pack tier photographed, on the fallen's colour (the stash's) */
export const packArt = (kind: PackKind, big = false): HTMLElement =>
  portraitPlate(portrait('packs', kind), CONFIG.render.colors.fallen, big ? 'ld-portrait--big' : '');

/** a pack tier as a tile: the survivor's own says Worn, another's names them */
export function packTile(profile: Profile, id: PackKind, a: PickActions<PackKind>): HTMLElement {
  const holders = SURVIVOR_KINDS.filter((w) => packKindFor(profile, w) === id);
  return earnedTile(id, CONFIG.stash.packs[id], 'pack', profile, unlockedPacks(profile).includes(id), packKindFor(profile, profile.survivor) === id,
    packArt(id), a, a.onOpen ? onOthers(profile, holders) : undefined, undefined, 'Worn');
}

/** a survivor photographed in the display pose, facing the lens as the Camp's
 *  live hero does, on their jacket colour, with no shield */
export const survivorArt = (kind: SurvivorKind, big = false): HTMLElement =>
  portraitPlate(portrait('survivors', kind), standColour(kind), big ? 'ld-portrait--big' : '');

export const survivorTile = (profile: Profile, id: SurvivorKind, equipped: SurvivorKind | null, a: SurvivorActions): HTMLElement =>
  earnedTile(id, CONFIG.survivors[id], 'survivor', profile, unlockedSurvivors(profile).includes(id), id === equipped, survivorArt(id), a);

export function survivorTiles(profile: Profile, equipped: SurvivorKind | null, a: SurvivorActions): HTMLElement[] {
  return SURVIVOR_KINDS.map((id) => survivorTile(profile, id, equipped, a));
}

/** the one line said under the kit, wherever it is shown */
export const KIT_NOTE = 'The same three for everyone today. A new kit at midnight.';

/** The live hero's plate (`render/hero.ts`), over the portrait that shows
 *  until the first frame lands, or alone with no hook (the kit page). */
export function liveHero(onHero: ((plate: HTMLCanvasElement, survivor: SurvivorKind) => void) | undefined, kind: SurvivorKind): HTMLElement {
  if (!onHero) return el('div', 'k-live', survivorArt(kind, true));
  const { node, plate } = liveCard(kind);
  onHero(plate, kind);
  return node;
}

/** …in two parts, for a screen that hands the plate over itself (the roster) */
export function liveCard(kind: SurvivorKind): { node: HTMLElement; plate: HTMLCanvasElement } {
  const plate = el('canvas', { class: 'k-live__shot', 'aria-hidden': true });
  return { node: el('div', 'k-live', survivorArt(kind, true), plate), plate };
}

/** the live hero over a strip of slots, each opening a picker; then the first
 *  board's ball, the perk slot and the one button */
export function loadout(run: Run, a: LoadoutActions, profile: Profile, mode: LoadoutMode = 'night'): Screen {
  const ball: BallDef = CONFIG.balls[run.ballKind];
  const paddle = CONFIG.paddles[run.paddleKind];
  const road = mode === 'road';
  const held = run.perks.map((id) => CONFIG.perks[id].name);
  const who = CONFIG.survivors[run.survivorKind];
  // a siege's strip is the day's kit (`meta/kit.ts`), nothing to tap, no perk
  const kit = run.siege;
  const mark = profile.marks[run.paddleKind] ?? 0;
  const strip: SlotOpts[] = [
    // the survivor is the night's: on the road the slot says so
    { art: survivorArt(run.survivorKind), name: who.name, note: !a.onChooseSurvivor && road ? 'For the night' : 'Survivor', onTap: a.onChooseSurvivor },
    {
      art: paddleArt(run.paddleKind), name: paddle.name, note: 'Shield',
      ...(mark > 0 ? { mark: { text: mark === 1 ? 'II' : 'III', tone: 'tint' as const } } : {}),
      onTap: a.onChoosePaddle,
    },
  ];
  if (kit) strip.push({ art: ballArt(run.ballKind), name: ball.name, note: 'Ball' });
  else {
    const worn = packKindFor(profile, run.survivorKind);
    strip.push({ art: packArt(worn), name: CONFIG.stash.packs[worn].name, note: road ? 'What is left' : `${run.slots} balls`, onTap: a.onPack });
    const packed = packedList(run.carried);
    for (let i = 0; i < run.slots; i++) {
      const k = packed[i];
      strip.push(k ? { art: ballArt(k), name: CONFIG.balls[k].name, onTap: a.onPack } : { art: null, name: 'Empty', empty: true, onTap: a.onPack });
    }
  }
  return {
    id: 'loadout',
    chrome: {
      // on the road the scrap is a fact, not a button: tapping it would leave
      // the night
      nav: {
        title: 'Loadout', kind: 'large', back: { text: road ? 'The Night' : 'Tonight', onTap: a.onBack },
        ...(road ? { detail: scrap(profile.scrap) } : { action: { text: `${num(profile.scrap)} scrap`, label: scrap(profile.scrap), onTap: a.onShop } }),
      },
      scrim: 0.72,
    },
    body: el('div', 'ld',
      liveHero(a.onHero, run.survivorKind),
      sectionHeader({ title: kit ? 'Today’s kit' : 'Standing in' }),
      slots(strip),
      kit ? footnote(KIT_NOTE) : null,
      // the first board's ball is picked here; every later board's on the
      // map's preview, so the road's loadout has no ball row
      kit ? null : sectionHeader({ title: road ? 'The road' : 'The first board' }),
      kit ? null : group(
        road ? null : row({
          kind: a.onChooseBall ? 'navigation' : 'value',
          title: 'Ball',
          subtitle: run.ballKind === 'standard' ? ball.hook : `${ball.hook} · ${run.carried[run.ballKind]} in the pack`,
          detail: ball.name,
          icon: ballArt(run.ballKind),
          onTap: a.onChooseBall,
        }),
        // on the road the slot says what is held: a perk is drafted, never packed
        row({
          kind: 'value',
          title: 'Perk',
          subtitle: road ? (held.length ? 'Held until dawn' : 'Nothing drafted yet') : 'Drafted on the road',
          detail: held.length ? held.join(', ') : 'None',
          detailTone: held.length ? 'perk' : undefined,
          icon: el('span', 'ld-dot ld-dot--perk'),
          dim: held.length === 0,
        }),
      ),
      road ? footnote('A shield swapped here is the next board’s. A ball is picked on the road ahead.') : null,
      button({ text: road ? 'Done' : 'Into the night', style: 'filled', role: 'primary', onTap: a.onStart }),
    ),
  };
}
