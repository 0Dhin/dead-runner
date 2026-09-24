// W2 · TONIGHT — THE LEVEL SELECT, AS A DECK (2026-09-23; docs/screens/tonight.md).
//
// The between-night home. Its job is WHERE and HOW HARD, and since
// 2026-09-23 the places are the page: a deck of tall cards, one per place,
// each with a photograph of the place in play (`npm run studio`), and the
// card that comes to rest in the middle is the choice. Swiping is choosing.
// Under the deck, a DOCK that acts on the card in the middle — the
// difficulty and its sentence, then Play — the same height for every card,
// so the one button never moves under the thumb.
//
// WHAT IT REPLACED: one hero card that was a WINDOW onto the live board
// (the shell cut a hole in the page) with the difficulty on it, and under
// that a shelf of small place cards that was below the fold on every phone
// — measured, the Where row started at y 995 on a 393 × 852 with the tab
// bar at 803, and picking a card redrew the page to its top with the chosen
// card scrolled out of sight. The live window showed an EMPTY street (a
// board does not tick under a screen, and its chrome hides), so the picture
// of a place with its horde in it could only ever be a capture; and only
// one board can be live, so a card for every place could only ever be one.
//
// THE BOARD STILL FOLLOWS THE CHOICE. A card coming to rest re-dresses the
// board behind the page (`onChoose`) without redrawing the page, so the
// street under the scrim is the place in the middle and Play opens it at
// once — and the deck, the scroll and the thumb are left exactly where
// they were. The street changes place by a dissolve, never a cut
// (`render/dissolve.ts`).
//
// ONE RUN AT A TIME: with a night waiting, the deck is that night's one
// card, still, and the dock is Continue and Give up. Nothing else can be
// chosen until it is finished, and the dock says so.

import { CONFIG, TIERS, type SceneKind, type Tier } from '../../config.ts';
import { dreadOpen, beaten, bestOf, chosenTier, entitled, placeOpen, placeOrder, tierOpen, tierWayIn } from '../../meta/profile.ts';
import { clockOf, isSiege, lengthOf } from '../../meta/night.ts';
import { dayIndex } from '../../meta/daily.ts';
import { dailyKit } from '../../meta/kit.ts';
import { portrait } from '../art.ts';
import { el, fill } from '../el.ts';
import { bareName, hhmm, num } from '../format.ts';
import { icon } from '../icon.ts';
import { stepper, button, chip, deck, poster, segmented, type Poster, type PosterFoot, type PosterOpts, type PosterTone } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { todaySection } from './contracts.ts';
import { IN_FULL_GAME, unlockSheet } from './fullgame.ts';
import { KIT_NOTE, ballArt, paddleArt, survivorArt } from './loadout.ts';
import { placePage, type PlacePageOpts } from './place.ts';
import { END_RUN } from './run.ts';
import { lodgeFace, yesterdaySection } from './standings.ts';
import { betweenPage, stackOf, tierPips, type Between, type Page } from './between-shell.ts';
import { packLine } from './loadout.ts';
import './tonight.css';

/** how long the page sits still before a place just opened slides into the
 *  middle — long enough to see the deck arrive as it was, so the move reads
 *  as the game showing you something rather than the page jumping */
const REVEAL_MS = 650;

/** the difficulties, as the Segmented under the deck names them */
const TIER_NAMES = TIERS.map((t) => CONFIG.difficulty[t].name);

/** one card on the deck, and what it stands for */
interface Slot {
  place: SceneKind | null;
  name: string;
  card: Poster;
}

/** a night's shape in an eyebrow's width: so many boards between these
 *  hours, or the one board that never ends */
function shapeOf(place: SceneKind): string {
  if (isSiege(place)) return 'Endless';
  const { from, span } = clockOf(place);
  const n = lengthOf(place);
  return `${n} ${n === 1 ? 'board' : 'boards'} · ${hhmm(from)}–${hhmm((from + span) % 24)}`;
}

/** a shut place's corner: a padlock before why */
function lockChip(text: string): HTMLElement {
  return chip(text, 'neutral', icon('lock', 'k-chip__glyph'));
}

/** the three difficulties' pips, on a chip so they read over a lamp */
function pipsChip(c: Between, place: SceneKind): HTMLElement {
  const pips = chip('', 'neutral', tierPips(c.profile, place));
  pips.classList.add('tn-pips');
  return pips;
}

/** NEW: a place that is open and has never been played, once the player has
 *  played anything at all — for a first launch every place is new, and a
 *  badge on everything says nothing. Derived, never stored: the first night
 *  there is what takes it off. */
