// W3 Loadout — the screen between pressing Play and the first board — and
// W4, the sheet a slot opens to choose from (docs/ui.md, plan §8 P5, P9).
// Three slots as a grouped list with the choice on the right, and the one
// button under them.
//
// THE BALL SLOT AND THE SHIELD SLOT ARE LIVE. Each opens W4's sheet — tiles,
// the states the kit has — and the choice is tonight's and every night's
// after: the run takes it in and the profile remembers it. The ball's sheet
// was the one W4 was drawn for, and it waited on a second ball row to pick
// (2026-09-16: five rows). The perk slot is still shown empty, and
// deliberately: a perk is drafted on the road, and a slot that appears the
// week its first row ships teaches nothing (the same rule the hour bands
// follow — shown and disabled, never hidden).
//
// A ball and a paddle are SIDEGRADES (docs/night.md): every row is a trade,
// and the sheet says what each one costs as plainly as what it gives. A
// HIDDEN row (the Lantern) is the shelf's question mark until its feat is
// done, with the feat and how far along it is written under it.
//
// It is titled LOADOUT and backs to TONIGHT, and it carries nothing Tonight
// already said. It was titled Tonight, repeated the route line and the banked
// list, and ended in the same button — two screens in a row that looked the
// same and asked the same thing, which reads as the app stuttering. The last
// of that repetition went on 2026-09-18: a ROUTE CARD (the places, the board
// count, the fork line) sat under a second "Tonight" header saying what the
// hero card one tap back had just said, and it was 151 px of a screen whose
// own primary would not fit — at 375 × 667 the body ran 78 px over, so
// "Into the night" could only be reached by scrolling. The screen is the
// three slots and the button now, and fits every phone the kit is drawn for.
//
// IT ALSO OPENS ON THE ROAD (2026-09-17), off the map between boards, in the
// `road` mode: it backs to The Night, says Done rather than Into the night,
// and its perk slot names what is held. What is chosen there is the NEXT
// board's — the sim copies a row at a board's opening and
// never reads it again — and only the next board's, so swapping a shield
// mid-night is choosing the skill to be tested against a road, never a
// change of strength (docs/night.md).

import { BALL_KINDS, CONFIG, PADDLE_KINDS, SURVIVOR_KINDS, type BallDef, type BallKind, type DropKind, type Earned, type PackKind, type PaddleKind, type PerkSlot, type SurvivorKind } from '../../config.ts';
import { type Profile, replacePrice, statOf, unlockedBalls, unlockedPaddles, unlockedSurvivors } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import type { NightNode } from '../../meta/night.ts';
import { boardFor, goodOn } from '../../meta/board.ts';
import { portrait, portraitPlate, standColour } from '../art.ts';
import type { Kit } from '../../meta/kit.ts';
import { el, svg } from '../el.ts';
import { cssHex, num } from '../format.ts';
import { button, footnote, group, row, scrap, sectionHeader, slots, tile, type SlotOpts } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import './loadout.css';

/** before the first board (`night`), or between boards off the map (`road`) */
export type LoadoutMode = 'night' | 'road';

export interface LoadoutActions {
  /** the primary: into the night before the first board, or back to the map
   *  between them (Done) */
  onStart(): void;
  onBack(): void;
  /** the scrap in the nav bar goes where scrap is spent */
  onCollection(): void;
  /** the paddle slot: W4's sheet, over this screen — and absent on a
   *  SIEGE (2026-09-22), whose rows are the day's kit and no one's choice */
  onChoosePaddle?: (() => void) | undefined;
  /** …and the ball slot's: which ball the NEXT board is played on — the
   *  Standard, or one from the pack (2026-09-24) */
  onChooseBall?: (() => void) | undefined;
  /** THE PACK (2026-09-24): what the night carries, chosen before it begins
   *  and read-only once it has */
  onPack?: (() => void) | undefined;
  /** …and the survivor's, once the TABLE has more than one row — not once
   *  more than one is EARNED. A sheet showing one row owned and the rest
   *  locked with the way in is how the ball and shield slots already work,
   *  and it is where a player finds out a survivor other than the Sentry
   *  exists. Left out on the road, where a night is walked as one survivor
   *  (`main.ts`); the row then says so rather than going quietly flat. */
  onChooseSurvivor?: (() => void) | undefined;
  /** THE LIVE HERO (2026-09-24, `render/hero.ts`): the app draws the rig
   *  into the plate the loadout hands it, wearing the run's row */
  onHero?: ((plate: HTMLCanvasElement, survivor: SurvivorKind) => void) | undefined;
}

