// W2 · TONIGHT — THE LEVEL SELECT, AS A DECK (2026-09-23; docs/ui.md).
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
// they were.
//
// ONE RUN AT A TIME: with a night waiting, the deck is that night's one
// card, still, and the dock is Continue and Give up. Nothing else can be
// chosen until it is finished, and the dock says so.

import { CONFIG, TIERS, type SceneKind, type Tier } from '../../config.ts';
import { beaten, bestOf, chosenTier, entitled, placeOpen, placeOrder, tierOpen, tierWayIn } from '../../meta/profile.ts';
import { clockOf, isSiege, lengthOf } from '../../meta/night.ts';
import { dayIndex } from '../../meta/daily.ts';
import { dailyKit, type Kit } from '../../meta/kit.ts';
import { portrait } from '../art.ts';
import { el, fill } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { icon } from '../icon.ts';
import { button, chip, deck, poster, segmented, type Poster, type PosterTone } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { todaySection } from './contracts.ts';
import { IN_FULL_GAME, unlockSheet } from './fullgame.ts';
import { KIT_NOTE, ballArt, paddleArt, survivorArt } from './loadout.ts';
import { placePage, type PlacePageOpts } from './place.ts';
import { END_RUN } from './run.ts';
import { betweenPage, stackOf, tierPips, type Between, type Page } from './between-shell.ts';
import './tonight.css';

/** how long the page sits still before a place just opened slides into the
 *  middle — long enough to see the deck arrive as it was, so the move reads
 *  as the game showing you something rather than the page jumping */
const REVEAL_MS = 650;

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

/** a chip on a picture with a glyph leading it — the kit's chip is text */
function glyphChip(text: string): HTMLElement {
  return el('span', 'k-chip k-chip--neutral t-caption tn-chip', icon('lock', 'tn-chip__glyph'), text);
}

