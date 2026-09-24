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

import { TIERS, type BallKind, type PaddleKind, type SceneKind, type SurvivorKind, type Tier } from '../../config.ts';
import { clearedFor, paddleFor, type Profile } from '../../meta/profile.ts';
import type { Settings } from '../../meta/settings.ts';
import type { Run } from '../../meta/run.ts';
import type { Standings } from '../../app/standings.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import type { Screen, ScreenFactory, Shell } from '../shell.ts';
import { scrap, type TabId } from '../kit/index.ts';
import { tabDots } from './contracts.ts';

export interface Between {
  /** the profile as it stands — READ LIVE, like `run` below */
  profile: Profile;
  /** the player's switches (`meta/settings.ts`), and the app applying a
   *  new record: saved, applied live, the tab redrawn — or, from a page
   *  PUSHED over the tab (the Game page), the whole stack rebuilt, the way
   *  `onProfile` does it. Without that a toggle threw the player back to
   *  the hub, because redrawing the tab unwinds the stack over it. */
  settings: Settings;
  onSettings(next: Settings, stack?: (c: Between) => ScreenFactory[]): void;
  /** the track playing now, by name — the Sound page says so */
  nowPlaying?: () => string | null;
  /** tonight's run: made but not begun, so the route the Tonight card reads
   *  — or the night UNDER WAY, when `suspended` says there is one, in which
   *  case a row equipped on a shelf is the next board's. READ LIVE (a getter
   *  in `main.ts`), like `profile`: Tonight changes the run without being
   *  redrawn (`onChoose`), so a page it pushes afterwards has to see the run
   *  as it is and not as it was when the tab was drawn. */
  run: Run;
  /** A NIGHT LEFT FOR NOW, waiting to be continued — where it stands, as
   *  Tonight's one card says it. `midBoard` is a board open under the screens (the
   *  score and lives are the sim's, since it owns them until the board
   *  ends); otherwise the run is on the map. Null when tonight has not begun. */
  suspended: { midBoard: boolean; score: number; lives: number } | null;
  shell: Shell;
  onTab(id: TabId): void;
  /** into tonight: the loadout, and then the first board */
  onPlay(): void;
  /** WHERE, AND HOW HARD, from a page that is not Tonight — the place's own
   *  page, the collection. The choice is remembered on the profile, the run
   *  is remade at once, and Tonight is drawn afresh with it in the middle. */
  onPick(place: SceneKind, tier: Tier): void;
  /** …and FROM TONIGHT ITSELF (2026-09-23): the same choice with nothing
   *  redrawn. A card coming to rest on the deck, or a difficulty picked
   *  under it, re-dresses the board behind the page and remembers the
   *  choice — and the deck, the page's scroll and the thumb stay exactly
   *  where they were, which a redraw cannot promise. */
  onChoose(place: SceneKind, tier: Tier): void;
  /** DREAD, stepped on Tonight's dock (2026-09-24): the rung Hard is asked
   *  for, remembered, and the night re-made quietly */
  onDread(place: SceneKind, n: number): void;
  /** THE LIVE HERO (2026-09-24, `render/hero.ts`): a survivor's page hands
   *  the app the canvas its plate is, and the app draws THAT row — in the
   *  look it wears, with the pack and the shield equipped — into it every
   *  frame for as long as the plate is on the page; the board under the
   *  page wears the row too, and goes back to the run's when the page goes */
  onHero(plate: HTMLCanvasElement, survivor: SurvivorKind): void;
  /** THE PACK, packed from a page's picker (2026-09-24): the pack as it
   *  should be now, remembered on the profile and reserved for tonight's
   *  night while it is not yet begun — the loadout's rule, from the
   *  collection. The page rebuilds itself when the picker closes. */
  onPackSet(pack: Record<BallKind, number>, who: SurvivorKind): void;
  /** A SURVIVOR TAKEN UP (2026-09-24, the roster): the profile's, and the
   *  run's with their kit while a night is not yet begun (`Run.takeKit`);
   *  with a stack, the screens are rebuilt to show it */
  onSurvivor(kind: SurvivorKind, stack?: (c: Between) => ScreenFactory[]): void;
  /** A PLACE JUST OPENED, to bring into the middle of Tonight's deck once —
   *  the one a night opened (`recordNight`'s `opened`), handed over the
   *  first time Tonight is drawn after it and never again */
  takeReveal(): SceneKind | null;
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
  /** START OVER (2026-09-21): every key of progress cleared, a fresh
   *  profile, a fresh night, and Tonight as a new player meets it. The app's
   *  to do, not a screen's — it is the run, the sim and the disk as well as
   *  the profile. The Account page asks first. */
  onReset(): void;
  /** THE BALANCE THE NAV BAR LAST SHOWED (2026-09-21), so a screen drawn
   *  after a claim, a buy or a night rolls its number from there to now —
   *  the app keeps it, since a screen has no memory */
  scrapFrom?: number | undefined;
  /** THE STORE, as the screens see it (2026-09-22, `app/store.ts`): the
   *  price of the full game where there is one to buy — `null` on the web,
   *  which is what makes the sheet say the stores are coming — and the two
   *  things a player can ask of it. The app answers both by writing
   *  `Profile.full` down and redrawing. */
  store: { price: string | null; onUnlock(): void; onRestore(): void };
  /** THE STANDINGS (2026-09-23, `app/standings.ts`): the Lodge's day, the
   *  player's name on it, and the sheets that change it. `on` false — no
   *  server — and every screen leaves them out */
  standings: Standings;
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
        // Tapping it goes where scrap is spent — so on the free side, where
        // scrap is spent nowhere, it is not on the bar at all (2026-09-22);
        // the locked collection says what has been banked toward it.
        ...(c.profile.full
          ? { action: { text: `${num(c.profile.scrap)} scrap`, label: scrap(c.profile.scrap, { from: c.scrapFrom }), onTap: () => c.onTab('collection') } }
          : {}),
      },
      // the tab bar's DOT (2026-09-21): a contract done and not yet taken
      // marks the Contracts tab from every page that carries the bar
      ...(o.back
        ? (o.tab ? { tabs: { active: o.tab, onPick: c.onTab, dots: tabDots(c) } } : {})
        : { tabs: { active: o.id as TabId, onPick: c.onTab, dots: tabDots(c) } }),
      scrim: 0.82,
    },
    body: el('div', 'bt', ...body),
  };
}

