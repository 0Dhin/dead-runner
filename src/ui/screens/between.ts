// THE BETWEEN-NIGHT SCREENS — W2 Tonight, W15 Contracts, W21 Settings and
// W17 Stats (a page off Settings since 2026-09-17), and the tab bar the four
// tabs hang off (docs/ui.md, plan §8 P7).
//
// These are the only screens in the game that carry a tab bar. There is none
// inside a run: nothing may compete with the ball. Each is a PAGE with a
// large title and a back chevron's worth of hierarchy above it, which is the
// Apple habit v3 leans on hardest — type carries it, and nothing here is
// outlined.
//
// The four tabs are one screen each and they all read the same context, so
// the router at the bottom is the only thing that knows there are four.

import { BALL_KINDS, CONFIG, CONTRACT_IDS, DROP_KINDS, LEVELS, PADDLE_KINDS, PLACES, SURVIVOR_KINDS, TIERS, ZOMBIE_TYPES, type Earned, type SceneKind, type Tier } from '../../config.ts';
import { beaten, bestOf, chosenTier, contractDone, contractShown, contractsReady, entitled, placeOpen, placeOrder, statOf, tierOpen, tierWayIn, unlockedBalls, unlockedPaddles, unlockedSurvivors } from '../../meta/profile.ts';
import { clockOf, isSiege, lengthOf } from '../../meta/night.ts';
import { dayIndex } from '../../meta/daily.ts';
import { dailyKit } from '../../meta/kit.ts';
import { dropArt, survivorArt } from './loadout.ts';
import { DRAG_FEELS, FRAME_RATES, QUALITIES, type Settings } from '../../meta/settings.ts';
import { el, svg } from '../el.ts';
import { cssHex, hhmm, num } from '../format.ts';
import { button, footnote, group, row, sectionHeader, segmented, shelf, type TabId } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { collection } from './collection.ts';
import { GROUP_ORDER, contractRow, featRow, groupOf, todaySection } from './contracts.ts';
import { lockedCollection, lockedContracts, unlockSheet } from './fullgame.ts';
import { ballPage, paddlePage, survivorPage } from './item.ts';
import { placeMark, placePage, type PlacePageOpts } from './place.ts';
import { briefingSheet } from './start.ts';
import { betweenPage, openPage, stackOf, tierPips, type Between, type Page } from './between-shell.ts';
import './between.css';

// ── W2 · Tonight — THE LEVEL SELECT ───────────────────────────────────────
//
// This screen changed job on 2026-09-18. It used to present the one night the
// DATE had made, and its whole middle was the daily: one scored attempt, spent
// or open, and a footnote explaining which. A route drawn from the calendar
// cannot also be a set of levels you can set out to beat (docs/levels.md), so
// the daily went and the picker took its place: WHERE, and HOW HARD.
//
// The hero stays what it was — a window the shell cuts out of the page, with
// the live board showing through, dressed for the first level of whatever is
// chosen. Choosing re-dresses it (`onPick` remakes the run), so the card is
// always the street it names rather than a picture of one.

/**
 * The hero card, App Store Today style, and the one WINDOW in the app: the
 * shell cuts its rectangle out of the page and the live board shows through
 * (`Screen.window` in shell.ts), dressed for the first level of whatever is
 * chosen. Choosing re-dresses it (`onPick` remakes the run), so the card is
 * always the street it names rather than a picture of one.
 *
 * IT IS MOST OF THE SCREEN NOW (2026-09-20) — around 70 % of the scroller —
 * and THE DIFFICULTY PICKER RIDES IT, at the top on its own material: a
 * control and the thing it changes have to be on screen together, and the
 * Segmented used to sit two section headers below the card it re-made. The
 * street is the picture; the menu dolly (`render.camera.menu`) is what puts
 * something in the window, and growing the card did NOT move it — a bigger
 * hole wants no more slide, because the slide pulls the eye back over the
 * near end and the set stops just past the checkpoint (measured there). The
 * route was drawn on the card for an afternoon and taken off again the same
 * day: the map is the map's, and the card is the place.
 *
 * WHEN A NIGHT IS WAITING the card is that night: the street in the window
 * is the board left paused, the eyebrow says *Unfinished*, the line says
 * where it stands, the fact is the score and lives in hand, and the one
 * action is Continue. The picker goes disabled with the reason under it,
 * because one run at a time.
 *
 * BESIDE THE ACTION, *ABOUT THIS PLACE* (2026-09-20): the place's own page
 * (`place.ts`) pushed over this tab — its levels drawn, at each difficulty,
 * and what you have done on them. Gray, on the same material the picker
 * sits on, so it reads over a lamp; Play stays the card's one Filled button.
 */
