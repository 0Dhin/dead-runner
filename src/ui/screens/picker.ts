// W4 The picker — one sheet for every choice about what is carried: a
// survivor, a shield, the bag's balls, the ball a night opens with
// (docs/screens/picker.md). The rows as tiles, a title, a count where due,
// and for the bag its slots across the top. Tapping a picture picks it; a
// ball the stash cannot spare is bought by the same tap. Every slot on the
// loadout and a survivor's page opens one of these.

import { BALL_KINDS, CONFIG, type BallKind, type PaddleKind } from '../../config.ts';
import { type KitPatch, type Profile, ballFor, bagOf, freeStock, packKindFor, packSlots, unlockedBalls } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import { ballsIn } from '../../meta/record.ts';
import { num } from '../format.ts';
import { el } from '../el.ts';
import { footnote, priced, sheetBody, slots, tile, type SlotOpts } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { ballArt, packedList, paddleTiles, type PaddleActions, type SurvivorActions } from './loadout.ts';
import { survivorTiles } from './people.ts';

interface PickerOpts {
  id: string;
  title: string;
  /** beside the title: a count (`2 of 6`) */
  count?: string | undefined;
  /** the slots across the top — the pack picker's */
  slots?: HTMLElement | null | undefined;
  tiles: HTMLElement[];
  /** one line under the tiles, only where it changes what the player does next */
  note?: string | undefined;
  /** a pick that does not close the sheet (the pack's) is finished by Done */
  edits?: boolean;
  onClose(): void;
}

/** the sheet every picker is: the tiles two across, nothing a tile does not say */
function pickerSheet(o: PickerOpts): Screen {
  return {
    id: o.id,
    chrome: {
      sheet: { title: o.title, trail: o.count, pinned: o.slots, control: o.edits ? 'done' : 'close', onClose: o.onClose },
      scrim: 0.4,
    },
    body: sheetBody(
      el('div', 'ld-tiles', ...o.tiles),
      o.note ? footnote(o.note) : null,
    ),
  };
}

/** `equipped`: the shield of whoever's strip it was opened from, tonight's
 *  bearer's unless said */
export const choosePaddle = (run: Run, profile: Profile, a: PaddleActions & { onClose(): void }, equipped: PaddleKind = run.paddleKind): Screen =>
  pickerSheet({ id: 'paddle', title: 'Choose a shield', tiles: paddleTiles(profile, equipped, a), onClose: a.onClose });

export const chooseSurvivor = (run: Run, profile: Profile, a: SurvivorActions & { onClose(): void }): Screen =>
  pickerSheet({ id: 'survivor', title: 'Who goes out', tiles: survivorTiles(profile, run.bearer.id, a), note: 'A wound is a life short, and heals a night someone else goes out.', onClose: a.onClose });

/** A ball as a picker's tile: how many the stash can still spare, or what
 *  one costs where it cannot (the tap buys it); `picked` wears the badge. */
function stockTile(profile: Profile, k: BallKind, who: string, picked: boolean, onTap: (() => void) | undefined): HTMLElement {
  const def = CONFIG.balls[k];
  const free = freeStock(profile, k, who);
  const price = CONFIG.stash.price[k];
  const note: string | Node = k === 'standard' ? 'Never runs out'
    : free > 0 ? `${num(free)} to spare`
      : priced('Buy', price).label;
  const can = k === 'standard' || free > 0 || profile.scrap >= price;
  return tile({
    name: def.name, line: def.hook, art: ballArt(k),
    state: picked ? 'equipped' : 'owned', badge: picked ? 'Picked' : undefined,
    note, noteTone: picked ? 'state' : undefined,
    onTap: can && !picked ? onTap : undefined,
  });
}

interface PackPickerActions {
  /** the bag as it should be after a tap: one more of a ball, or one fewer */
  onChange(next: Record<BallKind, number>): void;
  onClose(): void;
}

/** The bag picker: its slots across the top, each tapped out; every ball
 *  that is yours but the Standard below, tapped in while there is room. */
function packPicker(bag: Record<BallKind, number>, profile: Profile, size: number, a: PackPickerActions, who: string): Screen {
  const packed = ballsIn(bag);
  const room = size - packed;
  const mine = unlockedBalls(profile).filter((k) => k !== 'standard');
  const items: SlotOpts[] = packedList(bag).map((k) => ({
    art: ballArt(k), name: CONFIG.balls[k].name, onTap: () => a.onChange({ ...bag, [k]: bag[k] - 1 }),
  }));
  for (let i = items.length; i < size; i++) items.push({ art: null, name: 'Empty', empty: true });
  const tiles = mine.map((k) => stockTile(profile, k, who, false, room > 0 ? () => a.onChange({ ...bag, [k]: bag[k] + 1 }) : undefined));
  return pickerSheet({
    id: 'pack',
    title: CONFIG.stash.packs[packKindFor(profile, who)].name,
    count: `${packed} of ${size}`,
    slots: slots(items),
    tiles,
    note: mine.length
      ? 'Tap a ball to put it in the bag, and one in the bag to take it out. A ball lost past the shield is gone.'
      : 'The Standard never runs out. Other balls are earned, bought or found, and come with a few to start.',
    edits: true,
    onClose: a.onClose,
  });
}

interface BallPickerActions {
  /** the ball the night opens with: bought first where the stash has none */
  onPick(kind: BallKind): void;
  onClose(): void;
}

/** The ball slot's picker: the Standard and every ball that is yours. */
function ballPicker(profile: Profile, a: BallPickerActions, who: string): Screen {
  const now = ballFor(profile, who);
  const tiles = BALL_KINDS.filter((k) => unlockedBalls(profile).includes(k))
    .map((k) => stockTile(profile, k, who, k === now, () => a.onPick(k)));
  return pickerSheet({ id: 'ball', title: 'Open the night with', tiles, onClose: a.onClose });
}

/** The bag's picker for someone's kit, pushed and redrawn in place on every
 *  tap; `done` once it is put away. The Camp's and the loadout's alike. */
export function openBag(shell: Shell, profile: () => Profile, who: string, set: (patch: KitPatch) => void, done: () => void): void {
  const sheet = (): Screen => packPicker(bagOf(profile(), who), profile(), packSlots(profile(), who), {
    onChange(next) { set({ pack: next }); shell.replace(sheet); },
    onClose() { shell.pop(); done(); },
  }, who);
  shell.push(sheet);
}

/** …and the ball slot's, put away by the pick */
export function openBall(shell: Shell, profile: () => Profile, who: string, set: (patch: KitPatch) => void, done: () => void): void {
  shell.push(() => ballPicker(profile(), {
    onPick(kind) { set({ ball: kind }); shell.pop(); done(); },
    onClose() { shell.pop(); done(); },
  }, who));
}
