// W3 Loadout — the screen between pressing Play and the first board — and
// W4, the sheet a slot opens to choose from (docs/ui.md, plan §8 P5, P9).
// Three slots as a grouped list with the choice on the right, and the route
// above them.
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
// same and asked the same thing, which reads as the app stuttering.
//
// IT ALSO OPENS ON THE ROAD (2026-09-17), off the map between boards, in the
// `road` mode: it backs to The Night, drops the route card (the map behind
// it IS the route), and its perk slot names what is held. What is chosen
// there is the NEXT board's — the sim copies a row at a board's opening and
// never reads it again — and only the next board's, so swapping a shield
// mid-night is choosing the skill to be tested against a road, never a
// change of strength (docs/night.md).

import { CONFIG, type BallDef, type BallKind, type DropKind, type Earned, type PaddleDef, type PaddleKind, type PerkSlot, type SurvivorDef, type SurvivorKind } from '../../config.ts';
import { type Profile, statOf, unlockedBalls, unlockedPaddles, unlockedSurvivors } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { cssHex, num, routeLine } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, tile } from '../kit/index.ts';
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
  /** the paddle slot: W4's sheet, over this screen */
  onChoosePaddle(): void;
  /** …and the ball slot's */
  onChooseBall(): void;
  /** …and the survivor's, once there is more than one to choose from. A
   *  picker with one thing in it is a screen that lies, so with one row the
   *  slot is a Value row and this is left out. */
  onChooseSurvivor?(): void;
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

/** a shield drawn as itself: the row's panel colour with its lit rim along
 *  the top, dark frames at the ends and a grip rib across the back — the
 *  same colours its row and the rig use, read from them rather than copied
 *  into a stylesheet. THE PLAYER'S WORD IS SHIELD: the code's `paddle` is
 *  the sim's box, and never reaches the screen. */
export function paddleArt(def: PaddleDef): HTMLElement {
  return el('span', {
    class: 'ld-shield',
    style: `--body:${cssHex(def.body)};--edge:${cssHex(def.edge)};--frame:${cssHex(CONFIG.render.paddle.shield.frame)}`,
    'aria-hidden': true,
  });
}

/** a drop drawn as itself: the same silhouette it cuts in the street
 *  (`CONFIG.drops.kinds`, `render/view.ts`) in the same token colour the
 *  diorama paints it — a cluster of three, a lance, a canister. A drop met
 *  in play and a drop named on a screen are the same thing twice. */
export function dropArt(kind: DropKind): HTMLElement {
  return el('span', {
    class: `ld-drop ld-drop--${CONFIG.drops.kinds[kind].form}`,
    style: `--drop: var(--drop-${kind})`,
    'aria-hidden': true,
  });
}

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
  state: 'equipped' | 'owned' | 'locked' | 'hidden';
  /** the tile's bottom line */
  note: string;
  noteTone?: 'state' | 'tint';
  /** a priced row the player can afford right now */
  canBuy: boolean;
  /** a feat still to do: the counter's progress toward it */
  feat?: { line: string; at: number; n: number };
}