function tonightCard(c: Between, place: SceneKind, tier: Tier): HTMLElement {
  const s = c.suspended;
  const { from, span } = clockOf(place);
  const hours = `${hhmm(from)} to ${hhmm((from + span) % 24)}`;
  const won = beaten(c.profile, place, tier);
  const best = bestOf(c.profile, place, tier);
  const node = c.run.node;
  const where = `${CONFIG.night.types[node.type].label} · ${hhmm(node.hour)}`;
  // A SIEGE'S CARD (2026-09-22): no hours and no ladder — the eyebrow says
  // Endless, there is no picker to ride the card, and the fact is the DAY's
  // best over the all-time one, because a siege is a daily contest
  const siege = isSiege(place);
  const today = c.profile.siege.day === dayIndex() ? c.profile.siege : null;
  const siegeFact = today && today.best > 0
    ? `Best today ${num(today.best)} · wave ${today.wave + 1}${best > today.best ? ` · Best ever ${num(best)}` : ''}`
    : best > 0 ? `Best ever ${num(best)} · Not yet played today` : 'Not yet played';
  return el('div', 'bt-hero',
    el('div', 'bt-hero__scrim'),
    el('div', 'bt-hero__top', siege ? null : tierPicker(c, place, tier)),
    el('div', 'bt-hero__text',
      // the hours the place keeps, and whether this campaign has already been
      // beaten — the one fact about it the picker cannot show
      el('div', {
        class: `bt-hero__eyebrow t-section${won && !s ? ' is-beaten' : ''}`,
        text: s ? 'Unfinished' : siege ? 'Endless' : won ? `${hours} · Beaten` : hours,
      }),
      el('h2', { class: 'bt-hero__name t-title-1', text: CONFIG.scenes[place].name }),
      // the place's ONE RULE, at the width it was written for. It was two
      // clamped lines on a 232 px shelf card, cut mid-word on the one card a
      // player is being asked to choose from.
      el('p', {
        class: 'bt-hero__line t-subhead',
        text: s
          ? s.midBoard
            ? `Paused on board ${c.run.depth + 1} of ${c.run.length} · ${where}`
            : `Board ${c.run.depth + 1} of ${c.run.length} cleared · ${where}`
          : CONFIG.scenes[place].rule,
      }),
      el('div', {
        class: 'bt-hero__fact t-footnote',
        // BEATEN OUTRANKS A SCORE. The eyebrow above already says whether
        // this campaign has been beaten, so a fact line that reads it off
        // the BEST alone can contradict it — "Beaten" over "Not yet
        // beaten" — which is the card calling itself a liar. A migrated v1
        // save was the case that found it; a dawn worth no points would be
        // another (found in review, 2026-09-18).
        text: s
          ? `Score ${num(s.score)} · ${s.lives} ${s.lives === 1 ? 'life' : 'lives'}`
          : siege ? siegeFact
            : best > 0 ? `Best ${num(best)}` : won ? 'Beaten' : 'Not yet beaten',
      }),
      // a card this size earns a wide primary. It is still the screen's ONE
      // Filled button (the kit's rule); Give up the night below is
      // Destructive and the shelf's cards are not buttons at all.
      el('div', 'bt-hero__acts',
        button({
          text: s ? 'Continue' : 'Play',
          style: 'filled',
          role: 'primary',
          // a place that is not open cannot be played from here either: the
          // run is made against the entitlement, and the button agrees
          disabled: !s && !placeOpen(c.profile, place),
          onTap: s ? c.onContinue : c.onPlay,
        }),
        button({
          text: 'About this place',
          style: 'gray',
          onTap: () => {
            // the page knows its trail, so a contract taken on it redraws
            // this card under it as well as the page
            const o: PlacePageOpts = { back: 'Tonight', tab: 'tonight', from: 'tonight', stack: stackOf([tonightPage, (c2) => placePage(c2, place, o)]) };
            c.shell.push(() => placePage(c, place, o));
          },
        }),
      ),
    ),
  );
}

// ── WHERE: the places, as cards ───────────────────────────────────────────

/**
 * One place on the picker: its name, the row of pips saying which
 * difficulties you have beaten there, and how long a night there runs. A
 * locked one says what opens it and cannot be tapped — shown, never hidden,
 * because the ladder is the thing that makes a map worth climbing.
 *
 * A card rather than a row because Tonight is a Today page and the places
 * are the thing being browsed; the collection keeps the list, where a place
 * is a paragraph and the rule wants room. THE RULE IS NOT ON IT any more
 * (2026-09-20): it is a sentence, this card is 260 px, and two clamped lines
 * cut the Park's mid-word. The hero says the rule for the place you are on,
 * at the width it was written for; what a card wants is the shape of the
 * night it offers, which is short and never truncates.
 */
function placeCard(c: Between, place: SceneKind, chosen: boolean): HTMLElement {
  const def = CONFIG.scenes[place];
  const open = placeOpen(c.profile, place);
  // A PLACE IN THE FULL GAME (2026-09-22) is locked a different way from a
  // place behind the chain: the chain is beaten, the purchase is made. The
  // card says which, and a purchase-locked card is tappable — it opens the
  // sheet — where a chain-locked one is not, since there is nothing to do
  // about it here.
  const mine = entitled(c.profile, place);
  const waiting = c.suspended !== null;
  const by = CONFIG.unlocks[place];
  const { from, span } = clockOf(place);
  const note = open
    ? isSiege(place) ? 'Endless · one board, for as long as you last' : `${lengthOf(place)} boards · ${hhmm(from)} to ${hhmm((from + span) % 24)}`
    : !mine
      ? 'In the full game.'
      : `Beat ${by ? CONFIG.scenes[by.after].name : 'the place before it'} to open.`;
  const card = el('div', {
    class: `bt-place${chosen ? ' is-chosen' : ''}${open ? '' : ' is-locked'}`,
    role: 'listitem',
  },
    el('div', 'bt-place__head',
      // the place's SILHOUETTE leads (2026-09-20): a card that offers the
      // shape of a night can show it, and no two places share one
      el('span', 'bt-place__mark', placeMark(place)),
      el('div', { class: 'bt-place__name t-headline', text: def.name }),
      tierPips(c.profile, open ? place : null),
    ),
    el('p', { class: 'bt-place__line t-footnote', text: note }),
  );
  if (open && !waiting) {
    card.append(el('button', {
      class: 'bt-place__hit', type: 'button', 'aria-label': `Play ${def.name}`,
      onclick: () => c.onPick(place, chosenTier(c.profile, place)),
    }));
  } else if (!mine) {
    card.append(el('button', {
      class: 'bt-place__hit', type: 'button', 'aria-label': `${def.name} is in the full game`,
      onclick: () => c.shell.push(() => unlockSheet(c)),
    }));
  }
  return card;
}

