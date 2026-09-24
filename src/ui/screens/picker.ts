// THE PICKER (2026-09-24) — one sheet for every choice the player makes
// about what they carry: a survivor, a shield, the pack, the ball for a
// board. A sheet of the rows as TILES (their portraits, the kit's states,
// the way in written under a locked one), a title, a count where one is
// due, and for the pack the SLOTS across the top so what is packed is seen
// as it is packed. Tapping a picture picks it. It replaced four grammars —
// a row-and-sheet for the survivor and the shield, a stepper list for the
// pack (twice, on the loadout and in the collection), and a tile sheet for
// the board's ball — that chose the same kinds of thing four ways
// (docs/ui.md W4, the user's call: "easier to select the balls to be in our
// backpack and how selecting our items works … in a consistent way").
//
// Every slot on the loadout and on a survivor's page opens one of these;
// the collection's pages keep their one button for the deep path.

import { BALL_KINDS, CONFIG, type BallKind } from '../../config.ts';
import { type Profile, unlockedBalls } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import type { NightNode } from '../../meta/night.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { button, footnote, slots, tile, type SlotOpts } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, packTiles, packedCount, packedList, paddleTiles, survivorTiles, type BallActions, type PaddleActions, type SurvivorActions } from './loadout.ts';

export interface PickerOpts {
  id: string;
  title: string;
  /** beside the title: a count (`2 of 6`) */
  count?: string | undefined;
  /** the slots across the top — the pack picker's */
  slots?: HTMLElement | null | undefined;
  tiles: HTMLElement[];
  /** one line under the tiles, only where it changes what the player does next */
  note?: string | undefined;
  /** a button under it all — Done, where a pick does not close the sheet */
  foot?: Node | null | undefined;
  onClose(): void;
}

/** the sheet every picker is: the tiles two across, and nothing said that
 *  a tile does not already say (2026-09-21) */
export function pickerSheet(o: PickerOpts): Screen {
  return {
    id: o.id,
    chrome: { sheet: true, scrim: 0.4 },
    onGround: o.onClose,
    body: el('div', 'ld-sheet',
      el('div', 'ld-sheet__head',
        el('h2', { class: 't-title-2', text: o.title }),
        o.count ? el('div', { class: 'ld-sheet__count t-subhead', text: o.count }) : null,
      ),
      o.slots ?? null,
      el('div', 'ld-tiles', ...o.tiles),
      o.note ? footnote(o.note) : null,
      o.foot ?? null,
    ),
  };
}

export const choosePaddle = (run: Run, profile: Profile, a: PaddleActions & { onClose(): void }): Screen =>
  pickerSheet({ id: 'paddle', title: 'Choose a shield', tiles: paddleTiles(profile, run.paddleKind, a), onClose: a.onClose });

export const chooseSurvivor = (run: Run, profile: Profile, a: SurvivorActions & { onClose(): void }): Screen =>
  pickerSheet({ id: 'survivor', title: 'Choose a survivor', tiles: survivorTiles(profile, run.survivorKind, a), onClose: a.onClose });

/** the ball for ONE board, off what is packed — `node` the board it is
 *  picked for, so a ball right for it says so; none on the road's loadout,
 *  where the next road is not chosen yet */
export const chooseBallFor = (node?: NightNode) => (run: Run, _profile: Profile, a: BallActions & { onClose(): void }): Screen =>
  pickerSheet({ id: 'ball', title: node ? `Ball for the ${CONFIG.night.types[node.type].label}` : 'Ball for the next board', tiles: packTiles(run, a, node), onClose: a.onClose });

export interface PackPickerActions {
  /** the pack as it should be after a tap: one more of a row, or one fewer */
  onChange(next: Record<BallKind, number>): void;
  onClose(): void;
  /** is this ball the right one for the board ahead (`goodOn`) */
  good?: ((kind: BallKind) => boolean) | undefined;
}

/** THE PACK PICKER: the pack's slots across the top, filled in the table's
 *  order and each tapped OUT; every ball row that is yours as a tile
 *  below, tapped IN while there is room and stock. It replaced a list of
 *  steppers, which counted a thing the player wanted to SEE. `size` is the
 *  pack's slots, `pack` what is in it. */
export function packPicker(pack: Record<BallKind, number>, profile: Profile, size: number, a: PackPickerActions): Screen {
  const packed = packedCount(pack);
  const room = size - packed;
  const mine = unlockedBalls(profile).filter((k) => k !== 'standard');
  const items: SlotOpts[] = packedList(pack).map((k) => ({
    art: ballArt(k), name: CONFIG.balls[k].name, onTap: () => a.onChange({ ...pack, [k]: pack[k] - 1 }),
  }));
  for (let i = items.length; i < size; i++) items.push({ art: null, name: 'Empty', empty: true });
  const tiles = mine.map((k) => {
    const def = CONFIG.balls[k];
    const have = profile.stock[k];
    const inPack = pack[k];
    const can = room > 0 && inPack < have;
    const good = a.good?.(k) ?? false;
    const count = have === 0 ? 'None in the stash' : inPack > 0 ? `${num(inPack)} packed · ${num(have - inPack)} left` : `${num(have)} in the stash`;
    return tile({
      name: def.name, line: def.hook, state: 'owned', art: ballArt(k),
      note: good ? `Good here · ${count}` : count,
      noteTone: good ? 'tint' : undefined,
      onTap: can ? () => a.onChange({ ...pack, [k]: inPack + 1 }) : undefined,
    });
  });
  return pickerSheet({
    id: 'pack',
    title: CONFIG.stash.packs[profile.packKind].name,
    count: `${packed} of ${size}`,
    slots: slots(items),
    tiles,
    note: mine.length
      ? 'Tap a ball to pack it, and a packed one to take it out. More are bought on their pages in the Collection.'
      : 'The Standard never runs out. Other balls are earned, bought or found, and come with a few to start.',
    foot: button({ text: 'Done', style: 'filled', role: 'primary', onTap: a.onClose }),
    onClose: a.onClose,
  });
}

/** every ball row's count, for a page that only looks (the road) */
export const packCounts = (pack: Record<BallKind, number>): BallKind[] => BALL_KINDS.filter((k) => k !== 'standard' && pack[k] > 0);