export function wayIn(def: Earned, profile: Profile, owned: boolean, equipped: boolean, browse: boolean): WayIn {
  const feat = def.unlock && !owned
    ? { line: def.unlock.line, at: Math.min(def.unlock.n, statOf(profile, def.unlock.stat)), n: def.unlock.n }
    : undefined;
  if (def.hidden && !owned && feat) return { state: 'hidden', note: `${feat.at} of ${feat.n} so far`, canBuy: false, feat };
  const canBuy = !owned && def.cost !== undefined && profile.scrap >= def.cost;
  if (equipped) return { state: 'equipped', note: 'In your loadout', noteTone: 'state', canBuy: false };
  if (owned) return { state: 'owned', note: browse ? 'Yours' : 'Tap to equip', canBuy: false };
  return {
    state: 'locked',
    note: def.cost !== undefined ? `${num(def.cost)} scrap` : def.find ? 'Found on the road' : feat?.line ?? 'Locked',
    noteTone: canBuy ? 'tint' : undefined,
    canBuy,
    feat,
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
  id: K, def: Earned & { name: string; line: string }, noun: string, profile: Profile, owned: boolean, equipped: boolean,
  art: HTMLElement, a: PickActions<K>,
): HTMLElement {
  const browse = !!a.onOpen;
  const w = wayIn(def, profile, owned, equipped, browse);
  if (w.state === 'hidden') {
    return tile({
      name: `Unknown ${noun}`, line: `${w.feat!.line}.`, state: 'hidden', note: w.note,
      onTap: browse ? () => a.onOpen!(id) : undefined,
    });
  }
  return tile({
    name: def.name,
    line: def.line,
    state: w.state,
    note: w.note,
    noteTone: w.noteTone,
    art,
    onTap: browse ? () => a.onOpen!(id)
      : owned && !equipped ? () => a.onPick?.(id)
        : w.canBuy ? () => a.onBuy?.(id, def.cost!)
          : undefined,
  });
}

/** every paddle row as a tile */
export function paddleTiles(profile: Profile, equipped: PaddleKind, a: PaddleActions): HTMLElement[] {
  const open = unlockedPaddles(profile);
  return (Object.keys(CONFIG.paddles) as PaddleKind[]).map((id) => {
    const def = CONFIG.paddles[id];
    return earnedTile(id, def, 'shield', profile, open.includes(id), id === equipped, paddleArt(def), a);
  });
}

/** a ball drawn as itself: the row's core lit from above and falling to
 *  its glow's hue, the glow around it — the two colours the rig draws it
 *  from (`render/ball.ts`), read off the row rather than copied */
export function ballArt(def: BallDef): HTMLElement {
  return el('span', {
    class: 'ld-ball',
    style: `--core:${cssHex(def.core)};--glow:${cssHex(def.glow)}`,
    'aria-hidden': true,
  });
}

/** every ball row as a tile */
export function ballTiles(profile: Profile, equipped: BallKind, a: BallActions): HTMLElement[] {
  const open = unlockedBalls(profile);
  return (Object.keys(CONFIG.balls) as BallKind[]).map((id) => {
    const def = CONFIG.balls[id];
    return earnedTile(id, def, 'ball', profile, open.includes(id), id === equipped, ballArt(def), a);
  });
}

/** THE SURVIVOR DRAWN AS THEMSELVES: the rig's silhouette from this
 *  camera — behind and above — in a few boxes of CSS, a variant per row
 *  (`.ld-survivor--<kind>`, `loadout.css`). The Sentry's helmet takes the
 *  shield's colour, as the rig's does, over a dark visor, over shoulders
 *  in the row's jacket; the Keeper is a backward cap in the same colour, a
 *  face, a ponytail, gloves either side and her number; the Relief a boxy
 *  head with its lit bar and crest over pauldrons and piston legs. Every colour is the row's
 *  own, read off it, never a stylesheet's. `--helmet` is the equipped
 *  shield's `body`. */
export function survivorArt(def: SurvivorDef, helmet: number, big = false): HTMLElement {
  const kind = (Object.keys(CONFIG.survivors) as SurvivorKind[]).find((k) => CONFIG.survivors[k] === def) ?? 'sentry';
  const face = def.morph?.head?.color ?? def.palette[0];
  const visor = def.visor ? def.visor.lit : def.eyes;
  // hair, when the row has any: the first box hung on the head that is
  // neither the shield's colour nor the kit's dark
  const hair = def.gear.find((g) => g.bone === 'head' && typeof g.color === 'number' && g.color !== 0x1f2329 && g.color !== 0x23272e)?.color;
  return el('span', {
    class: `ld-survivor ld-survivor--${kind}${big ? ' ld-survivor--big' : ''}`,
    style: `--jacket:${cssHex(def.palette[0])};--legs:${cssHex(def.palette[1])};--hands:${cssHex(def.palette[2])};--face:${cssHex(face)};--helmet:${cssHex(helmet)};--visor:${cssHex(visor)};--hair:${cssHex(typeof hair === 'number' ? hair : def.palette[0])}`,
    'aria-hidden': true,
  }, el('i', 'ld-survivor__a'), el('i', 'ld-survivor__b'), el('i', 'ld-survivor__c'), el('i', 'ld-survivor__d'));
}

/** every survivor row as a tile */
export function survivorTiles(profile: Profile, equipped: SurvivorKind, helmet: number, a: SurvivorActions): HTMLElement[] {
  const open = unlockedSurvivors(profile);
  return (Object.keys(CONFIG.survivors) as SurvivorKind[]).map((id) => {
    const def = CONFIG.survivors[id];
    return earnedTile(id, def, 'survivor', profile, open.includes(id), id === equipped, survivorArt(def, helmet), a);
  });
}

/** W4: a sheet over the loadout, the tiles two across, for either live slot */
function chooseSheet(id: string, title: string, tiles: HTMLElement[], onClose: () => void): Screen {
  return {
    id,
    chrome: { sheet: true, scrim: 0.4 },
    onGround: onClose,
    body: el('div', 'ld-sheet',
      el('div', 'ld-sheet__head',
        el('h2', { class: 't-title-2', text: title }),
        el('p', { class: 'ld-sheet__line t-footnote', text: 'Each one tests a different skill. None is stronger.' }),
      ),
      el('div', 'ld-tiles', ...tiles),
      footnote('Earned by what you have done, found on the road, or bought. Scrap never buys power.'),
    ),
  };
}

export const choosePaddle = (run: Run, profile: Profile, a: PaddleActions & { onClose(): void }): Screen =>
  chooseSheet('paddle', 'Choose a shield', paddleTiles(profile, run.paddleKind, a), a.onClose);
export const chooseBall = (run: Run, profile: Profile, a: BallActions & { onClose(): void }): Screen =>
  chooseSheet('ball', 'Choose a ball', ballTiles(profile, run.ballKind, a), a.onClose);
export const chooseSurvivor = (run: Run, profile: Profile, a: SurvivorActions & { onClose(): void }): Screen =>
  chooseSheet('survivor', 'Choose a survivor', survivorTiles(profile, run.survivorKind, CONFIG.paddles[run.paddleKind].body, a), a.onClose);

/** The route as a card: where tonight goes, how many forks are in it, and
 *  what it ends at. Not a capture — the map is two taps away and a picture of
 *  it would be a worse map. */
function routeCard(run: Run): HTMLElement {
  const forks = run.night.layers.filter((l) => l.length > 1).length;
  const places = [...new Set(run.night.nodes.map((n) => CONFIG.scenes[n.scene].name))];
  return el('div', 'ld-route',
    el('div', 'ld-route__head',
      el('div', { class: 'ld-route__where t-headline', text: places.join(' · ') }),
      chip(`${run.length} boards`, 'tint'),
    ),
    // one wording of one fact, shared with Tonight's hero card
    el('p', { class: 'ld-route__line t-subhead', text: `${routeLine(run.length, forks)} Everyone plays the same night.` }),
  );
}

export function loadout(run: Run, a: LoadoutActions, profile: Profile, mode: LoadoutMode = 'night'): Screen {
  const ball: BallDef = CONFIG.balls[run.ballKind];
  const paddle = CONFIG.paddles[run.paddleKind];
  const road = mode === 'road';
  const held = run.perks.map((id) => CONFIG.perks[id].name);
  const who = CONFIG.survivors[run.survivorKind];
  return {
    id: 'loadout',
    chrome: {
      nav: { title: 'Loadout', kind: 'large', back: { text: road ? 'The Night' : 'Tonight', onTap: a.onBack }, action: { text: `${num(profile.scrap)} scrap`, onTap: a.onCollection } },
      scrim: 0.72,
    },
    body: el('div', 'ld',
      sectionHeader({ title: 'What you take in' }),
      group(
        // WHO, first (2026-09-17): the survivor is a row like the rest
        // (`CONFIG.survivors`), and the slot is a Navigation row the day
        // there is a second to choose; until then a Value row that names
        // the one there is — shown, never hidden, like the perk slot
        row({
          kind: a.onChooseSurvivor ? 'navigation' : 'value',
          title: 'Survivor',
          subtitle: who.ability ? who.ability.line : 'No trick and no edge. The shield, the ball, and nerve.',
          detail: who.name,
          icon: survivorArt(who, paddle.body),
          onTap: a.onChooseSurvivor,
        }),
        // the two slots with a choice behind them: Navigation rows, because
        // the chevron is what "this opens something" means (docs/ui.md).
        // Each dot is the row's own colour, read from it, never a stylesheet's
        row({
          kind: 'navigation',
          title: 'Ball',
          subtitle: ball.line,
          detail: ball.name,
          icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(ball.core)}` }),
          onTap: a.onChooseBall,
        }),
        row({
          kind: 'navigation',
          title: 'Shield',
          subtitle: paddle.line,
          detail: paddle.name,
          icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(paddle.body)}` }),
          onTap: a.onChoosePaddle,
        }),
        // on the road the slot says what IS held — a perk is drafted, never
        // packed, so it is read here and chosen elsewhere
        row({
          kind: 'value',
          title: 'Perk',
          subtitle: road ? (held.length ? 'Held until dawn' : 'Nothing drafted yet') : 'Drafted on the road, not packed before it',
          detail: held.length ? held.join(', ') : 'None',
          detailTone: held.length ? 'perk' : undefined,
          icon: el('span', 'ld-dot ld-dot--perk'),
          dim: held.length === 0,
        }),
      ),
      footnote(road ? 'What you pick here is carried into the next board. Perks vanish at dawn. Scrap does not.' : 'Perks vanish at dawn. Scrap does not.'),
      road ? null : sectionHeader({ title: 'Tonight' }),
      road ? null : routeCard(run),
      button({ text: road ? 'Done' : 'Into the night', style: 'filled', role: 'primary', onTap: a.onStart }),
    ),
  };
}
