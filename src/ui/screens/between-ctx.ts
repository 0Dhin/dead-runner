// What every between-night screen is drawn from, in one place so the four
// tabs and the screens off them cannot drift apart (plan §8 P7).
//
// It is a context rather than a pile of arguments because these screens are a
// STACK: the collection presents Places, Places presents a place, and each of
// them needs the same profile and the same way back. A screen that had to be
// handed six things would end up with five of them optional.

import type { Profile } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import type { SceneKind } from '../../config.ts';
import type { Shell } from '../shell.ts';
import type { TabId } from '../kit/index.ts';

export interface Between {
  profile: Profile;
  /** tonight's run, made but not begun — the route the Tonight card reads */
  run: Run;
  /** today, as YYYYMMDD, for the daily's one scored attempt */
  day: number;
  shell: Shell;
  onTab(id: TabId): void;
  /** into tonight: the loadout, and then the first board */
  onPlay(): void;
  /** a practice board: a place, and which hour band to open it at. Pays zero */
  onPractice(scene: SceneKind, band: number): void;
  /** the profile changed — claiming a contract, buying a row. The app writes
   *  it down and redraws whichever tab is up. */
  onProfile(next: Profile): void;
}