/** THE ROWS A SHELF CALLS EQUIPPED (2026-09-22): the run's, since a row
 *  equipped while a night waits is the next board's — unless the run is a
 *  SIEGE, whose rows are the day's kit and nobody's choice; then the
 *  profile's remembered rows, which are what the next campaign opens with */
export function equippedRows(c: Between): { paddle: PaddleKind; survivor: SurvivorKind } {
  // a ball is never among them (2026-09-24): it is packed and spent, a
  // board at a time
  return c.run.siege
    ? { paddle: paddleFor(c.profile), survivor: c.profile.survivor }
    : { paddle: c.run.paddleKind, survivor: c.run.survivorKind };
}

/** one of a header's tiles — Stats', Account's, a place's record, your place
 *  on the standings: the label ABOVE the number, as Health draws its tiles,
 *  and one secondary fact under it. Named for what it is, so it does not read
 *  as the kit's Tile component, which is a different thing */
export function statTile(label: string, value: string, sub: string): HTMLElement {
  return el('div', 'bt-stat',
    el('div', { class: 'bt-stat__l t-footnote', text: label }),
    el('div', { class: 'bt-stat__n t-title-1', text: value }),
    el('div', { class: 'bt-stat__s t-caption', text: sub }),
  );
}

/** the row of pips a place wears: one per difficulty, lit where beaten.
 *  What the hour cards used to be, counting the thing that now repeats. */
export function tierPips(p: Profile, place: SceneKind | null): HTMLElement {
  const beat = place ? clearedFor(p, place) : TIERS.map(() => false);
  return el('div', { class: 'bt-cards', 'aria-label': 'difficulties beaten' },
    ...beat.map((on) => el('i', on ? 'on' : '')));
}