/**
 * TODAY'S KIT (2026-09-22, `meta/kit.ts`): the three rows a siege is played
 * with, on the card's own tab so a player sees what today hands out before
 * pressing Play — the survivor with their portrait, the ball and the shield
 * as the loadout draws them — and the one line that says why it is not a
 * choice. The same three for everyone, which is what makes today's best a
 * contest.
 */
function kitSection(): (Node | null)[] {
  const kit = dailyKit(dayIndex());
  const who = CONFIG.survivors[kit.survivor];
  const ball = CONFIG.balls[kit.ball];
  const paddle = CONFIG.paddles[kit.paddle];
  return [
    sectionHeader({ title: 'Today’s kit' }),
    group(
      row({ kind: 'value', title: 'Survivor', subtitle: who.hook, detail: who.name, icon: survivorArt(kit.survivor) }),
      row({ kind: 'value', title: 'Ball', subtitle: ball.hook, detail: ball.name, icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(ball.core)}` }) }),
      row({ kind: 'value', title: 'Shield', subtitle: paddle.hook, detail: paddle.name, icon: el('span', { class: 'ld-dot', style: `--tone: ${cssHex(paddle.body)}` }) }),
    ),
    footnote('The same three for everyone today, whether or not you own them. A new kit at midnight.'),
  ];
}

/** …and one still to be built (`CONFIG.night.coming`), so the shelf says how
 *  far the map goes rather than ending at what exists today */
function comingCard(c: Between, name: string, after: string): HTMLElement {
  return el('div', { class: 'bt-place is-locked is-coming', role: 'listitem' },
    el('div', 'bt-place__head',
      el('span', 'bt-place__mark'),
      el('div', { class: 'bt-place__name t-headline', text: name }),
    ),
    el('p', { class: 'bt-place__line t-footnote', text: c.profile.full ? `Beat ${after} to open. Coming soon.` : 'In the full game. Coming soon.' }),
  );
}

// ── HOW HARD: the three, on the card ──────────────────────────────────────

/** The difficulty picker, which rides the hero since 2026-09-20. A tier not
 *  yet open is shown DISABLED with its way in under the card, never hidden —
 *  the same rule the locked places follow, and the reason the footnote is a
 *  sentence rather than a shrug. */
function tierPicker(c: Between, place: SceneKind, tier: Tier): HTMLElement {
  const waiting = c.suspended !== null;
  const shut = TIERS.map((_, i) => i).filter((i) => waiting || !tierOpen(c.profile, place, TIERS[i]));
  return segmented({
    labels: TIERS.map((t) => CONFIG.difficulty[t].name),
    selected: Math.max(0, TIERS.indexOf(tier)),
    disabled: shut,
    onPick: (i) => c.onPick(place, TIERS[i]),
  });
}

/** what to say under it: why a tier is shut, or what the chosen one asks */
function tierNote(c: Between, place: SceneKind, tier: Tier): string {
  if (c.suspended) return 'Finish the night under way, or give it up, before choosing another.';
  // a place that is not open at all has no ladder to explain — the card is
  // showing a place in the full game (2026-09-22), and says so
  if (!placeOpen(c.profile, place)) return entitled(c.profile, place) ? 'Not open yet.' : 'In the full game.';
  // a siege has one difficulty and no ladder: the note says what it is
  if (isSiege(place)) return 'The horde keeps coming and the waves climb. It ends when you fall, and the score is the point.';
  const next = TIERS.find((t) => !tierOpen(c.profile, place, t));
  if (next) return `${CONFIG.difficulty[tier].line} ${tierWayIn(next)}.`;
  return `${CONFIG.difficulty[tier].line} Every difficulty here is open.`;
}

export function tonight(c: Between): Screen {
  // THE RUN IS THE CHOICE, and this screen reads it rather than the profile.
  // The hero is a WINDOW onto the live board, and the run is what dressed
  // that board — so reading the profile instead left the two free to
  // disagree, which is exactly what `?place=park` did: the street in the
  // window under a card titled The Park. The profile REMEMBERS the choice
  // between sessions (`chosenPlace`); the run is what is chosen now.
  const place = c.run.place;
  const tier = c.run.tier;
  const hero = tonightCard(c, place, tier);
  const screen = betweenPage(c, { id: 'tonight', title: 'Tonight' },
    hero,
    // what the difficulty on the card asks, or why one of the three is shut.
    // It sits under the card rather than on it because it is a sentence that
    // changes as the Segmented is tapped, and a card that reflows under the
    // thumb is a card that twitches.
    footnote(tierNote(c, place, tier)),
    // THE WAY TO END A WAITING NIGHT lives here, on the home page, because
    // the map's way out no longer ends anything and a night left on the map
    // has no pause sheet to end it from. Destructive, and it asks first.
    c.suspended ? button({ text: c.run.siege ? 'End the run' : 'Give up the night', style: 'destructive', onTap: c.onGiveUp }) : null,
    // a siege's three rows are the day's, said here before Play
    ...(isSiege(place) ? kitSection() : []),
    // THE SECOND HALF OF THE PICKER. *How hard* lost its section header when
    // the Segmented moved onto the card; *Where* keeps one, because a row of
    // cards with nothing over it is a row of cards nobody reads as a choice.
    sectionHeader({ title: 'Where' }),
    shelf([
      ...placeOrder().map((k) => placeCard(c, k, k === place)),
      ...CONFIG.night.coming.map((p) => comingCard(c, p.name, p.after)),
    ]),
    // TODAY (2026-09-21): the day's three contracts, where *Next* — the one
    // contract nearest to paying — used to sit. The home page still pulls,
    // and now toward something that is new tomorrow. The dailies are the
    // full game's (2026-09-22): the free side has no section here.
    ...(c.profile.full ? todaySection(c, true) : []),
  );
  screen.window = hero;
  return screen;
}

/** Tonight as a Page, for the trail of a page pushed over it */
export const tonightPage: Page = (c) => tonight(c);

// ── W15 · Contracts ───────────────────────────────────────────────────────
//
// THE OVERHAUL (2026-09-21). One list of five became a hub: TODAY (the
// three dailies and the streak), READY TO TAKE (every standing contract
// done and unpaid, lifted to the top because it is a thing to do), then
// the open contracts BY GROUP — the night, the horde, a section per open
// place, your kit, the collection — each showing the next step of its
// chains and nothing further; then ROWS TO EARN, the feats of every locked
// row, as tasks with no pay, opening the row's page; and the paid ones
// behind one row, because a done list is a record and not a to-do.

/**
 * ROWS TO EARN: every feat row of every earned table still locked, as a
 * task with no pay — the feat IS the way in, and this is where the whole
 * list is read at once rather than one shelf at a time. A hidden row keeps
 * its name back, as the shelf's question mark does; the page it opens is
 * the same page the tile opens.
 */
function featRows(c: Between, here: Page[]): (Node | null)[] {
  const p = c.profile;
  const rows: HTMLElement[] = [];
  const add = <K extends string>(table: Record<K, Earned & { name: string }>, keys: readonly K[], open: K[], noun: string, page: (k: K) => Page): void => {
    for (const id of keys) {
      const def = table[id];
      if (!def.unlock || open.includes(id)) continue;
      const name = def.hidden ? `A ${noun} not yet revealed` : def.name;
      rows.push(featRow(name, def.unlock.line, statOf(p, def.unlock.stat), def.unlock.n, () => openPage(c, here, page(id))));
    }
  };
  add(CONFIG.balls, BALL_KINDS, unlockedBalls(p), 'ball', ballPage);
  add(CONFIG.paddles, PADDLE_KINDS, unlockedPaddles(p), 'shield', paddlePage);
  add(CONFIG.survivors, SURVIVOR_KINDS, unlockedSurvivors(p), 'survivor', survivorPage);
  if (!rows.length) return [];
  return [
    sectionHeader({ title: 'Rows to earn' }),
    group(...rows),
    footnote('A feat opens a row in the collection. No scrap: the row is the pay.'),
  ];
}

/** the contracts taken, behind one row on the tab — a record, read rarely */
const paidPage: Page = (c) => {
  const paid = CONTRACT_IDS.filter((id) => c.profile.claimed.includes(id));
  const total = paid.reduce((s, id) => s + CONFIG.contracts[id].pay, 0);
  return betweenPage(c, { id: 'paid', title: 'Paid', back: 'Contracts', tab: 'contracts' },
    group(...paid.map((id) => contractRow(c, id))),
    footnote(`${num(total)} scrap taken over ${paid.length} ${paid.length === 1 ? 'contract' : 'contracts'}.`),
  );
};

export const contractsPage: Page = (c, here) => {
  const p = c.profile;
  const ready = contractsReady(p);
  const open = CONTRACT_IDS.filter((id) => contractShown(p, id) && !contractDone(p, id));
  const paid = CONTRACT_IDS.filter((id) => p.claimed.includes(id));
  const byGroup = new Map<string, string[]>();
  for (const id of open) {
    const g = groupOf(CONFIG.contracts[id]);
    byGroup.set(g, [...(byGroup.get(g) ?? []), id]);
  }
  const groups = GROUP_ORDER().filter((g) => byGroup.has(g));
  const taken = paid.reduce((s, id) => s + CONFIG.contracts[id].pay, 0);
  return betweenPage(c, { id: 'contracts', title: 'Contracts' },
    ...todaySection(c, false),
    ready.length ? sectionHeader({ title: 'Ready to take' }) : null,
    ready.length ? group(...ready.map((id) => contractRow(c, id))) : null,
    ...groups.flatMap((g) => [sectionHeader({ title: g }), group(...byGroup.get(g)!.map((id) => contractRow(c, id)))]),
    ...featRows(c, here),
    paid.length ? sectionHeader({ title: 'Done' }) : null,
    paid.length ? group(row({ kind: 'navigation', title: `Paid · ${paid.length}`, subtitle: `${num(taken)} scrap taken`, onTap: () => openPage(c, here, paidPage) })) : null,
  );
};

// ── W21 · Settings — A HUB OF PAGES ──────────────────────────────────────
//
// The fourth tab. It was a hub with the game's five switches sitting on top
// of it — five section headers, five footnotes and two navigation rows on
// one scroller, which is a settings page nobody can scan (2026-09-21). It
// is a ROUTER now, the way the collection's hub is: four rows, two groups,
// and every control lives on the page it belongs to.
//
//   The game   Game · How to play
//   You        Account · Stats
//
// That split is the honest one — two pages about the GAME and two about the
// PLAYER — and it is what gives Account somewhere to grow: a reset lives
// there now, and whatever an account turns out to mean later goes beside it
// rather than on the tab.

/** a segmented choice inside a group, one per line of a setting */
function choice<T extends string>(labels: string[], of: readonly T[], value: T, pick: (v: T) => void): HTMLElement {
  return el('div', 'bt-seg', segmented({ labels, selected: Math.max(0, of.indexOf(value)), onPick: (i) => pick(of[i]) }));
}

export const settingsPage: Page = (c, here) => betweenPage(c, { id: 'settings', title: 'Settings' },
  sectionHeader({ title: 'The game' }),
  group(
    row({
      kind: 'navigation', title: 'Game',
      subtitle: 'The feel, the frame, the picture',
      onTap: () => openPage(c, here, gamePage),
    }),
    row({
      kind: 'navigation', title: 'Sound',
      subtitle: 'Music, the shield, the street',
      onTap: () => openPage(c, here, soundPage),
    }),
    row({
      kind: 'navigation', title: 'How to play',
      subtitle: 'The shield, the ball, and the line',
      onTap: () => c.shell.push(() => briefingSheet(c.shell)),
    }),
  ),
  sectionHeader({ title: 'You' }),
  group(
    row({
      kind: 'navigation', title: 'Account',
      subtitle: 'Your progress, and starting over',
      onTap: () => openPage(c, here, accountPage),
    }),
    row({
      kind: 'navigation', title: 'Stats',
      subtitle: 'The nights, the horde, where it ends',
      onTap: () => openPage(c, here, statsPage),
    }),
  ),
);

/**
 * THE GAME'S SWITCHES (2026-09-18, a page of their own since 2026-09-21),
 * every one a real one: the loop, the stage or the input reads it live the
 * moment it is thrown, and `meta/settings.ts` is the record. A switch
 * thrown here rebuilds the stack rather than the tab (`onSettings`'s
 * second argument) — redrawing the tab would unwind this page out from
 * under the thumb that threw it.
 */
const gamePage: Page = (c, here) => {
  const s = c.settings;
  const set = (patch: Partial<Settings>): void => c.onSettings({ ...s, ...patch }, stackOf(here));
  return betweenPage(c, { id: 'settings-game', title: 'Game', back: 'Settings', tab: 'settings' },
    sectionHeader({ title: 'Play' }),
    group(
      row({
        kind: 'toggle', title: 'Pause when you leave',
        subtitle: 'A board waits while you are away. Off, it plays on.',
        on: s.pauseOnLeave, onToggle: (on) => set({ pauseOnLeave: on }),
      }),
      row({
        kind: 'toggle', title: 'Screen shake',
        subtitle: 'The frame kicks on a big hit.',
        on: s.shake, onToggle: (on) => set({ shake: on }),
      }),
    ),
    sectionHeader({ title: 'Drag' }),
    group(choice(['Light', 'Normal', 'Heavy'], DRAG_FEELS, s.drag, (drag) => set({ drag }))),
    footnote('How far the shield moves for a thumb’s travel.'),
    sectionHeader({ title: 'Frame rate' }),
    group(choice(['60 a second', 'The display’s'], FRAME_RATES, s.frameRate, (frameRate) => set({ frameRate }))),
    footnote('Sixty saves battery — the display’s own rate is smoother.'),
    sectionHeader({ title: 'Quality' }),
    group(choice(['Auto', 'Phone', 'Full'], QUALITIES, s.quality, (quality) => set({ quality }))),
    footnote('Auto picks for your screen — Full costs battery on a phone.'),
  );
};

/**
 * THE SOUND (W21c, 2026-09-21): a level per bus, each a Segmented — Off ·
 * Quiet · Normal · Loud, the gains behind the names in `CONFIG.audio.mix`
 * — and the one choice about the music that is not a level: whether it
 * plays under a live board (quieter, ducked under a breach) or waits for
 * between boards, because the sound of the board is information and the
 * music sits under it. The track playing is named, when there is one.
 */
const soundPage: Page = (c, here) => {
  const s = c.settings;
  const set = (patch: Partial<Settings>): void => c.onSettings({ ...s, ...patch }, stackOf(here));
  const LABELS = ['Off', 'Quiet', 'Normal', 'Loud'];
  const playing = c.nowPlaying?.() ?? null;
  return betweenPage(c, { id: 'settings-sound', title: 'Sound', back: 'Settings', tab: 'settings' },
    sectionHeader({ title: 'Music' }),
    group(
      choice(LABELS, LEVELS, s.music, (music) => set({ music })),
      row({
        kind: 'toggle', title: 'On the road',
        subtitle: 'Plays under the board, quieter. Off, it waits between boards.',
        on: s.musicInPlay, onToggle: (on) => set({ musicInPlay: on }),
      }),
    ),
    footnote(playing ? `Playing ${playing.replace(/-/g, ' ')}.` : 'Ducks under a breach, a blast, a lost life.'),
    sectionHeader({ title: 'Effects' }),
    group(choice(LABELS, LEVELS, s.effects, (effects) => set({ effects }))),
    footnote('The shield, the ball, the horde.'),
    sectionHeader({ title: 'The street' }),
    group(choice(LABELS, LEVELS, s.air, (air) => set({ air }))),
    footnote('The wind, the lamps, what is still coming.'),
    sectionHeader({ title: 'Interface' }),
    group(choice(LABELS, LEVELS, s.shell, (shell) => set({ shell }))),
    footnote('Taps, pages, the tally.'),
  );
};

// ── Account, off Settings ─────────────────────────────────────────────────
//
// WHAT YOU HAVE, WHERE IT LIVES, AND HOW TO PUT IT DOWN (2026-09-21). There
// is no account to sign in to and there may never be one; what the word
// means here is the save — so the page leads with what the save HOLDS, which
// is also the list a reset is asking you to give up, and ends with the one
// irreversible button in the game.

/** the four tiles: what the save holds, counted in things rather than
 *  scores — Stats is where a score is read, and this is what a reset takes */
function accountTiles(c: Between): HTMLElement {
  const p = c.profile;
  const have = unlockedBalls(p).length + unlockedPaddles(p).length + unlockedSurvivors(p).length;
  const of = BALL_KINDS.length + PADDLE_KINDS.length + SURVIVOR_KINDS.length;
  const beat = statOf(p, 'cleared');
  return el('div', 'bt-stats',
    statTile('Nights', num(p.stats.nights), p.stats.nights ? `${num(p.dawns)} reached dawn` : 'None yet'),
    statTile('Collected', `${num(have)} of ${num(of)}`, 'balls, shields, survivors'),
    statTile('Scrap', num(p.scrap), 'to spend'),
    statTile('Beaten', `${num(beat)} of ${num(PLACES.length * TIERS.length)}`, 'places at a difficulty'),
  );
}

const accountPage: Page = (c) => betweenPage(c, { id: 'account', title: 'Account', back: 'Settings', tab: 'settings' },
  sectionHeader({ title: 'What you have' }),
  accountTiles(c),
  // THE FULL GAME (2026-09-22): whether this player has it, said where the
  // save is read out — and, when they have not, the way to the sheet. It
  // is also where a reinstalled phone will find Restore, on the sheet.
  group(row({
    kind: c.profile.full ? 'value' : 'navigation',
    title: 'The full game',
    subtitle: 'Every place, the collection and the contracts',
    detail: c.profile.full ? 'Yours' : 'Not yet',
    detailTone: c.profile.full ? 'gold' : undefined,
    onTap: c.profile.full ? undefined : () => c.shell.push(() => unlockSheet(c)),
  })),
  footnote('Your progress lives in this browser, and nowhere else.'),
  sectionHeader({ title: 'Start over' }),
  button({ text: 'Start over', style: 'destructive', onTap: () => c.shell.push(() => startOverSheet(c)) }),
  footnote('Everything above goes, and your settings stay.'),
);

/**
 * …AND IT ASKS FIRST. The one irreversible thing in the game, so it is the
 * give-up sheet's shape and its manners: what goes and what stays as two
 * rows, red on the half that is lost, the Destructive button naming the act
 * rather than agreeing ("Start over", never "Yes"), and a Gray way out that
 * is also the ground and the swipe.
 */
function startOverSheet(c: Between): Screen {
  const p = c.profile;
  const had = `${num(p.stats.nights)} ${p.stats.nights === 1 ? 'night' : 'nights'} · ${num(p.scrap)} scrap`;
  return {
    id: 'startover',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: el('div', 'bt-sheet',
      el('div', 'bt-sheet__head',
        el('h2', { class: 'bt-sheet__title t-title-2', text: 'Start over?' }),
        el('div', { class: 'bt-sheet__line t-footnote', text: had }),
      ),
      group(
        row({ kind: 'value', title: 'Everything you have earned', subtitle: 'Scrap, the collection, the places you have beaten', detail: 'Gone', detailTone: 'danger' }),
        row({ kind: 'value', title: 'Your settings', subtitle: 'The feel, the frame, the picture', detail: 'Kept' }),
        // a purchase is not progress: it stays, and the sheet says so
        p.full ? row({ kind: 'value', title: 'The full game', subtitle: 'Bought once, kept for good', detail: 'Kept' }) : null,
      ),
      button({ text: 'Start over', style: 'destructive', role: 'primary', onTap: () => { c.shell.pop(); c.onReset(); } }),
      button({ text: 'Keep my progress', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
      footnote('There is no undoing this.'),
    ),
  };
}

// ── W17 · Stats, off Settings ─────────────────────────────────────────────

/** WHICH HOURS OF THE NIGHT YOU HAVE REACHED, for the dial: every band up to
 *  the deepest hour stood in. It used to be the union of every place's hour
 *  cards; those went with the seeded route (2026-09-18), and `deepest` says
 *  the same thing about the same clock without a second record to keep. */
function playedBands(c: Between): boolean[] {
  return CONFIG.night.bands.map((b) => c.profile.deepest > b.from);
}

/** one of the header's four: the label ABOVE the number, as Health draws its
 *  tiles, and one secondary fact under it. Named for what it is, so it does
 *  not read as the kit's Tile component, which is a different thing */
function statTile(label: string, value: string, sub: string): HTMLElement {
  return el('div', 'bt-stat',
    el('div', { class: 'bt-stat__l t-footnote', text: label }),
    el('div', { class: 'bt-stat__n t-title-1', text: value }),
    el('div', { class: 'bt-stat__s t-caption', text: sub }),
  );
}

/**
 * THE HORDE LEDGER — the stats page's centrepiece. The lifetime count, then
 * one proportional bar split by kind in each kind's own ring colour, then a
 * legend row per kind with the same body glyph the collection draws. A
 * number is a fact; the BAR is the story — most players will find they have
 * put down a wall of walkers and a handful of brutes, which is the horde's
 * own mix read back at them.
 */
function hordeLedger(c: Between): HTMLElement {
  const p = c.profile.stats;
  const split = ZOMBIE_TYPES.reduce((n, t) => n + p.killsBy[t], 0);
  const R = CONFIG.render.colors;
  return el('div', 'bt-horde',
    el('div', 'bt-horde__head',
      el('div', { class: 'bt-horde__n t-title-1', text: num(p.kills) }),
      el('div', { class: 'bt-horde__l t-footnote', text: 'put down' }),
    ),
    split > 0 ? el('div', 'bt-horde__bar', ...ZOMBIE_TYPES.map((t) => p.killsBy[t] > 0
      ? el('i', { style: `flex: ${p.killsBy[t]}; background: ${cssHex(R[t])}` })
      : null)) : null,
    ...ZOMBIE_TYPES.map((t) => {
      const n = p.killsBy[t];
      const share = split > 0 ? ` · ${Math.round((n / split) * 100)} %` : '';
      return el('div', 'bt-horde__row',
        // the same colour the BAR wears — the ring colour is the kind's UI
        // identity, and a legend that disagrees with its own bar reads off
        el('span', { class: 'bt-body', style: `--tone: ${cssHex(R[t])}` }),
        el('span', { class: 'bt-horde__t t-body', text: t[0].toUpperCase() + t.slice(1) + 's' }),
        el('span', { class: 'bt-horde__c t-subhead', text: num(n) + share }),
      );
    }),
    footnote(split < p.kills
      ? `${num(p.breaches)} got through. Kinds are counted from your next night on.`
      : `${num(p.breaches)} got through.`),
  );
}

/** the drops CAUGHT, each drawn as itself (`dropArt`) — a catch is a save,
 *  and the same silhouette that fell in the street says which */
function dropLedger(c: Between): HTMLElement {
  return el('div', 'bt-drops', ...DROP_KINDS.map((k) => el('div', 'bt-drops__cell',
    dropArt(k),
    el('div', { class: 'bt-drops__n t-title-2', text: num(c.profile.stats.drops[k]) }),
    el('div', { class: 'bt-drops__l t-caption', text: CONFIG.drops.kinds[k].name }),
  )));
}

/**
 * YOUR NIGHTS — the last twenty scored, oldest to newest, the best lit
 * amber. A run of bars is the shape of a player getting better, and no
 * single number says that.
 */
function nightSpark(recent: number[], best: number): HTMLElement | null {
  if (recent.length < 2) return null;
  const most = Math.max(1, ...recent);
  return el('div', 'bt-spark',
    el('div', 'bt-spark__bars', ...recent.map((n) => el('i', {
      class: n === most ? 'is-best' : '',
      style: `height: ${Math.max(6, Math.round((n / most) * 100))}%`,
    }))),
    footnote(`Your last ${recent.length} nights. Amber is the best of them${most >= best ? ' — and your best ever' : ''}.`),
  );
}

/**
 * THE NIGHT DIAL — the run's ten hours as an arc, dusk on the left, morning
 * on the right, each band's stretch lit once you have played it, and the
 * deepest hour you have reached sitting in the middle like a watch face.
 * It replaced a three-row list that said the same thing without once
 * looking like a night.
 */
function nightDial(c: Between): HTMLElement {
  const played = playedBands(c);
  const bands = CONFIG.night.bands;
  const span = CONFIG.night.span;
  const cx = 150;
  const cy = 138;
  const R = 112;
  const at = (h: number): [number, number] => {
    const a = Math.PI - (Math.PI * h) / span;
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)];
  };
  const arc = (h0: number, h1: number): string => {
    const [x0, y0] = at(h0);
    const [x1, y1] = at(h1);
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const parts: string[] = [];
  bands.forEach((b, i) => {
    parts.push(`<path class="bt-dial__arc${played[i] ? ' is-played' : ''}" d="${arc(b.from + 0.12, b.to - 0.12)}"/>`);
  });
  if (c.profile.deepest > 0) {
    const [dx, dy] = at(Math.min(span, c.profile.deepest));
    parts.push(`<circle class="bt-dial__deep" cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5"/>`);
  }
  const dial = svg(300, parts.join(''), { viewBox: '0 0 300 150', class: 'bt-dial__svg', height: 150 });
  const centre = c.profile.deepest > 0
    ? [el('div', { class: 'bt-dial__n t-title-1', text: deepestHour(c.profile.deepest) }), el('div', { class: 'bt-dial__l t-caption', text: 'deepest so far' })]
    : [el('div', { class: 'bt-dial__n t-title-1', text: '22:00' }), el('div', { class: 'bt-dial__l t-caption', text: 'the night starts here' })];
  return el('div', 'bt-dial',
    el('div', 'bt-dial__face', dial, el('div', 'bt-dial__centre', ...centre)),
    el('div', 'bt-dial__ends',
      el('span', { class: 't-caption', text: '22:00' }),
      el('span', { class: 't-caption', text: '08:00' }),
    ),
    el('div', 'bt-dial__legend', ...bands.map((b, i) => el('span', {
      class: `bt-dial__band t-caption${played[i] ? ' is-played' : ''}`,
      text: b.name,
    }))),
  );
}

/** THE ONE CHART THAT TEACHES: where the night takes you. A player who reads
 *  nothing else on this screen should come away knowing which hour is killing
 *  them, so it is overruns per band and not a line of everything. Until there
 *  is one it is a sentence, not a box of empty axes. */
function overrunChart(c: Between): HTMLElement {
  const bars = c.profile.stats.overruns;
  const most = Math.max(1, ...bars);
  const worst = bars.indexOf(Math.max(...bars));
  const any = bars.some((n) => n > 0);
  return el('div', 'bt-chart',
    any ? el('div', 'bt-chart__bars', ...bars.map((n, i) => el('div', 'bt-chart__col',
      el('div', { class: `bt-chart__bar${i === worst && n > 0 ? ' is-worst' : ''}`, style: `height: ${Math.round((n / most) * 100)}%` }),
      el('div', { class: 'bt-chart__k t-caption', text: CONFIG.night.bands[i].name }),
      el('div', { class: 'bt-chart__v t-caption', text: String(n) }),
    ))) : null,
    footnote(any
      ? `${CONFIG.night.bands[worst].name} is where the night ends for you.`
      : 'Nothing has overrun you yet. This chart fills in as it does.'),
  );
}

/** lifetime board time as the clock would say it */
function boardTime(ticks: number): string {
  const min = Math.floor(ticks / CONFIG.sim.hz / 60);
  if (min < 1) return 'Under a minute';
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

export const statsPage: Page = (c) => stats(c);

export function stats(c: Between): Screen {
  const p = c.profile;
  const cleared = p.stats.boards;
  const deep = p.deepest > 0 ? `Deepest ${deepestHour(p.deepest)}` : 'Nowhere yet';
  return betweenPage(c, { id: 'stats', title: 'Stats', back: 'Settings', tab: 'settings' },
    el('div', 'bt-stats',
      statTile('Nights', num(p.stats.nights), `${num(p.dawns)} reached dawn`),
      statTile('Best night', num(p.stats.best), deep),
      statTile('Boards', num(cleared), p.stats.nights ? `${(cleared / p.stats.nights).toFixed(1)} a night` : 'None yet'),
      statTile('Perfect boards', num(p.stats.perfect), 'Not one through.'),
    ),
    nightSpark(p.stats.recent, p.stats.best),
    sectionHeader({ title: 'The horde' }),
    hordeLedger(c),
    sectionHeader({ title: 'Drops caught' }),
    dropLedger(c),
    sectionHeader({ title: 'Where it ends' }),
    overrunChart(c),
    sectionHeader({ title: 'The night' }),
    nightDial(c),
    sectionHeader({ title: 'The long haul' }),
    group(
      row({ kind: 'value', title: 'Time on the boards', detail: boardTime(p.stats.ticks) }),
      row({ kind: 'value', title: 'Hits landed', detail: num(p.stats.hits) }),
      row({ kind: 'value', title: 'Balls lost', detail: num(p.stats.ballsLost) }),
      row({ kind: 'value', title: 'Nests cleared', detail: num(p.nests) }),
    ),
  );
}

/** hours past dusk as the clock reads it — the same as `format.deepest`
 *  without the dash, because the tile says "Nowhere yet" in words */
function deepestHour(pastDusk: number): string {
  const h = (CONFIG.night.from + pastDusk) % 24;
  return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
}

// ── the tab bar's four ────────────────────────────────────────────────────

export function tabScreen(id: TabId, c: Between): Screen {
  // TWO OF THE FOUR ARE THE FULL GAME'S (2026-09-22): on the free side the
  // tab stays — visible chrome is tappable chrome — and opens a page that
  // says what is behind it (`fullgame.ts`)
  if (id === 'collection') return c.profile.full ? collection(c, [collection]) : lockedCollection(c, [lockedCollection]);
  if (id === 'contracts') return c.profile.full ? contractsPage(c, [contractsPage]) : lockedContracts(c, [lockedContracts]);
  if (id === 'settings') return settingsPage(c, [settingsPage]);
  return tonight(c);
}
