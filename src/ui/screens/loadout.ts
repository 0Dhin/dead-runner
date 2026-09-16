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

import { CONFIG, type BallDef, type BallKind, type PaddleDef, type PaddleKind } from '../../config.ts';
import { type Profile, statOf, unlockedBalls, unlockedPaddles } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { num, routeLine } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, tile } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import './loadout.css';

export interface LoadoutActions {
  /** into the night: the first board opens */
  onStart(): void;
  onBack(): void;
  /** the scrap in the nav bar goes where scrap is spent */
  onCollection(): void;
  /** the paddle slot: W4's sheet, over this screen */
  onChoosePaddle(): void;
  /** …and the ball slot's */
  onChooseBall(): void;
}

export interface PaddleActions {
  /** an unlocked row, taken into tonight and remembered */
  onPick(kind: PaddleKind): void;
  /** a priced row, bought — never on credit (`spend`) */
  onBuy(kind: PaddleKind, cost: number): void;
}

export interface BallActions {
  onPick(kind: BallKind): void;
  onBuy(kind: BallKind, cost: number): void;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** a shield drawn as itself: the row's panel colour with its lit rim along
 *  the top, dark frames at the ends and a grip rib across the back — the
 *  same colours its row and the rig use, read from them rather than copied
 *  into a stylesheet. THE PLAYER'S WORD IS SHIELD: the code's `paddle` is
 *  the sim's box, and never reaches the screen. */
export function paddleArt(def: PaddleDef): HTMLElement {
  return el('span', {
    class: 'ld-shield',
    style: `--body:${hex(def.body)};--edge:${hex(def.edge)};--frame:${hex(CONFIG.render.paddle.shield.frame)}`,
    'aria-hidden': true,
  });
}

/**
 * Every paddle row as a tile, in the kit's states: equipped, owned (tap to
 * equip), or locked with the way in written under it — the feat, the price,
 * or that it is found on the road. The collection's shelf and the loadout's
 * sheet are the same tiles, so the two can never disagree about a shield.
 */
export function paddleTiles(profile: Profile, equipped: PaddleKind, a: PaddleActions): HTMLElement[] {
  const open = unlockedPaddles(profile);
  return (Object.keys(CONFIG.paddles) as PaddleKind[]).map((id) => {
    const def = CONFIG.paddles[id];
    const owned = open.includes(id);
    const isEquipped = id === equipped;
    const canBuy = !owned && def.cost !== undefined && profile.scrap >= def.cost;
    const note = isEquipped ? 'In your loadout'
      : owned ? 'Tap to equip'
        : def.cost !== undefined ? `${num(def.cost)} scrap`
          : def.find ? 'Found on the road'
            : def.unlock?.line ?? 'Locked';
    return tile({
      name: def.name,
      line: def.line,
      state: isEquipped ? 'equipped' : owned ? 'owned' : 'locked',
      note,
      noteTone: isEquipped ? 'state' : canBuy ? 'tint' : undefined,
      art: paddleArt(def),
      onTap: owned && !isEquipped ? () => a.onPick(id)
        : canBuy ? () => a.onBuy(id, def.cost!)
          : undefined,
    });
  });
}

/** a ball drawn as itself: the row's core lit from above and falling to
 *  its glow's hue, the glow around it — the two colours the rig draws it
 *  from (`render/ball.ts`), read off the row rather than copied */
export function ballArt(def: BallDef): HTMLElement {
  return el('span', {
    class: 'ld-ball',
    style: `--core:${hex(def.core)};--glow:${hex(def.glow)}`,
    'aria-hidden': true,
  });
}

/** Every ball row as a tile, on the paddles' terms — and a HIDDEN row as the
 *  kit's question mark until its feat is done, the feat and its progress
 *  written under it, because a locked tile that names what it is has
 *  already been revealed. */
export function ballTiles(profile: Profile, equipped: BallKind, a: BallActions): HTMLElement[] {
  const open = unlockedBalls(profile);
  return (Object.keys(CONFIG.balls) as BallKind[]).map((id) => {
    const def = CONFIG.balls[id];
    const owned = open.includes(id);
    if (def.hidden && !owned && def.unlock) {
      const at = Math.min(def.unlock.n, statOf(profile, def.unlock.stat));
      return tile({ name: 'Unknown ball', line: `${def.unlock.line}.`, state: 'hidden', note: `${at} of ${def.unlock.n} so far` });
    }
    const isEquipped = id === equipped;
    const canBuy = !owned && def.cost !== undefined && profile.scrap >= def.cost;
    const note = isEquipped ? 'In your loadout'
      : owned ? 'Tap to equip'
        : def.cost !== undefined ? `${num(def.cost)} scrap`
          : def.find ? 'Found on the road'
            : def.unlock?.line ?? 'Locked';
    return tile({
      name: def.name,
      line: def.line,
      state: isEquipped ? 'equipped' : owned ? 'owned' : 'locked',
      note,
      noteTone: isEquipped ? 'state' : canBuy ? 'tint' : undefined,
      art: ballArt(def),
      onTap: owned && !isEquipped ? () => a.onPick(id)
        : canBuy ? () => a.onBuy(id, def.cost!)
          : undefined,
    });
  });
}

/** W4, for the ball: the sheet it was drawn for */
export function chooseBall(run: Run, profile: Profile, a: BallActions & { onClose(): void }): Screen {
  return {
    id: 'ball',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: a.onClose,
    body: el('div', 'ld-sheet',
      el('div', 'ld-sheet__head',
        el('h2', { class: 't-title-2', text: 'Choose a ball' }),
        el('p', { class: 'ld-sheet__line t-footnote', text: 'Each one tests a different skill. None is stronger.' }),
      ),
      el('div', 'ld-tiles', ...ballTiles(profile, run.ballKind, a)),
      footnote('A ball is earned by what you have done, found on the road, or bought. Scrap never buys power.'),
    ),
  };
}

/** W4's shape, for the shield: a sheet over the loadout, the tiles two across */
export function choosePaddle(run: Run, profile: Profile, a: PaddleActions & { onClose(): void }): Screen {
  return {
    id: 'paddle',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: a.onClose,
    body: el('div', 'ld-sheet',
      el('div', 'ld-sheet__head',
        el('h2', { class: 't-title-2', text: 'Choose a shield' }),
        el('p', { class: 'ld-sheet__line t-footnote', text: 'Each one tests a different skill. None is stronger.' }),
      ),
      el('div', 'ld-tiles', ...paddleTiles(profile, run.paddleKind, a)),
      footnote('A shield is earned by what you have done, or found on the road. Scrap never buys power.'),
    ),
  };
}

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

export function loadout(run: Run, a: LoadoutActions, profile: Profile): Screen {
  const ball: BallDef = CONFIG.balls[run.ballKind];
  const paddle = CONFIG.paddles[run.paddleKind];
  return {
    id: 'loadout',
    chrome: {
      nav: { title: 'Loadout', kind: 'large', back: { text: 'Tonight', onTap: a.onBack }, action: { text: `${num(profile.scrap)} scrap`, onTap: a.onCollection } },
      scrim: 0.72,
    },
    body: el('div', 'ld',
      sectionHeader({ title: 'What you take in' }),
      group(
        // the two slots with a choice behind them: Navigation rows, because
        // the chevron is what "this opens something" means (docs/ui.md).
        // Each dot is the row's own colour, read from it, never a stylesheet's
        row({
          kind: 'navigation',
          title: 'Ball',
          subtitle: ball.line,
          detail: ball.name,
          icon: el('span', { class: 'ld-dot', style: `--tone: ${hex(ball.core)}` }),
          onTap: a.onChooseBall,
        }),
        row({
          kind: 'navigation',
          title: 'Shield',
          subtitle: paddle.line,
          detail: paddle.name,
          icon: el('span', { class: 'ld-dot', style: `--tone: ${hex(paddle.body)}` }),
          onTap: a.onChoosePaddle,
        }),
        row({
          kind: 'value',
          title: 'Perk',
          subtitle: 'Drafted on the road, not packed before it',
          detail: 'None',
          icon: el('span', 'ld-dot ld-dot--perk'),
          dim: true,
        }),
      ),
      footnote('Perks vanish at dawn. Scrap does not.'),
      sectionHeader({ title: 'Tonight' }),
      routeCard(run),
      button({ text: 'Into the night', style: 'filled', role: 'primary', onTap: a.onStart }),
    ),
  };
}
