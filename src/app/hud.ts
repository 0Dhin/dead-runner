// The in-play HUD: the MARGIN. Score top-left, the hour centred, lives
// top-right as three thin marks, a hairline of the board's progress across
// the top edge — and the one line of transient text over the stage. Reads
// the sim once per frame and only touches the DOM when a value changed;
// layout is not free on a phone.
//
// THE PADDLE IS THE HUD (docs/ui.md). Everything that changes DURING a rally
// — the shield, the blast charges, a drop state — is drawn on the paddle
// (`render/paddle.ts`), where the eyes already are. What is left up here is
// what you only check between rallies, and it DIMS while a ball is in flight
// and comes back the instant one is not: lost, caught, a board opening. The
// information is scheduled, not deleted — out over ~120 ms on the serve, in
// over ~180 ms on the catch, and the real-time harness (`scripts/smoke.mjs`)
// is what proves the fade, because a still cannot.
//
// What came OFF, and why. The best score: a second number competing with the
// live one, and nothing you do responds to it — the dawn screen is where
// comparing is the point. The board's title: read once, so it is a card in
// the rail now. "N left": the horde is on screen, and the hairline says
// what it cannot. The pierce and blast chips: the ball's glow and the
// paddle's notches ARE the readout, and a chip was a second copy of it. The
// emoji hearts: they render differently on every device and read cheap
// beside a diorama that was art-directed.
//
// THE RAIL, 2026-09-20. All of the above was true of the MARGIN and none of
// it was being applied to the transient line, which sat at 38 % of the
// screen's height in 26px letterspaced caps — across the lane, at the exact
// height the ball and the horde are, and at full opacity while the margin
// dimmed around it. It was also ONE SLOT, newest wins: measured over every
// level of both places, a hard board raises 8 to 13 cards and 25–39 % of
// them landed on a card that had not finished being read. And a card with a
// special's sentence in it ran off both edges, because the line was
// `white-space: nowrap` to stop a board's NAME wrapping and nobody revisited
// it when a whole sentence started arriving.
//
// So: a rail of small cards under the margin, three deep, ranked — the
// lowest rank is what goes when a fourth arrives, never the newest — and a
// repeat of the same card bumps a count rather than taking a second slot,
// because breaches come in bursts. THE RAIL DOES NOT DIM IN FLIGHT and the
// margin still does, which is the same rule rather than an exception to it:
// the margin is REFERENCE, checked between rallies; a card is an EVENT, and
// an event you cannot read during the rally it happened in is not worth
// drawing. It is quiet enough (11px at the top edge) not to need the dimming
// the old line did.
//
// WHAT NO LONGER GETS A CARD: the three drop labels, because the shield's
// rim takes the drop's colour and the bearer carries the canisters — the
// same argument that took the chips off the margin, applied to the text that
// replaced them. And "BALL LOST" and "BREACH −1 LIFE" were two wordings of
// one event from two code paths (`loseLife` fires for both); they are one
// `Life lost` card now, so a life is announced the same way however it went.
//
// The SCREENS are not here. They live on the shell (`ui/shell.ts`); this file
// owns only what sits over the board while it is being played. There is no
// pause button: the top edge is the gesture (`CONFIG.input.topEdge`).

import { CONFIG } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { el } from '../ui/el.ts';
import { hhmm } from '../ui/format.ts';

export interface Hud {
  /** per frame. `hour` is the sky's clock, which is the scenery's to know */
  update(sim: Sim, dtMs: number, hour: number): void;
  /** the board's name, said once as the board is revealed — a card, never a
   *  title. The night is the RUN's to know (`meta/run.ts`), so it is told.
   *  On arriving somewhere new the place is named under it, on the same card:
   *  two cards in a row were one card nobody read. The NAME leads and the
   *  place, the special and the watch sit under it — it was the other way
   *  round until 2026-09-20, which set a whole sentence as the headline. */
  board(text: string, sub?: string): void;
  consume(sim: Sim): void;
  /** …and anything else worth a line for a moment (the dev keys use it) */
  toast(text: string): void;
  /** WHO HOLDS THE SHIELD, under the hour, on a Relief night: the unit,
   *  you, or the unit standing down for a board it has not held. `null`
   *  on any other night. */
  watch(text: string | null): void;
}

/** lives marks built once; a Stitched perk can take a run one past the sheet */
const MARKS = CONFIG.run.lives + 2;

/** A CARD: one event, one line, and a colour that says which kind of thing
 *  it was. `rank` is what survives a crowded moment — the rail is three deep
 *  and a hard board can raise a fourth while three are up, so the LOWEST rank
 *  goes and never the newest. `key` is what a repeat coalesces on. */
type Tone = 'danger' | 'state' | 'info';
interface Card {
  key: string;
  text: string;
  sub: string;
  tone: Tone;
  rank: number;
  /** ms on screen; a repeat refreshes it */
  until: number;
  count: number;
  node: HTMLElement;
}
/** how deep the rail goes. Three is what fits under the margin on the
 *  shortest phone without reaching the lane. */
const RAIL = 3;