/** What a sheet or a shelf can do with a row of an earned table. A PICKER
 *  (W4's sheets) takes `onPick`/`onBuy`: a tap equips or buys. A BROWSER
 *  (the collection's shelves, 2026-09-17) takes `onOpen`: a tap opens the
 *  row's own page, where equipping and buying live behind its one button
 *  — a shelf you can only look at is what makes a collection feel like one. */
export interface PickActions<K extends string> {
  /** an unlocked row, taken into tonight and remembered */
  onPick?(kind: K): void;
  /** a priced row, bought — never on credit (`spend`) */
  onBuy?(kind: K, cost: number): void;
  /** browse: open the row's page */
  onOpen?(kind: K): void;
}
export type PaddleActions = PickActions<PaddleKind>;
export type BallActions = PickActions<BallKind>;
export type SurvivorActions = PickActions<SurvivorKind>;

/** A SHIELD AS ITSELF: the row PHOTOGRAPHED (2026-09-22), alone and facing
 *  the lens, in the box the whole table shares — so a narrower bar is
 *  narrower in its picture, which is the trade said in pixels. Until then it
 *  was six CSS boxes standing in for a panel and a rim, which was honest
 *  while a shield WAS a panel and a rim; a barrier in hazard stripes, a
 *  guardrail, a net and a car door are objects (`PaddleDef.build`), and CSS
 *  drawing those in perspective is a second renderer in the shell.
 *
 *  THE PLAYER'S WORD IS SHIELD: the code's `paddle` is the sim's box, and
 *  never reaches the screen. */
export const paddleArt = (kind: PaddleKind, big = false): HTMLElement =>
  (kind === 'hands' ? handsArt(big) : portraitPlate(portrait('shields', kind), standColour(kind), big ? 'ld-portrait--big' : ''));

/** BARE HANDS ARE NO OBJECT (2026-09-24): nothing to photograph, so the
 *  shelf draws two open palms on the same plate the shields stand on */
