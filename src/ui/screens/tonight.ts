// W2 Tonight — the level select, as a deck (docs/screens/tonight.md). The card
// at rest in the middle is the choice, re-dressing the board behind the page
// without a redraw (`onChoose`). The dock's rows are fixed height, so Play
// never moves. With a night waiting, the deck is that night's one card.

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
 *  middle, so the move reads as the game showing you something */
const REVEAL_MS = 650;

const TIER_NAMES = TIERS.map((t) => CONFIG.difficulty[t].name);

interface Slot {
  place: SceneKind | null;
  name: string;
  card: Poster;
}

/** a night's shape in an eyebrow's width: so many boards between these hours */
function shapeOf(place: SceneKind): string {
  if (isSiege(place)) return 'Endless';
  const { from, span } = clockOf(place);
  const n = lengthOf(place);
  return `${n} ${n === 1 ? 'board' : 'boards'} · ${hhmm(from)}–${hhmm((from + span) % 24)}`;
}

function lockChip(text: string): HTMLElement {
  return chip(text, 'neutral', icon('lock', 'k-chip__glyph'));
}

function pipsChip(c: Between, place: SceneKind): HTMLElement {
  const pips = chip('', 'neutral', tierPips(c.profile, place));
  pips.classList.add('tn-pips');
  return pips;
}

/** a place open and never played, once the player has played anything at all
 *  (on a first launch everything is new). Derived, never stored. */
function isNew(c: Between, place: SceneKind): boolean {
  return placeOpen(c.profile, place) && c.profile.stats.nights > 0 && c.profile.stats.places[place].nights === 0;
}

/** the line under a card: the best at the difficulty, and whether it is
 *  beaten — beaten outranks a score, so it never contradicts the pips */
function factOf(c: Between, place: SceneKind, tier: Tier): { fact: string; factTone: PosterTone } {
  if (isSiege(place)) {
    const best = bestOf(c.profile, place, tier);
    const today = c.profile.siege.day === dayIndex() ? c.profile.siege : null;
    // your place on the day, when the standings have said it: the server's
    // best and rank, never the local best beside it
    const day = c.standings.cached(dayIndex());
    if (day?.you) return { fact: `Best today ${num(day.you.score)} · #${num(day.you.rank)} of ${num(day.total)}`, factTone: day.you.rank <= 3 ? 'gold' : 'plain' };
    if (today && today.best > 0) return { fact: `Best today ${num(today.best)} · wave ${today.wave + 1}`, factTone: 'plain' };
    // …and before you have played, the day itself
    if (day && day.total > 0 && day.top.length) return { fact: `${num(day.total)} on today’s standings · top ${num(day.top[0].score)}`, factTone: 'plain' };
    return { fact: best > 0 ? `Best ever ${num(best)} · not yet played today` : 'Not yet played', factTone: 'plain' };
  }
  const t = CONFIG.difficulty[tier].name;
  const best = bestOf(c.profile, place, tier);
  if (beaten(c.profile, place, tier)) return { fact: best > 0 ? `Beaten on ${t} · best ${num(best)}` : `Beaten on ${t}`, factTone: 'gold' };
  return { fact: best > 0 ? `${t} · best ${num(best)}` : `${t} · not yet beaten`, factTone: 'plain' };
}

/** the Lodge's card keeps its sentence until the player has run it, then
 *  gives way to the day's standings */
const played = (c: Between, place: SceneKind): boolean => c.profile.stats.places[place].nights > 0;

/** the whole foot of a playable card, through which every rewrite goes, so the
 *  old fact never comes back over the standings */
function footOf(c: Between, place: SceneKind, tier: Tier): PosterFoot {
  const face = isSiege(place) && played(c, place) ? lodgeFace(c) : null;
  return face ?? { line: fallenLine(c, place) ?? CONFIG.scenes[place].rule, ranks: undefined, ...factOf(c, place, tier) };
}

/** what the first `n` rungs of Dread add: the newest rung's words, and a count */
function dreadLine(n: number): string {
  const top = CONFIG.dread.rungs[n - 1];
  return n > 1 ? `${top.line} On top of ${n - 1} more.` : top.line;
}