export function createHud(): Hud {
  const score = el('div', { class: 'hud__score', text: '0' });
  const hour = el('div', { class: 'hud__hour' });
  const watch = el('div', { class: 'hud__watch', hidden: true });
  const marks = Array.from({ length: MARKS }, () => el('i'));
  const lives = el('div', { class: 'hud__lives', 'aria-label': 'lives' }, ...marks);
  const bar = el('i');
  const progress = el('div', { class: 'hud__progress', 'aria-hidden': true }, bar);
  const margin = el('div', 'hud__margin',
    el('div', 'hud__col hud__col--left', score),
    el('div', 'hud__col hud__col--centre', hour, watch),
    el('div', 'hud__col hud__col--right', lives),
  );
  const rail = el('div', { class: 'rail', 'aria-live': 'polite' });
  const hud = el('div', { class: 'hud', id: 'hud' }, progress, margin, rail);
  document.body.append(hud);

  const last = { score: -1, hour: '', lives: -1, max: -1, left: -1, flight: false, watch: null as string | null };
  /** oldest first, which is the order they are read in */
  const cards: Card[] = [];
  let now = 0;

  /** ONE CARD PER EVENT, and a node per card — this is the one place in the
   *  HUD that builds DOM rather than updating handles it kept. It is worth
   *  it: a stack whose members are reused has to rewrite a card's text when
   *  the one above it expires, which reads as a glitch, and the browser
   *  reflowing three elements a handful of times a board is nothing beside a
   *  horde being posed. */
  function say(key: string, text: string, ms: number, tone: Tone = 'info', rank = 5, sub = '', wide = false): void {
    // A REPEAT BUMPS A COUNT rather than taking a second slot: breaches come
    // in bursts (a lost board puts twelve through the line), and three cards
    // all saying the same thing is the noise this rail exists to stop.
    const same = cards.find((c) => c.key === key);
    if (same) {
      same.count++;
      same.until = now + ms;
      same.node.querySelector('.rail__text')!.textContent = `${same.text} ×${same.count}`;
      return;
    }
    if (cards.length >= RAIL) {
      // the lowest rank goes, oldest first among equals — never the newest,
      // which is the thing that just happened
      let worst = 0;
      for (let i = 1; i < cards.length; i++) if (cards[i].rank > cards[worst].rank) worst = i;
      drop(cards[worst]);
    }
    const node = el('div', `rail__card rail__card--${tone}${wide ? ' rail__card--wide' : ''}`,
      el('i', 'rail__dot'),
      el('span', { class: 'rail__text', text }),
      sub ? el('span', { class: 'rail__sub', text: sub }) : null,
    );
    rail.append(node);
    // one frame on the entry state, so the transition has somewhere to come
    // from — a node appended already in its final state does not animate
    requestAnimationFrame(() => node.classList.add('rail__card--on'));
    cards.push({ key, text, sub, tone, rank, until: now + ms, count: 1, node });
  }

  function drop(c: Card): void {
    const i = cards.indexOf(c);
    if (i < 0) return;
    cards.splice(i, 1);
    c.node.classList.remove('rail__card--on');
    // long enough for the fade in the stylesheet; `remove` is safe twice
    setTimeout(() => c.node.remove(), 200);
  }

  function update(sim: Sim, dtMs: number, clock: number): void {
    now += dtMs;
    if (sim.score !== last.score) { last.score = sim.score; score.textContent = String(sim.score); }
    const hh = hhmm(clock);
    if (hh !== last.hour) { last.hour = hh; hour.textContent = hh; }
    const max = Math.max(CONFIG.run.lives, sim.lives);
    if (sim.lives !== last.lives || max !== last.max) {
      last.lives = sim.lives;
      last.max = max;
      for (let i = 0; i < marks.length; i++) {
        marks[i].hidden = i >= max;
        marks[i].classList.toggle('on', i < sim.lives);
      }
    }
    // the hairline: what is still to come, walking in or on the board, over
    // what the board opened with. It empties as bodies are put down
    const left = sim.total > 0 ? sim.remaining() / sim.total : 0;
    const pct = Math.round(left * 100);
    if (pct !== last.left) { last.left = pct; bar.style.width = `${pct}%`; }
    const flight = sim.inFlight();
    if (flight !== last.flight) { last.flight = flight; hud.classList.toggle('hud--flight', flight); }

    for (let i = cards.length - 1; i >= 0; i--) if (now > cards[i].until) drop(cards[i]);
  }

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        // A PIP, NOT A LIFE. At zero pips a breach spends a life instead and
        // `loseLife` emits below, so this stays quiet there rather than
        // putting two cards up for one moment.
        case 'breach': if (e.value > 0) say('breach', 'Shield breached', 1400, 'danger', 2); break;
        // …and the life is ONE card whichever way it went — the last ball
        // down, or a body through at no pips
        case 'lifeLost': say('life', 'Life lost', 1800, 'danger', 1); break;
        case 'pierceEnd': say('pierce', 'Pierce over', 900, 'info', 5); break;
        // the Keeper's save, said the moment it lands — the one event on
        // the shield worth a word, because it is the one you did not expect
        case 'dive': say('dive', 'Save', 1100, 'state', 3); break;
        // a drop caught says itself: the shield's rim takes its colour and
        // the bearer's back carries the canisters (see the head of this file)
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    // THE NAME LEADS. It was `say(sub, …, text)` until 2026-09-20 — the
    // place, the special and the watch as the headline and the board's own
    // name beneath, which is backwards and, with a special's sentence in it,
    // unreadable. It is the rail's WIDE card: two lines, wrapping, and long
    // enough to read because nothing is in flight when a board opens.
    // WIDE whether or not there is a sub: the second and later boards of a
    // place have nothing to add under the name, and they are still the card
    // you read rather than glance at
    board: (text, sub) => say('board', text, 2600, 'info', 4, sub ?? '', true),
    toast: (text) => say(`toast:${text}`, text, 1600, 'info', 5),
    watch(text) {
      if (text === last.watch) return;
      last.watch = text;
      watch.hidden = text === null;
      watch.textContent = text ?? '';
    },
  };
}