function isNew(c: Between, place: SceneKind): boolean {
  return placeOpen(c.profile, place) && c.profile.stats.nights > 0 && c.profile.stats.places[place].nights === 0;
}

/** the line under a card: the best at the difficulty it would open on, and
 *  whether that difficulty is beaten — BEATEN OUTRANKS A SCORE, so a card
 *  can never say "not yet beaten" over a place its pips say is */
function factOf(c: Between, place: SceneKind, tier: Tier): { fact: string; factTone: PosterTone } {
  if (isSiege(place)) {
    const best = bestOf(c.profile, place, tier);
    const today = c.profile.siege.day === dayIndex() ? c.profile.siege : null;
    // YOUR PLACE ON THE DAY (2026-09-23), when the standings have said it —
    // it outranks the wave, which the Lodge's page and the ending still say
    // the standings' best and the standings' place, never the local best
    // beside the server's rank: a run still waiting, or one refused, is on
    // the device and not on the day
    const day = c.standings.cached(dayIndex());
    if (day?.you) return { fact: `Best today ${num(day.you.score)} · #${num(day.you.rank)} of ${num(day.total)}`, factTone: day.you.rank <= 3 ? 'gold' : 'plain' };
    if (today && today.best > 0) return { fact: `Best today ${num(today.best)} · wave ${today.wave + 1}`, factTone: 'plain' };
    // …and before you have played, the day itself: how many are on it and
    // what tops it, which is the reason to play it
    if (day && day.total > 0 && day.top.length) return { fact: `${num(day.total)} on today’s standings · top ${num(day.top[0].score)}`, factTone: 'plain' };
    return { fact: best > 0 ? `Best ever ${num(best)} · not yet played today` : 'Not yet played', factTone: 'plain' };
  }
  const t = CONFIG.difficulty[tier].name;
  const best = bestOf(c.profile, place, tier);
  if (beaten(c.profile, place, tier)) return { fact: best > 0 ? `Beaten on ${t} · best ${num(best)}` : `Beaten on ${t}`, factTone: 'gold' };
  return { fact: best > 0 ? `${t} · best ${num(best)}` : `${t} · not yet beaten`, factTone: 'plain' };
}

/** HAS THE PLAYER RUN IT: the Lodge's card keeps its sentence until they
 *  have, because a first look needs to be told what the place is; after
 *  that the sentence gives way to the day's standings (`lodgeFace`) */
const played = (c: Between, place: SceneKind): boolean => c.profile.stats.places[place].nights > 0;

/** THE WHOLE FOOT OF A CARD that can be played: its sentence and its fact —
 *  or, on the Lodge once run, three places on the day. Every rewrite of a
 *  card goes through here, so a tier picked or a card coming to rest never
 *  puts the old fact back over the standings */
function footOf(c: Between, place: SceneKind, tier: Tier): PosterFoot {
  const face = isSiege(place) && played(c, place) ? lodgeFace(c) : null;
  return face ?? { line: fallenLine(c, place) ?? CONFIG.scenes[place].rule, ranks: undefined, ...factOf(c, place, tier) };
}

/** what the first `n` rungs of Dread add, in a line: the newest rung's own
 *  words, and how many there are under it */
function dreadLine(n: number): string {
  const top = CONFIG.dread.rungs[n - 1];
  return n > 1 ? `${top.line} On top of ${n - 1} more.` : top.line;
}

/** YOUR FALLEN IS HERE (2026-09-24): the card of the place a lost night
 *  left them in says so where the place's rule was — the one thing about
 *  that place worth reading tonight */
function fallenLine(c: Between, place: SceneKind): string | null {
  const f = c.profile.fallen;
  if (!f || f.place !== place) return null;
  const what = [f.paddle !== 'hands' ? CONFIG.paddles[f.paddle].name : '', packLine(f.balls), f.scrap > 0 ? `${num(f.scrap)} scrap` : ''].filter(Boolean).join(', ');
  return `Your fallen ${bareName(CONFIG.survivors[f.survivor].name)} walks board ${f.depth + 1} with ${what}.`;
}

/** what opens a place, in the player's words */
function wayIn(place: SceneKind): { text: string; after: SceneKind | null } {
  const by = CONFIG.unlocks[place];
  return by
    ? { text: `Beat ${CONFIG.scenes[by.after].name} on Easy to open`, after: by.after }
    : { text: 'Not open yet', after: null };
}

/** what to say under the difficulty: what the chosen one asks, and the way
 *  into the next one shut */
function tierNote(c: Between, place: SceneKind, tier: Tier): string {
  const next = TIERS.find((t) => !tierOpen(c.profile, place, t));
  const line = CONFIG.difficulty[tier].line;
  return next ? `${line} ${tierWayIn(next)}.` : `${line} Every difficulty here is open.`;
}