/** your fallen is here, said where the place's rule was */
function fallenLine(c: Between, place: SceneKind): string | null {
  const f = c.profile.fallen;
  if (!f || f.place !== place) return null;
  const what = [f.paddle !== 'hands' ? CONFIG.paddles[f.paddle].name : '', packLine(f.balls), f.scrap > 0 ? `${num(f.scrap)} scrap` : ''].filter(Boolean).join(', ');
  return `Your fallen ${bareName(CONFIG.survivors[f.survivor].name)} walks board ${f.depth + 1} with ${what}.`;
}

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

/** today's kit, on one row the height of the Segmented it stands in for */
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
  // The run is the choice, so read it and not the profile (they can disagree,
  // under `?place=`); after this the screen keeps its own, since a card at
  // rest changes the run without a redraw.
  let place = c.run.place;
  let tier = c.run.tier;
  const waiting = c.suspended;
  const reveal = waiting ? null : c.takeReveal();

  // The board follows a beat behind: the dock is drawn and painted first, and
  // the board re-dressed on the task after the next frame. A second card at
  // rest replaces the pending choice, and anything that reads the run first
  // (Play, the card's page) lands it.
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
    // the page knows its trail, so a contract taken there redraws this tab too
    const o: PlacePageOpts = { back: 'Tonight', tab: 'tonight', from: 'tonight', stack: stackOf([tonightPage, (c2) => placePage(c2, k, o)]) };
    c.shell.push(() => placePage(c, k, o));
  };

  // ── the cards ──────────────────────────────────────────────────────────
  /** a place's card: the night waiting there, a place still shut, or one to
   *  play. Every one opens its page. */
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
    // a place behind the chain has its page; one the purchase opens, a sheet
    return entitled(c.profile, k)
      ? { ...face, corner: lockChip('Locked'), fact: wayIn(k).text, shut: true }
      : { ...face, corner: lockChip('Full game'), fact: IN_FULL_GAME, shut: true, onTap: () => c.shell.push(() => unlockSheet(c)), label: `${def.name} is in the full game` };
  };
  const placeSlot = (k: SceneKind): Slot => ({ place: k, name: CONFIG.scenes[k].name, card: poster(posterOf(k)) });
  /** …and one card for the places still to be built, not one each */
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
  // the Lodge's day, asked for whenever it is not known and the card can be
  // chosen; the card rewrites its foot when the server answers
  const lodge = slots.find((s) => s.place && isSiege(s.place) && placeOpen(c.profile, s.place) && !(waiting && s.place === place));
  if (c.standings.on && lodge?.place) {
    const k = lodge.place;
    const today = dayIndex();
    const days = played(c, k) ? [today, today - 1] : [today];
    const asks = days.filter((d) => !c.standings.cached(d)).map((d) => c.standings.day(d));
    if (asks.length) void Promise.all(asks).then(() => lodge.card.update(footOf(c, k, 'easy')));
  }
  let at = start;

  // ── the dock ───────────────────────────────────────────────────────────
  // three rows of fixed height, so a card with no control still puts its
  // button where Play is
  const ctl = el('div', 'tn-dock__ctl');
  const note = el('p', 'tn-dock__note t-footnote');
  const acts = el('div', 'tn-dock__acts');
  const dock = el('div', 'tn-dock', ctl, note, acts);

  /** the difficulty, the shut ones greyed; shown only, with no `onPick`,
   *  while a night waits */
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

  /** the note under the difficulty: its sentence, or on Hard once beaten here
   *  the Dread stepper — in the note's own row, so Play never moves */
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
  // Today's dailies under every card, but under the Lodge its standings from
  // yesterday. Each built once and kept. The space never gets shorter as the
  // deck is swiped, or a scrolled page would clamp and jump under the thumb.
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
      // a card at rest is the choice, if it can be played; a shut card is
      // looked at, never chosen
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

  // a place just opened is brought into the middle once, a moment after arrival
  if (reveal) {
    const i = slots.findIndex((s) => s.place === reveal);
    if (i >= 0 && i !== start) window.setTimeout(() => { if (d.el.isConnected) d.go(i); }, REVEAL_MS);
  }

  return betweenPage(c, { id: 'tonight', title: 'Tonight' },
    el('div', 'tn', d.el, dock),
    below,
  );
}

export const tonightPage: Page = (c) => tonight(c);
