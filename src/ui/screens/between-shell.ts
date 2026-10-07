// What every between-night screen is drawn from (`Between`) and the one page
// shape they are cut from (docs/systems/shell-and-kit.md). Its own module, or
// `between.ts` and `camp.ts` import each other in a circle.

import { TIERS, type PaddleKind, type SceneKind, type Tier } from '../../config.ts';
import type { Person } from '../../meta/people.ts';
import { clearedFor, paddleFor, type KitPatch, type Profile } from '../../meta/profile.ts';
import type { Settings } from '../../meta/settings.ts';
import type { Run } from '../../meta/run.ts';
import type { Standings } from '../../app/standings.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import type { Screen, ScreenFactory, Shell } from '../shell.ts';
import { scrap, type TabId } from '../kit/index.ts';
import { tabDots } from './contracts.ts';

export interface Between {
  /** the profile as it stands — read live, like `run` */
  profile: Profile;
  /** the player's switches, and the app applying a new record; from a page
   *  pushed over the tab, the whole stack rebuilt (redrawing the tab would
   *  unwind it) */
  settings: Settings;
  onSettings(next: Settings, stack?: (c: Between) => ScreenFactory[]): void;
  /** under a host (`app/host.ts`): the save is in its cloud and the player is its user */
  hosted: boolean;
  /** …and who the host says that is, with their picture; null without a host */
  host: { name: string; avatar: string | null } | null;
  nowPlaying?: () => string | null;
  /** tonight's run — made but not begun, or the night under way, when a row
   *  equipped is the next board's. Read live (a getter in `main.ts`): Tonight
   *  changes the run without a redraw. */
  run: Run;
  /** a night left for now, as Tonight's card says it; `midBoard` means the
   *  score and lives are the sim's. Null when tonight has not begun. */
  suspended: { midBoard: boolean; score: number; lives: number } | null;
  shell: Shell;
  onTab(id: TabId): void;
  onPlay(): void;
  /** where and how hard, from a page that is not Tonight: remembered, the run
   *  remade, and Tonight drawn afresh with it in the middle */
  onPick(place: SceneKind, tier: Tier): void;
  /** …and from Tonight itself, with nothing redrawn: the board behind the
   *  page is re-dressed and the deck and scroll stay where they were */
  onChoose(place: SceneKind, tier: Tier): void;
  /** the Dread rung asked for, remembered, the night remade quietly */
  onDread(place: SceneKind, n: number): void;
  /** the live hero (`render/hero.ts`): the app draws that person, in their
   *  kit (or `paddle`), into the plate every frame; the board under the page
   *  wears them until the plate goes */
  onHero(plate: HTMLCanvasElement, who: Person, paddle?: PaddleKind): void;
  /** a kit's bag or opening ball from a page's picker (a ball the stash
   *  lacks bought first): remembered, and tonight's while it is not begun;
   *  `who` is a person's id */
  onKitSet(patch: KitPatch, who: string): void;
  /** someone on the roster taken up, by id: the profile's choice, and the
   *  run's with their kit while a night is not begun (`Run.takeKit`) */
  onSurvivor(id: string, stack?: (c: Between) => ScreenFactory[]): void;
  /** a place just opened, to bring into the middle of Tonight's deck once */
  takeReveal(): SceneKind | null;
  /** back into the night under way: the paused board, or the map */
  onContinue(): void;
  /** end the night under way; the app asks first */
  onGiveUp(): void;
  /** the profile changed. The app writes it down and redraws the tab that is
   *  up, or with a stack (`stackOf`) everything under a pushed page. */
  onProfile(next: Profile, stack?: (c: Between) => ScreenFactory[]): void;
  /** start over: the app's to do, not a screen's; the Account page asks first */
  onReset(): void;
  /** the balance the nav bar last showed, so a screen drawn after rolls from it */
  scrapFrom?: number | undefined;
  /** the store as the screens see it: the price (null on the web, which makes
   *  the sheet say the stores are coming), and the two asks */
  store: { price: string | null; onUnlock(): void; onRestore(): void };
  /** the standings; with `on` false every screen leaves them out */
  standings: Standings;
}

/** A screen that knows its trail: a change on top of a stack must redraw
 *  everything under it, so a page is a function of the context and of the
 *  pages from the tab down to itself. `stackOf` turns the trail into factories
 *  for `Shell.rebuild`; `open` pushes a child with its trail. */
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
  /** …and keeps the tab bar live, naming the tab it lives under (visible
   *  chrome is tappable chrome) */
  tab?: TabId;
  /** pinned under the large title (`NavOpts.accessory`) */
  accessory?: Node;
  /** the page's own title, in a picture that heads it in place of the large
   *  one: the bar is inline, and shows its title once this has scrolled
   *  under it */
  hero?: HTMLElement;
}