/** the three difficulties' pips, on a chip so they read over a lamp */
function pipsChip(c: Between, place: SceneKind): HTMLElement {
  return el('span', 'k-chip k-chip--neutral tn-pips', tierPips(c.profile, place));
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
    if (today && today.best > 0) return { fact: `Best today ${num(today.best)} · wave ${today.wave + 1}`, factTone: 'plain' };
    return { fact: best > 0 ? `Best ever ${num(best)} · not yet played today` : 'Not yet played', factTone: 'plain' };
  }
  const t = CONFIG.difficulty[tier].name;
  const best = bestOf(c.profile, place, tier);
  if (beaten(c.profile, place, tier)) return { fact: best > 0 ? `Beaten on ${t} · best ${num(best)}` : `Beaten on ${t}`, factTone: 'gold' };
  return { fact: best > 0 ? `${t} · best ${num(best)}` : `${t} · not yet beaten`, factTone: 'plain' };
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
function kitStrip(kit: Kit): HTMLElement {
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
  const placeSlot = (k: SceneKind): Slot => {
    const def = CONFIG.scenes[k];
    const open = placeOpen(c.profile, k);
    const mine = entitled(c.profile, k);
    const t = k === place ? tier : chosenTier(c.profile, k);
    if (waiting && k === place) {
      const node = c.run.node;
      const where = `${CONFIG.night.types[node.type].label} · ${hhmm(node.hour)}`;
      return {
        place: k,
        name: def.name,
        card: poster({
          art: portrait('places', k),
          eyebrow: 'Unfinished',
          tone: 'tint',
          title: def.name,
          corner: isSiege(k) ? null : pipsChip(c, k),
          line: waiting.midBoard
            ? `Paused on board ${c.run.depth + 1} of ${c.run.length} · ${where}`
            : `Board ${c.run.depth + 1} of ${c.run.length} cleared · ${where}`,
          fact: `Score ${num(waiting.score)} · ${waiting.lives} ${waiting.lives === 1 ? 'life' : 'lives'}`,
          onTap: () => about(k),
          label: `About ${def.name}`,
        }),
      };
    }
    if (!open) {
      const way = mine ? wayIn(k).text : IN_FULL_GAME;
      return {
        place: k,
        name: def.name,
        card: poster({
          art: portrait('places', k),
          eyebrow: shapeOf(k),
          title: def.name,
          corner: glyphChip(mine ? 'Locked' : 'Full game'),
          line: def.rule,
          fact: way,
          shut: true,
          // a place the purchase opens is a sheet away; one behind the chain
          // still has its page, which says what opens it
          onTap: mine ? () => about(k) : () => c.shell.push(() => unlockSheet(c)),
          label: mine ? `About ${def.name}` : `${def.name} is in the full game`,
        }),
      };
    }
    return {
      place: k,
      name: def.name,
      card: poster({
        art: portrait('places', k),
        eyebrow: shapeOf(k),
        title: def.name,
        corner: isNew(c, k) ? chip('New', 'tint') : isSiege(k) ? chip('Daily') : pipsChip(c, k),
        line: def.rule,
        ...factOf(c, k, t),
        onTap: () => about(k),
        label: `About ${def.name}`,
      }),
    };
  };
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

  // ── the dock ───────────────────────────────────────────────────────────
  // Three rows of fixed height — a control, a sentence, the action — so a
  // card that has no control still puts its button where Play is
  const ctl = el('div', 'tn-dock__ctl');
  const note = el('p', 'tn-dock__note t-footnote');
  const acts = el('div', 'tn-dock__acts');
  const dock = el('div', 'tn-dock', ctl, note, acts);

  const chooseTier = (t: Tier): void => {
    tier = t;
    choose(place, t);
    note.textContent = tierNote(c, place, t);
    slots[at].card.update(factOf(c, place, t));
  };
  const play = (): HTMLElement => button({
    text: 'Play', style: 'filled', role: 'primary', onTap: () => { flush(); c.onPlay(); },
  });

  function drawDock(slot: Slot): void {
    const k = slot.place;
    if (waiting) {
      fill(ctl, isSiege(place)
        ? kitStrip(dailyKit(dayIndex()))
        : segmented({ labels: TIERS.map((x) => CONFIG.difficulty[x].name), selected: TIERS.indexOf(tier), disabled: TIERS.map((_, i) => i) }));
      note.textContent = 'Finish the night under way, or give it up, before choosing another.';
      fill(acts,
        button({ text: 'Continue', style: 'filled', role: 'primary', onTap: c.onContinue }),
        button({ text: c.run.siege ? END_RUN : 'Give up the night', style: 'destructive', onTap: c.onGiveUp }),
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
      fill(ctl, kitStrip(dailyKit(dayIndex())));
      note.textContent = KIT_NOTE;
      fill(acts, play());
      return;
    }
    fill(ctl, segmented({
      labels: TIERS.map((x) => CONFIG.difficulty[x].name),
      selected: Math.max(0, TIERS.indexOf(tier)),
      disabled: TIERS.map((_, i) => i).filter((i) => !tierOpen(c.profile, k, TIERS[i])),
      onPick: (i) => chooseTier(TIERS[i]),
    }));
    note.textContent = tierNote(c, k, tier);
    fill(acts, play());
  }

  // ── the deck ───────────────────────────────────────────────────────────
  let at = start;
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
        slots[i].card.update(factOf(c, place, tier));
      }
      drawDock(slots[i]);
    },
  });
  drawDock(slots[start]);

  // A PLACE JUST OPENED is brought into the middle once, a moment after the
  // page arrives: the dawn that opened it said so, and this is where it is
  if (reveal) {
    const i = slots.findIndex((s) => s.place === reveal);
    if (i >= 0 && i !== start) window.setTimeout(() => { if (d.el.isConnected) d.go(i); }, REVEAL_MS);
  }

  return betweenPage(c, { id: 'tonight', title: 'Tonight' },
    el('div', 'tn', d.el, dock),
    // TODAY: the day's three contracts, where the home page still pulls —
    // toward something new tomorrow. The full game's; the free side has none
    ...(c.profile.full ? todaySection(c, true) : []),
  );
}

/** Tonight as a Page, for the trail of a page pushed over it */
export const tonightPage: Page = (c) => tonight(c);
