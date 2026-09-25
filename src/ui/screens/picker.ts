// W4 The picker — one sheet for every choice about what is carried: a
// survivor, a shield, the pack, a board's ball (docs/screens/picker.md). The
// rows as tiles, a title, a count where due, and for the pack its slots
// across the top. Tapping a picture picks it. Every slot on the loadout and a
// survivor's page opens one of these.

import { CONFIG, type BallKind, type SurvivorKind } from '../../config.ts';
import { type Profile, packKindFor, unlockedBalls } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import type { NightNode } from '../../meta/night.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { button, footnote, slots, tile, type SlotOpts } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, packTiles, packedCount, packedList, paddleTiles, survivorTiles, type BallActions, type PaddleActions, type SurvivorActions } from './loadout.ts';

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
  /** a button under it all — Done, where a pick does not close the sheet */
  foot?: Node | null | undefined;
  onClose(): void;
}

/** the sheet every picker is: the tiles two across, nothing a tile does not say */
function pickerSheet(o: PickerOpts): Screen {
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

/** the ball for one board, off what is packed; `node` lets a ball right for it
 *  say so (none on the road's loadout, where the next road is not chosen) */
export const chooseBallFor = (node?: NightNode) => (run: Run, _profile: Profile, a: BallActions & { onClose(): void }): Screen =>
  pickerSheet({ id: 'ball', title: node ? `Ball for the ${CONFIG.night.types[node.type].label}` : 'Ball for the next board', tiles: packTiles(run, a, node), onClose: a.onClose });

export interface PackPickerActions {
  /** the pack as it should be after a tap: one more of a row, or one fewer */
  onChange(next: Record<BallKind, number>): void;
  onClose(): void;
  /** is this ball the right one for the board ahead (`goodOn`) */
  good?: ((kind: BallKind) => boolean) | undefined;
}

/** The pack picker: the slots across the top, each tapped out; every ball row
 *  that is yours below, tapped in while there is room and stock. */
export function packPicker(pack: Record<BallKind, number>, profile: Profile, size: number, a: PackPickerActions, who: SurvivorKind = profile.survivor): Screen {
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
    title: CONFIG.stash.packs[packKindFor(profile, who)].name,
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