/** Watch `target` scroll up under the bar, and say whether it has. The
 *  page's own scroller is the root, so its top edge is the bar's foot
 *  whatever the safe area over it. A page is built before it is mounted, so
 *  the watch starts once the target is in its scroller: at the end of the
 *  push, or a frame or two later. */
export function watchPast(target: HTMLElement, onPast: (past: boolean) => void): { disconnect(): void } {
  let io: IntersectionObserver | null = null;
  let frame = 0;
  let tries = 0;
  let gone = false;
  const start = (): void => {
    if (gone) return;
    const root = target.closest('.sh-body');
    if (!root) {
      if (++tries < 30) frame = requestAnimationFrame(start);
      return;
    }
    io = new IntersectionObserver(([e]) => {
      if (e?.rootBounds) onPast(!e.isIntersecting && e.boundingClientRect.bottom <= e.rootBounds.top);
    }, { root });
    io.observe(target);
  };
  queueMicrotask(start);
  return {
    disconnect() {
      gone = true;
      cancelAnimationFrame(frame);
      io?.disconnect();
    },
  };
}

/** The Camp's three parts (docs/screens/camp.md). Which one shows is kept
 *  here, not on the page: a change under a pushed page rebuilds the page
 *  afresh, and it must come back on the part it was left on. */
export type CampPart = 'survivors' | 'gear' | 'shop';
export const campAt: { part: CampPart } = { part: 'survivors' };

/** the Camp, opened on one of its parts: the scrap goes to the Shop */
export function openCamp(c: Between, part: CampPart): void {
  campAt.part = part;
  c.onTab('camp');
}

/** The one page shape: a large title, then the tab bar or a back chevron. The
 *  scrim is stated against the board; `shell.ts` decides otherwise. */
export function betweenPage(c: Between, o: PageOpts, ...body: (Node | null)[]): Screen {
  const hero = o.hero;
  const past = hero ? watchPast(hero, (on) => hero.closest('.sh-panel')?.classList.toggle('is-past', on)) : null;
  return {
    id: o.id,
    ...(past ? { release: () => past.disconnect() } : {}),
    chrome: {
      nav: {
        title: o.title,
        kind: hero ? 'inline' : 'large',
        ...(hero ? { late: true } : {}),
        ...(o.back ? { back: { text: o.back, onTap: () => c.shell.pop() } } : {}),
        // scrap rides the nav bar and goes where scrap is spent — so not on
        // the free side, where it is spent nowhere
        ...(c.profile.full
          ? { action: { text: `${num(c.profile.scrap)} scrap`, label: scrap(c.profile.scrap, { from: c.scrapFrom }), onTap: () => openCamp(c, 'shop') } }
          : {}),
        ...(o.accessory ? { accessory: o.accessory } : {}),
      },
      // the tab bar's dot: a contract done and not yet taken
      ...(o.back
        ? (o.tab ? { tabs: { active: o.tab, onPick: c.onTab, dots: tabDots(c) } } : {})
        : { tabs: { active: o.id as TabId, onPick: c.onTab, dots: tabDots(c) } }),
      scrim: 0.82,
    },
    body: el('div', 'bt', ...body),
  };
}

/** the rows a shelf calls equipped: the run's (a row equipped while a night
 *  waits is the next board's), or on a siege the profile's */
export function equippedRows(c: Between): { paddle: PaddleKind; survivor: string } {
  // never a ball: it is carried in a bag and spent
  return c.run.siege
    ? { paddle: paddleFor(c.profile), survivor: c.profile.survivor }
    : { paddle: c.run.paddleKind, survivor: c.run.bearer.id };
}

/** a header's stat tile: the label above the number, one fact under it (not
 *  the kit's Tile) */
export function statTile(label: string, value: string, sub: string): HTMLElement {
  return el('div', 'bt-stat',
    el('div', { class: 'bt-stat__l t-footnote', text: label }),
    el('div', { class: 'bt-stat__n t-title-1', text: value }),
    el('div', { class: 'bt-stat__s t-caption', text: sub }),
  );
}

/** a place's pips: one per difficulty, lit where beaten */
export function tierPips(p: Profile, place: SceneKind | null): HTMLElement {
  const beat = place ? clearedFor(p, place) : TIERS.map(() => false);
  return el('div', { class: 'bt-cards', 'aria-label': 'difficulties beaten' },
    ...beat.map((on) => el('i', on ? 'on' : '')));
}