/** TODAY'S KIT, on one row the height of the Segmented it stands in for:
 *  the survivor, the ball and the shield a siege hands everyone today */
function todaysKit(): HTMLElement {
  const kit = dailyKit(dayIndex());
  const cell = (art: HTMLElement, name: string): HTMLElement =>
    el('div', 'tn-kit__cell', art, el('span', { class: 'tn-kit__name t-footnote-sb', text: name }));
  return el('div', { class: 'tn-kit', role: 'group', 'aria-label': 'Today’s kit' },
    cell(survivorArt(kit.survivor), CONFIG.survivors[kit.survivor].name),
    cell(ballArt(kit.ball), CONFIG.balls[kit.ball].name),
    cell(paddleArt(kit.paddle), CONFIG.paddles[kit.paddle].name),
  );
}

export function tonight(c: Between): Screen {
  // THE RUN IS THE CHOICE, and this screen reads it rather than the profile:
  // the board behind the page is the run's, so reading the remembered choice
  // instead left the two free to disagree (`?place=park` did exactly that).
  // After this the screen keeps its own, because a card coming to rest
  // changes the run without redrawing the page (`onChoose`).
  let place = c.run.place;
  let tier = c.run.tier;
  const waiting = c.suspended;
  const reveal = waiting ? null : c.takeReveal();

  // THE BOARD FOLLOWS A BEAT BEHIND. Re-dressing it is 15–25 ms of main
  // thread on a desktop and measured 58–91 ms at a 4× CPU throttle, and the
  // dock is what the eye is on when a card comes to rest — so the dock is
  // drawn first and PAINTED, and the board is re-dressed on the task after
  // the next frame. A second card coming to rest before then replaces the
  // first choice rather than queueing behind it, and anything that reads the
  // run before it lands (Play, the card's own page) lands it first.
  let pending: (() => void) | null = null;
  const flush = (): void => {
    const f = pending;
    pending = null;
    f?.();
  };
  const choose = (k: SceneKind, t: Tier): void => {
    pending = () => c.onChoose(k, t);
    requestAnimationFrame(() => window.setTimeout(flush, 0));
  };

  const about = (k: SceneKind): void => {
    flush();
    // the page knows its trail, so a contract taken on it redraws this tab
    // under it as well as the page
    const o: PlacePageOpts = { back: 'Tonight', tab: 'tonight', from: 'tonight', stack: stackOf([tonightPage, (c2) => placePage(c2, k, o)]) };
    c.shell.push(() => placePage(c, k, o));
  };

  // ── the cards ──────────────────────────────────────────────────────────
  /** a place's card: the night waiting there, a place still shut, or one
   *  to play. Every one is the place's picture and opens its page. */
  const posterOf = (k: SceneKind): PosterOpts => {
    const def = CONFIG.scenes[k];
    const base = { art: portrait('places', k), title: def.name, onTap: () => about(k), label: `About ${def.name}` };
    if (waiting && k === place) {
      const node = c.run.node;
      const where = `${CONFIG.night.types[node.type].label} · ${hhmm(node.hour)}`;
      return {
        ...base,
        eyebrow: 'Unfinished',
        tone: 'tint',
        corner: isSiege(k) ? null : pipsChip(c, k),
        line: waiting.midBoard
          ? `Paused on board ${c.run.depth + 1} of ${c.run.length} · ${where}`
          : `Board ${c.run.depth + 1} of ${c.run.length} cleared · ${where}`,
        fact: `Score ${num(waiting.score)} · ${waiting.lives} ${waiting.lives === 1 ? 'life' : 'lives'}`,
      };
    }
    const face = { ...base, eyebrow: shapeOf(k), line: def.rule };
    if (placeOpen(c.profile, k)) {
      return {
        ...face,
        corner: isNew(c, k) ? chip('New', 'tint') : isSiege(k) ? chip('Daily') : pipsChip(c, k),
        ...footOf(c, k, k === place ? tier : chosenTier(c.profile, k)),
      };
    }
    // a place behind the chain still has its page, which says what opens
    // it; one the purchase opens is a sheet away
    return entitled(c.profile, k)
      ? { ...face, corner: lockChip('Locked'), fact: wayIn(k).text, shut: true }
      : { ...face, corner: lockChip('Full game'), fact: IN_FULL_GAME, shut: true, onTap: () => c.shell.push(() => unlockSheet(c)), label: `${def.name} is in the full game` };
  };
  const placeSlot = (k: SceneKind): Slot => ({ place: k, name: CONFIG.scenes[k].name, card: poster(posterOf(k)) });
  /** …and one for the places still to be built, so the deck says how far the
   *  map goes rather than ending at what exists today — ONE card, not a card
   *  each: three dark cards at the end of a deck are three swipes of nothing */
  const comingSlot = (): Slot => {
    const coming = CONFIG.night.coming;
    const first = coming[0];
    return {
      place: null,
      name: 'Still to come',
      card: poster({
        art: null,
        eyebrow: 'Coming soon',
        title: 'Still to come',
        middle: el('ol', 'tn-coming', ...coming.map((p) => el('li', 'tn-coming__row',
          el('div', { class: 'tn-coming__name t-title-3', text: p.name }),
          el('div', { class: 'tn-coming__rule t-footnote', text: p.rule }),
        ))),
        fact: c.profile.full && first ? `Beat ${first.after} to open ${first.name}.` : `${IN_FULL_GAME}.`,
        empty: true,
      }),
    };
  };

  const slots: Slot[] = waiting
    ? [placeSlot(place)]
    : [...placeOrder().map(placeSlot), ...(CONFIG.night.coming.length ? [comingSlot()] : [])];
  const start = Math.max(0, slots.findIndex((s) => s.place === place));
  // THE LODGE'S DAY, asked for whenever it is not already known (a run sent
  // or a name changed drops it) and the Lodge's card is one that can be
  // chosen — today's, and once the player has run it yesterday's too, which
  // the card says before they are on today's. The card rewrites its foot
  // when the server answers, never redrawing the page
  const lodge = slots.find((s) => s.place && isSiege(s.place) && placeOpen(c.profile, s.place) && !(waiting && s.place === place));
  if (c.standings.on && lodge?.place) {
    const k = lodge.place;
    const today = dayIndex();
    const days = played(c, k) ? [today, today - 1] : [today];
    const asks = days.filter((d) => !c.standings.cached(d)).map((d) => c.standings.day(d));
    if (asks.length) void Promise.all(asks).then(() => lodge.card.update(footOf(c, k, 'easy')));
  }
  /** the card that came to rest in the middle */
  let at = start;

  // ── the dock ───────────────────────────────────────────────────────────
  // Three rows of fixed height — a control, a sentence, the action — so a
  // card that has no control still puts its button where Play is
  const ctl = el('div', 'tn-dock__ctl');
  const note = el('p', 'tn-dock__note t-footnote');
  const acts = el('div', 'tn-dock__acts');
  const dock = el('div', 'tn-dock', ctl, note, acts);

  /** the difficulty, with the ones not open greyed — and only shown, with
   *  no `onPick`, while a night waits */
  const tierPicker = (disabled: number[], onPick?: (i: number) => void): HTMLElement => segmented({
    labels: TIER_NAMES,
    selected: Math.max(0, TIERS.indexOf(tier)),
    disabled,
    ...(onPick ? { onPick } : {}),
  });
  const chooseTier = (t: Tier): void => {
    tier = t;
    choose(place, t);
    drawNote(place);
    slots[at].card.update(footOf(c, place, t));
  };
  const play = (): HTMLElement => button({
    text: 'Play', style: 'filled', role: 'primary', onTap: () => { flush(); c.onPlay(); },
  });

  function drawDock(k: SceneKind | null): void {
    if (waiting) {
      const siege = isSiege(place);
      fill(ctl, siege ? todaysKit() : tierPicker(TIERS.map((_, i) => i)));
      note.textContent = 'Finish the night under way, or give it up, before choosing another.';
      fill(acts,
        button({ text: 'Continue', style: 'filled', role: 'primary', onTap: c.onContinue }),
        button({ text: siege ? END_RUN : 'Give up the night', style: 'destructive', onTap: c.onGiveUp }),
      );
      return;
    }
    if (!k) {
      fill(ctl);
      note.textContent = 'More places are on the way.';
      fill(acts, button({ text: 'Coming soon', style: 'gray', disabled: true }));
      return;
    }
    const name = CONFIG.scenes[k].name;
    if (!placeOpen(c.profile, k)) {
      fill(ctl);
      if (!entitled(c.profile, k)) {
        note.textContent = `${name} is in the full game, with every difficulty and the whole collection.`;
        fill(acts, button({ text: 'Unlock the full game', style: 'tinted', onTap: () => c.shell.push(() => unlockSheet(c)) }));
        return;
      }
      const way = wayIn(k);
      note.textContent = `${way.text} ${name}.`;
      const i = slots.findIndex((s) => s.place === way.after);
      fill(acts, i >= 0 && way.after
        ? button({ text: `Go to ${CONFIG.scenes[way.after].name}`, style: 'tinted', onTap: () => d.go(i) })
        : button({ text: 'Locked', style: 'gray', disabled: true }));
      return;
    }
    if (isSiege(k)) {
      fill(ctl, todaysKit());
      note.textContent = KIT_NOTE;
      fill(acts, play());
      return;
    }
    fill(ctl, tierPicker(
      TIERS.map((_, i) => i).filter((i) => !tierOpen(c.profile, k, TIERS[i])),
      (i) => chooseTier(TIERS[i]),
    ));
    drawNote(k);
    fill(acts, play());
  }

  /** THE NOTE UNDER THE DIFFICULTY: its sentence — or on Hard, once Hard is
   *  beaten here, THE DREAD (2026-09-24): the rung asked for, what it adds,
   *  and a stepper, in the note's own row so Play never moves */
  function drawNote(k: SceneKind): void {
    const open = tier === 'hard' ? dreadOpen(c.profile, k) : 0;
    if (open === 0) { note.classList.remove('tn-dock__note--dread'); note.textContent = tierNote(c, k, tier); return; }
    const n = Math.min(c.profile.dreadPick, open);
    note.classList.add('tn-dock__note--dread');
    fill(note,
      el('span', 'tn-dread__text',
        el('span', { class: 'tn-dread__name t-footnote-sb', text: n > 0 ? `Dread ${n}` : 'No Dread' }),
        el('span', { class: 'tn-dread__line t-footnote', text: n > 0 ? dreadLine(n) : `${open === 1 ? 'A rung' : `${open} rungs`} open past Hard. Each pays more.` }),
      ),
      stepper({ value: n, max: open, label: 'rungs of Dread', onStep: (v) => { c.onDread(k, v); drawNote(k); } }),
    );
  }

  // ── under the dock ─────────────────────────────────────────────────────
  // TODAY'S DAILIES under every card — except the Lodge, whose day is its
  // standings: under its card stands YESTERDAY'S, final (`yesterdaySection`
  // says why). Each is built the first time it is wanted and kept, so a
  // swipe back and forth moves nodes rather than drawing them again. THE
  // PAGE NEVER GETS SHORTER as the deck is swiped: a shorter section under a
  // page scrolled down would clamp the scroll and jump the deck under the
  // thumb, so the space keeps the tallest height it has held
  const dailies = c.profile.full ? todaySection(c, true) : [];
  let yesterday: (Node | null)[] | null = null;
  const below = el('div', 'bt-part');
  let tallest = 0;
  function drawBelow(k: SceneKind | null): void {
    const lodgeDay = k !== null && isSiege(k) && placeOpen(c.profile, k) && c.standings.on && !waiting;
    const kids = lodgeDay ? (yesterday ??= yesterdaySection(c, 'tonight')) : dailies;
    if (below.isConnected) {
      tallest = Math.max(tallest, below.offsetHeight);
      below.style.minHeight = `${tallest}px`;
    }
    fill(below, ...kids);
  }

  // ── the deck ───────────────────────────────────────────────────────────
  const d = deck({
    cards: slots.map((s) => s.card.el),
    names: slots.map((s) => s.name),
    start,
    label: 'Places',
    still: waiting !== null,
    onSettle(i) {
      at = i;
      const k = slots[i].place;
      // A CARD AT REST IS THE CHOICE, if it can be played: the board behind
      // the page is re-dressed for it and the page stays exactly where it
      // is. A shut card is looked at, never chosen — Play stays the last
      // open place's, and the dock says how to open this one.
      if (k && k !== place && placeOpen(c.profile, k)) {
        place = k;
        tier = chosenTier(c.profile, k);
        choose(place, tier);
        slots[i].card.update(footOf(c, place, tier));
      }
      drawDock(k);
      drawBelow(k);
    },
  });
  drawDock(slots[start].place);
  drawBelow(slots[start].place);

  // A PLACE JUST OPENED is brought into the middle once, a moment after the
  // page arrives: the dawn that opened it said so, and this is where it is
  if (reveal) {
    const i = slots.findIndex((s) => s.place === reveal);
    if (i >= 0 && i !== start) window.setTimeout(() => { if (d.el.isConnected) d.go(i); }, REVEAL_MS);
  }

  return betweenPage(c, { id: 'tonight', title: 'Tonight' },
    el('div', 'tn', d.el, dock),
    // TODAY: the day's three contracts, where the home page still pulls —
    // toward something new tomorrow (the full game's; the free side has
    // none) — or the Lodge's yesterday
    below,
  );
}

/** Tonight as a Page, for the trail of a page pushed over it */
export const tonightPage: Page = (c) => tonight(c);
