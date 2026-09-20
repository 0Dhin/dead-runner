// What every between-night screen is drawn from, and the one page shape they
// are all cut from (plan §8 P7).
//
// It is a context rather than a pile of arguments because these screens are a
// STACK: the collection presents Places, Places presents a place, and each of
// them needs the same profile and the same way back. A screen that had to be
// handed six things would end up with five of them optional.
//
// The page builder lives here rather than in either screen file for a plainer
// reason: `between.ts` and `collection.ts` both need it, and when one of them
// owned it the two imported each other in a circle.

import { CONFIG, TIERS, type SceneKind, type Tier } from '../../config.ts';
import { bestOf, clearedFor, tierOpen, tierWayIn, type Profile } from '../../meta/profile.ts';
import type { Settings } from '../../meta/settings.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { group, row } from '../kit/index.ts';
import type { Screen, ScreenFactory, Shell } from '../shell.ts';
import type { TabId } from '../kit/index.ts';

export interface Between {
  profile: Profile;
  /** the player's switches (`meta/settings.ts`), and the app applying a
   *  new record: saved, applied live, the tab redrawn */
  settings: Settings;
  onSettings(next: Settings): void;
  /** tonight's run: made but not begun, so the route the Tonight card reads
   *  — or the night UNDER WAY, when `suspended` says there is one, in which
   *  case a row equipped on a shelf is the next board's */
  run: Run;
  /** A NIGHT LEFT FOR NOW, waiting to be continued — where it stands, as the
   *  hero card says it. `midBoard` is a board open under the screens (the
   *  score and lives are the sim's, since it owns them until the board
   *  ends); otherwise the run is on the map. Null when tonight has not begun. */
  suspended: { midBoard: boolean; score: number; lives: number } | null;
  shell: Shell;
  onTab(id: TabId): void;
  /** into tonight: the loadout, and then the first board */
  onPlay(): void;
  /** WHERE, AND HOW HARD — Tonight's picker. The choice is remembered on the
   *  profile and the run is remade at once, because the hero card is a window
   *  onto the live board and has to be showing the place it names. */
  onPick(place: SceneKind, tier: Tier): void;
  /** back into the night under way: the paused board, or the map */
  onContinue(): void;
  /** end the night under way — the app asks first, then banks what was kept */
  onGiveUp(): void;
  /** the profile changed — claiming a contract, buying a row, equipping
   *  one. The app writes it down and redraws whichever tab is up; a page
   *  PUSHED over a tab names the whole stack to redraw instead (`Page`,
   *  `stackOf`), so the shelf and the hub beneath it are current when the
   *  player backs out. */
  onProfile(next: Profile, stack?: (c: Between) => ScreenFactory[]): void;
}

/**
 * A SCREEN THAT KNOWS ITS TRAIL. The collection is a stack — hub, shelf,
 * item — and a change made on the top of it has to redraw everything under
 * it. So a collection page is a function of the context AND of the pages
 * from the tab down to itself, and `stackOf` turns that trail into the
 * factories `Shell.rebuild` wants. `open` pushes a child with its trail.
 */
export type Page = (c: Between, here: Page[]) => Screen;

export function stackOf(here: Page[]): (c: Between) => ScreenFactory[] {
  return (c) => here.map((page, i) => () => page(c, here.slice(0, i + 1)));
}

export function openPage(c: Between, here: Page[], child: Page): void {
  c.shell.push(() => child(c, [...here, child]));
}

export interface PageOpts {
  id: string;
  title: string;
  /** a page pushed OVER a tab names where it came from */
  back?: string;
  /** …and KEEPS the tab bar, naming the tab it lives under — the bar
   *  beneath showed through the scrim as dead buttons otherwise
   *  (2026-09-17): visible chrome is tappable chrome. Tapping a tab
   *  unwinds the stack (`showTab`). */
  tab?: TabId;
}

/**
 * The one page shape all of these are cut from: a large title, and then either
 * the tab bar (a tab) or a back chevron naming where you came from (a page
 * pushed over one). The shell draws both — a screen only declares which.
 *
 * The scrim is stated against the BOARD; `shell.ts` is what decides it is
 * being stated against another screen instead.
 */
export function betweenPage(c: Between, o: PageOpts, ...body: (Node | null)[]): Screen {
  return {
    id: o.id,
    chrome: {
      nav: {
        title: o.title,
        kind: 'large',
        ...(o.back ? { back: { text: o.back, onTap: () => c.shell.pop() } } : {}),
        // SCRAP RIDES THE NAV BAR on every tab, in the bar above the large
        // title that would otherwise be empty. It is the one number a player
        // carries between screens, and it was a row on one of the four.
        // Tapping it goes where scrap is spent.
        action: { text: `${num(c.profile.scrap)} scrap`, onTap: () => c.onTab('collection') },
      },
      ...(o.back
        ? (o.tab ? { tabs: { active: o.tab, onPick: c.onTab } } : {})
        : { tabs: { active: o.id as TabId, onPick: c.onTab } }),
      scrim: 0.82,
    },
    body: el('div', 'bt', ...body),
  };
}

/**
 * THE THREE DIFFICULTIES AS A LIST, for one place: what each asks, the best
 * you have on it, and a mark against the ones you have beaten. A tier you
 * have not opened yet says what opens it rather than going quietly grey —
 * the rule the hour bands used to follow, applied to what replaced them: a
 * locked thing shown is a thing to reach for, a locked thing hidden is
 * nothing at all.
 *
 * It lives here rather than in either screen because the place's page and
 * Tonight's picker both draw it, and a list written twice is two screens
 * that will disagree about what Hard is called.
 */
export function tierList(p: Profile, place: SceneKind, onPick?: (tier: Tier) => void): HTMLElement {
  const beat = clearedFor(p, place);
  return group(...TIERS.map((tier, i) => {
    const open = tierOpen(p, place, tier);
    const best = bestOf(p, place, tier);
    return row({
      kind: open && onPick ? 'navigation' : 'value',
      title: CONFIG.difficulty[tier].name,
      subtitle: open ? CONFIG.difficulty[tier].line : `${tierWayIn(tier)}.`,
      detail: beat[i] ? `Best ${num(best)}` : open ? 'Not yet beaten' : 'Locked',
      detailTone: beat[i] ? 'gold' : undefined,
      dim: !open,
      onTap: open && onPick ? () => onPick(tier) : undefined,
    });
  }));
}

/** the row of pips a place wears: one per difficulty, lit where beaten.
 *  What the hour cards used to be, counting the thing that now repeats. */
export function tierPips(p: Profile, place: SceneKind | null): HTMLElement {
  const beat = place ? clearedFor(p, place) : TIERS.map(() => false);
  return el('div', { class: 'bt-cards', 'aria-label': 'difficulties beaten' },
    ...beat.map((on) => el('i', on ? 'on' : '')));
}