function handsArt(big: boolean): HTMLElement {
  const plate = portraitPlate(null, standColour('hands'), big ? 'ld-portrait--big' : '');
  plate.append(svg(big ? 96 : 40,
    '<path d="M6.2 13.4V7.2a1.1 1.1 0 0 1 2.2 0v4.6M8.4 11.8V5.6a1.1 1.1 0 0 1 2.2 0v6.2M10.6 11.8V6.4a1.1 1.1 0 0 1 2.2 0v5.4M12.8 11.8V7.6a1.1 1.1 0 0 1 2.2 0v6.2c0 3.6-2 6-4.9 6-2.4 0-3.9-1.3-4.6-3.2L4 11.9a1 1 0 0 1 1.8-.9l1 2.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    { class: 'ld-hands', style: `color:${cssHex(standColour('hands'))}` }));
  return plate;
}

/** A DROP AS ITSELF: the row PHOTOGRAPHED, in the frame it shares with the
 *  balls — because the two tables make one claim together (`dropFx.halo` is
 *  authored UNDER the balls': a pickup glows, the ball SHINES) and one box
 *  is what lets two shelves say it. A drop met in play and a drop named on a
 *  screen are the same thing twice.
 *
 *  The CSS it replaced had the SILHOUETTE right, which is the information —
 *  colour alone fails small, fogged and colourblind. What the picture adds
 *  is the finish, which is the ball's own (`energyMaterial`): the gems and
 *  the lance cut so every facet takes its own band, the canister smooth so
 *  its lid reads lit over a shaded tin. What neither can carry is the row's
 *  MOTION signature — the orbit, the stillness, the heartbeat; that lives in
 *  the street. */
export const dropArt = (kind: DropKind, big = false): HTMLElement =>
  portraitPlate(portrait('drops', kind), standColour(kind), big ? 'ld-portrait--big' : '');

/** a perk's FOOTPRINT, drawn: where you will watch it work. Every screen
 *  that names a perk leads with this glyph, so a perk met in a draft is
 *  recognisable on the shelf and in the pause sheet. The colours are
 *  meanings already in force — the shield's teal, the ball's white, the
 *  perk violet for the night's ledger — never new ones. */
export function perkGlyph(slot: PerkSlot, big = false): HTMLElement {
  return el('span', { class: `ld-perk ld-perk--${slot}${big ? ' ld-perk--big' : ''}`, 'aria-hidden': true });
}

/**
 * THE WAY INTO A ROW, in words: what its tile's note says and what its page's
 * one button is for. One function, so a tile and a page can never disagree
 * about whether a row is yours, for sale, on the road, or behind a feat.
 */
export interface WayIn {
  state: 'equipped' | 'owned' | 'locked' | 'hidden' | 'lost';
  /** the tile's bottom line */
  note: string;
  noteTone?: 'state' | 'tint' | undefined;
  /** a priced row the player can afford right now */
  canBuy: boolean;
  /** a feat still to do: the counter's progress toward it */
  feat?: { line: string; at: number; n: number } | undefined;
  /** a priced row's price, for the tile to draw with its glyph — the
   *  `note` keeps the words for the page's eyebrow */
  price?: number | undefined;
}

export function wayIn(def: Earned, profile: Profile, owned: boolean, equipped: boolean, browse: boolean, lost?: { price: number; onFallen: boolean }): WayIn {
  const feat = def.unlock && !owned
    ? { line: def.unlock.line, at: Math.min(def.unlock.n, statOf(profile, def.unlock.stat)), n: def.unlock.n }
    : undefined;
  if (def.hidden && !owned && feat) return { state: 'hidden', note: `${feat.at} of ${feat.n} so far`, canBuy: false, feat };
  // A SHIELD LOST TO THE FALLEN (2026-09-24): yours, and not in hand — on
  // the fallen, to be taken back, or gone with one and bought back
  if (lost) return { state: 'lost', note: lost.onFallen ? 'With your fallen' : 'Lost', noteTone: undefined, canBuy: profile.scrap >= lost.price, price: lost.price };
  const canBuy = !owned && def.cost !== undefined && profile.scrap >= def.cost;
  // ONE WORD PER THING (2026-09-21): a row is Equipped — on the tile, the
  // chip, the page's button and its eyebrow — never "in your loadout",
  // "taken in" or "yours" by turns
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

/**
 * ONE ROW AS A TILE, in the kit's states: equipped, owned (tap to equip), or
 * locked with the way in written under it — the feat, the price, or that it
 * is found on the road; a HIDDEN row still locked is the question mark with
 * the feat and its progress under it, because a locked tile that names what
 * it is has already been revealed. The collection's shelves and the
 * loadout's sheets are these same tiles, so the two can never disagree
 * about a row. `noun` is the player's word for the table: shield, ball.
 *
 * In a BROWSER (`a.onOpen`) every tile opens its page, the hidden one
 * included — the page is where the feat is read in full.
 */
function earnedTile<K extends string>(
  id: K, def: Earned & { name: string; hook: string }, noun: string, profile: Profile, owned: boolean, equipped: boolean,
  art: HTMLElement, a: PickActions<K>, ownNote?: string, lost?: { price: number; onFallen: boolean },
): HTMLElement {
  const browse = !!a.onOpen;
  const w = wayIn(def, profile, owned, equipped, browse, lost);
  // an owned row may say something of its own in place of "Yours": a ball
  // says how many there are (2026-09-24)
  if (ownNote !== undefined && w.state === 'owned') w.note = ownNote;
  if (w.state === 'hidden') {
    return tile({
      name: `Unknown ${noun}`, line: `${w.feat!.line} to reveal.`, state: 'hidden', note: w.note,
      onTap: browse ? () => a.onOpen!(id) : undefined,
    });
  }
  return tile({
    name: def.name,
    // the HOOK, not the line: five words that never truncate on a shelf
    line: def.hook,
    // a lost row is drawn locked, and says why in its note
    state: w.state === 'lost' ? 'locked' : w.state,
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

/** every paddle row as a tile */
export function paddleTiles(profile: Profile, equipped: PaddleKind | null, a: PaddleActions): HTMLElement[] {
  const open = unlockedPaddles(profile);
  // bare hands lead the shelf: the floor every shield is measured from
  const order: PaddleKind[] = ['hands', ...PADDLE_KINDS.filter((k) => k !== 'hands')];
  return order.map((id) => {
    const def = CONFIG.paddles[id];
    const lost = profile.lost.includes(id) ? { price: replacePrice(id), onFallen: profile.fallen?.paddle === id } : undefined;
    return earnedTile(id, def, 'shield', profile, open.includes(id), id === equipped, paddleArt(id), a, undefined, lost);
  });
}

/** A BALL AS ITSELF: the row PHOTOGRAPHED in the studio (`src/studio/`,
 *  `npm run studio`), at rest on its own light, in the frame the balls and
 *  the drops share.
 *
 *  It replaced a radial gradient, which drew the two colours faithfully and
 *  said nothing about the two things the rows actually differ in: the FINISH
 *  (the Frost is `cut`, flat-shaded and faceted where the rest are smooth,
 *  and the seam band about the roll's equator runs 0 to 0.55) and the GLOW
 *  (a halo 2.0 across on a Bowling and 3.4 on a Lantern, which is that row's
 *  whole claim). Four of the five were one orb in different hues. `big` is a
 *  page's hero; the default is a row's icon. */
export const ballArt = (kind: BallKind, big = false): HTMLElement =>
  portraitPlate(portrait('balls', kind), standColour(kind), big ? 'ld-portrait--big' : '');

/** every ball row as a tile — a row that is yours says how many balls of
 *  it the stash holds, since a ball is a thing SPENT now (2026-09-24); the
 *  Standard, which never runs out, says so */
export function ballTiles(profile: Profile, a: BallActions): HTMLElement[] {
  const open = unlockedBalls(profile);
  // never an equipped one: a ball is packed and spent, a board at a time
  return BALL_KINDS.map((id) => {
    const def = CONFIG.balls[id];
    return earnedTile(id, def, 'ball', profile, open.includes(id), false, ballArt(id), a, stashNote(profile, id));
  });
}

/** how many of a ball there are, in the words every surface uses */
export const stashNote = (profile: Profile, id: BallKind): string =>
  (id === 'standard' ? 'Never runs out' : profile.stock[id] > 0 ? `${num(profile.stock[id])} in the stash` : 'None left');

/** what the pack holds, as a line: "Wildfire ×2 · Frost", or nothing */
export function packLine(pack: Record<BallKind, number>): string {
  const parts = BALL_KINDS.filter((k) => k !== 'standard' && pack[k] > 0)
    .map((k) => (pack[k] > 1 ? `${CONFIG.balls[k].name} ×${pack[k]}` : CONFIG.balls[k].name));
  return parts.join(' · ');
}

/** THE NEXT BOARD'S BALL (2026-09-24), a sheet of what can be played: the
 *  Standard, free and never running out, and every ball still in the pack
 *  with how many are left. The one picked is the next board's alone — a
 *  ball from the pack is spent by being played, and the board after goes
 *  back to the Standard until another is picked. */
export function packTiles(run: Run, a: BallActions, node?: NightNode): HTMLElement[] {
  // GOOD HERE (2026-09-24, `BallDef.good`, `goodOn`): what the board ahead
  // IS — a Brutes board, a Nest, a crowd, the dark — against what each ball
  // is the right ball for, measured, never a guess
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

/** how many a pack holds of everything but the Standard */
export const packedCount = (pack: Record<BallKind, number>): number => BALL_KINDS.reduce((n, k) => n + (k === 'standard' ? 0 : pack[k]), 0);

/** the balls a pack holds, one entry each, in the table's order — the
 *  order its slots are drawn in everywhere (2026-09-24) */
export function packedList(pack: Record<BallKind, number>): BallKind[] {
  const out: BallKind[] = [];
  for (const k of BALL_KINDS) for (let i = 0; i < (k === 'standard' ? 0 : pack[k]); i++) out.push(k);
  return out;
}

/** THE PACK AS ITSELF (2026-09-24): the tier photographed in the studio,
 *  alone, on the fallen's colour — the colour the stash is drawn in.
 *  `big` is a page's hero; the default is a row's icon or a slot's */
export const packArt = (kind: PackKind, big = false): HTMLElement =>
  portraitPlate(portrait('packs', kind), CONFIG.render.colors.fallen, big ? 'ld-portrait--big' : '');

/** A SURVIVOR AS THEMSELVES: the row PHOTOGRAPHED in the studio
 *  (`src/studio/`, `npm run studio`), braced and seen FROM BEHIND — which is
 *  the only side of a survivor a player has ever seen, and the side every
 *  row's identity was authored onto: the Keeper's cap worn backward, her
 *  ponytail and her number; the Relief's crest, its rams and its lit visor;
 *  the Sentry's helmet and pack. It stands on its own jacket colour
 *  (`standColour`), the same accent its page is drawn in.
 *
 *  It replaced four boxes of CSS with a variant per row — a fair silhouette
 *  and a poor survivor, and one that had to be taught every new row by hand
 *  in a stylesheet. The shield is NOT in the picture: it is a row of its own
 *  (`CONFIG.paddles`) with art of its own, and the same Cordon three times
 *  would be the one thing these three had in common. `big` is a page's hero;
 *  the default is a row's icon. */
export const survivorArt = (kind: SurvivorKind, big = false): HTMLElement =>
  portraitPlate(portrait('survivors', kind), standColour(kind), big ? 'ld-portrait--big' : '');

/** every survivor row as a tile */
export function survivorTiles(profile: Profile, equipped: SurvivorKind | null, a: SurvivorActions): HTMLElement[] {
  const open = unlockedSurvivors(profile);
  return SURVIVOR_KINDS.map((id) => {
    const def = CONFIG.survivors[id];
    return earnedTile(id, def, 'survivor', profile, open.includes(id), id === equipped, survivorArt(id), a);
  });
}

/** THE DAY'S THREE AS VALUE ROWS (2026-09-22, `meta/kit.ts`): what the
 *  loadout shows on a siege and what Tonight's card shows under it — one
 *  drawing, each dot the row's own colour */
export function kitRows(kit: Kit): HTMLElement[] {
  const who = CONFIG.survivors[kit.survivor];
  const ball = CONFIG.balls[kit.ball];
  const paddle = CONFIG.paddles[kit.paddle];
  return [
    row({ kind: 'value', title: 'Survivor', subtitle: who.hook, detail: who.name, icon: survivorArt(kit.survivor) }),
    row({ kind: 'value', title: 'Ball', subtitle: ball.hook, detail: ball.name, icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(ball.core)}` }) }),
    row({ kind: 'value', title: 'Shield', subtitle: paddle.hook, detail: paddle.name, icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(paddle.body)}` }) }),
  ];
}
/** the one line said under the kit, wherever it is shown */
export const KIT_NOTE = 'The same three for everyone today. A new kit at midnight.';

/** THE LIVE HERO'S PLATE (`render/hero.ts`, 2026-09-24): a canvas the app
 *  draws the rig into every frame, wearing `kind` with what is equipped —
 *  the portrait under it shows until the first frame lands, and whenever
 *  the stage cannot draw. With no hook (a screen with no app behind it,
 *  the kit page) it is the portrait alone. */
export function liveHero(onHero: ((plate: HTMLCanvasElement, survivor: SurvivorKind) => void) | undefined, kind: SurvivorKind): HTMLElement {
  const fallback = survivorArt(kind, true);
  if (!onHero) return el('div', 'k-live', fallback);
  const plate = el('canvas', { class: 'k-live__shot', 'aria-hidden': true });
  onHero(plate, kind);
  return el('div', 'k-live', fallback, plate);
}

/**
 * THE LOADOUT IS THE CHARACTER SHEET (2026-09-24, the user's call). The live
 * hero — the bearer as he will stand on the first board, in his look, the
 * pack on his back, the shield in hand — over a STRIP OF SLOTS: the
 * survivor, the shield (its mark in the corner), the pack and the pack's
 * slots with what is packed. Every slot opens a picker (`picker.ts`), and
 * tapping any pack slot opens the pack's, so packing is tapping. Under it
 * the first board's ball (picked off what is packed) and the perk slot, then
 * the one button. It was four slots as rows with dots for icons, a Pack row
 * with a stepper sheet behind it, and a picture of nothing.
 */
export function loadout(run: Run, a: LoadoutActions, profile: Profile, mode: LoadoutMode = 'night'): Screen {
  const ball: BallDef = CONFIG.balls[run.ballKind];
  const paddle = CONFIG.paddles[run.paddleKind];
  const road = mode === 'road';
  const held = run.perks.map((id) => CONFIG.perks[id].name);
  const who = CONFIG.survivors[run.survivorKind];
  // THE DAILY KIT (2026-09-22, `meta/kit.ts`): a siege hands out its three
  // rows by the day, so the strip is the day's — the same for everyone, new
  // at midnight — with nothing to tap, and no perk slot, a siege drafting
  // nothing
  const kit = run.siege;
  const mark = profile.marks[run.paddleKind] ?? 0;
  const strip: SlotOpts[] = [
    // WHO, first: the survivor is the NIGHT's, so on the road the slot says
    // so where the finger lands rather than going quietly flat
    { art: survivorArt(run.survivorKind), name: who.name, note: !a.onChooseSurvivor && road ? 'For the night' : 'Survivor', onTap: a.onChooseSurvivor },
    {
      art: paddleArt(run.paddleKind), name: paddle.name, note: 'Shield',
      ...(mark > 0 ? { mark: { text: mark === 1 ? 'II' : 'III', tone: 'tint' as const } } : {}),
      onTap: a.onChoosePaddle,
    },
  ];
  if (kit) strip.push({ art: ballArt(run.ballKind), name: ball.name, note: 'Ball' });
  else {
    // THE PACK and its slots: chosen before the night, read on the road
    strip.push({ art: packArt(profile.packKind), name: CONFIG.stash.packs[profile.packKind].name, note: road ? 'What is left' : `${run.slots} balls`, onTap: a.onPack });
    const packed = packedList(run.carried);
    for (let i = 0; i < run.slots; i++) {
      const k = packed[i];
      strip.push(k ? { art: ballArt(k), name: CONFIG.balls[k].name, onTap: a.onPack } : { art: null, name: 'Empty', empty: true, onTap: a.onPack });
    }
  }
  return {
    id: 'loadout',
    chrome: {
      // ON THE ROAD THE SCRAP IS A FACT, NOT A BUTTON (2026-09-21): tapping it
      // before the night went to the collection, which is where scrap is
      // spent — and from the road that meant leaving the night for now and
      // landing on a shelf, off a counter nobody reads as an exit
      nav: {
        title: 'Loadout', kind: 'large', back: { text: road ? 'The Night' : 'Tonight', onTap: a.onBack },
        ...(road ? { detail: scrap(profile.scrap) } : { action: { text: `${num(profile.scrap)} scrap`, label: scrap(profile.scrap), onTap: a.onCollection } }),
      },
      scrim: 0.72,
    },
    body: el('div', 'ld',
      liveHero(a.onHero, run.survivorKind),
      sectionHeader({ title: kit ? 'Today’s kit' : 'Standing in' }),
      slots(strip),
      kit ? footnote(KIT_NOTE) : null,
      // THE FIRST BOARD'S BALL is picked here, since it has no preview to
      // be picked on; every board after is picked on the map's preview,
      // where what walks in is read, so the road's loadout has no ball
      // row at all — two places to pick one was one too many (2026-09-24)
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
        // on the road the slot says what IS held — a perk is drafted, never
        // packed, so it is read here and chosen elsewhere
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
