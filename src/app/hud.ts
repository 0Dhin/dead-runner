// The in-play HUD, in three parts. The MARGIN across the top: score, the
// hour, a hairline of the board's progress. The RAIL under it: every
// transient card. The TRAY along the bottom: what you HOLD — lives, shield
// pips, and what you are carrying. Reads the sim once per frame and only
// touches the DOM when a value changed; layout is not free on a phone.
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
// …AND THE TRAY IS THAT RULE FOLLOWED, NOT BROKEN (2026-09-20). What is
// DRAWN ON the bearer stays his — the rim's colour, the sag at no pips, the
// canisters on his back as objects. What moved down here is the COUNTING,
// because a count has to be READ and the bearer is a poor place to read one
// from: measured at 3× on a phone, a rim pip is 20 × 4 CSS px and a canister
// 3 × 7, on a target that slides across the lane and leans as you drag it.
// The lives came off the margin in the same change — they were 2 × 11 px
// marks at 30 % opacity mid-rally, which is exactly when a life goes — so
// every fact has ONE home and the tray echoes nothing.
//
// It lives in the APRON, the strip below the breach line: 50 CSS px on the
// shortest phone, 68 on a desktop, and the only band on screen that is never
// played in. The thumb does cross it — the whole canvas below the top edge
// is the drag — which is why it is `pointer-events: none` and why the things
// there are the ones you check BETWEEN rallies rather than during one.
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

import { CONFIG, type DropKind } from '../config.ts';
import { icon, type IconName } from '../ui/icon.ts';
import type { Sim } from '../sim/sim.ts';
import { el } from '../ui/el.ts';
import { hhmm, num } from '../ui/format.ts';
import { clamp } from '../math.ts';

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
  /** WHO HOLDS THE SHIELD on a Relief night, as the tray's own glyph: lit
   *  while the unit drives, dim while you do, absent on any other night.
   *  It was a LINE UNDER THE HOUR in three wordings; the live question is
   *  only ever "is it driving right now", and WHY it is not — you took the
   *  shield, or it stands down on a level it has not held — is said in
   *  words by the board's opening card and the handover card, which is
   *  where a reason belongs. */
  watch(state: 'holds' | 'yours' | null): void;
}

/** lives marks built once: the sheet's lives plus every life a perk can
 *  add over a night — derived off the table, because a Stitched and a
 *  Lifeline in one night is six and a fixed five drew no sixth heart */
const MARKS = CONFIG.run.lives + Object.values(CONFIG.perks).reduce((s, p) => s + (p.once?.lives ?? 0), 0);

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
/** the widest active any paddle row carries, so the glyphs are built once */
const ACTIVE_MAX = Math.max(0, ...Object.values(CONFIG.paddles).map((r) => r.active?.charges ?? 0));
/** a caught drop's card: its own silhouette as the dot, its own token as the
 *  colour, and the player's word for it. The three are `CONFIG.drops.kinds`
 *  in the order the sim emits them. */
const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];
const DROP_ICON: Record<DropKind, IconName> = { multi: 'cluster', pierce: 'lance', blast: 'canister' };

export function createHud(): Hud {
  const score = el('div', { class: 'hud__score', text: '0' });
  const hour = el('div', { class: 'hud__hour' });
  const bar = el('i');
  const progress = el('div', { class: 'hud__progress', 'aria-hidden': true }, bar);
  // TWO ANCHORS, not three. The margin was score-left / hour-centre /
  // lives-right; the lives went to the tray and a centred hour over an empty
  // right column reads as a caption for the lane rather than as chrome. Score
  // and hour to the two corners is the same information with nothing floating
  // in the middle of the picture.
  const margin = el('div', 'hud__margin',
    el('div', 'hud__col hud__col--left', score),
    el('div', 'hud__col hud__col--right', hour),
  );

  // ── THE TRAY: what you HOLD, in the apron under the breach line ─────────
  const hearts = Array.from({ length: MARKS }, () => icon('heart', 'tray__i'));
  const pips = Array.from({ length: CONFIG.breach.shieldMax }, () => icon('shield', 'tray__i'));
  const cans = Array.from({ length: CONFIG.drops.blastMax }, () => icon('canister', 'tray__i'));
  const lance = icon('lance', 'tray__i');
  const fuse = el('i', 'tray__fuse');
  const pierce = el('span', { class: 'tray__item tray__item--pierce', hidden: true }, lance, fuse);
  const blast = el('span', { class: 'tray__item tray__item--blast', hidden: true }, ...cans);
  // AN ACTIVE'S CHARGES (the Ram) are a count you hold, like a blast charge,
  // so they belong here for the same reason — the shield's side frames stay
  // the bearer's, and the counting is the tray's
  const shoves = Array.from({ length: ACTIVE_MAX }, () => icon('shove', 'tray__i'));
  const active = el('span', { class: 'tray__item tray__item--active', hidden: true }, ...shoves);
  // WHO HAS THE SHIELD, as a state rather than a line. It was under the hour
  // in words; it is a held fact about this board, which is the tray's, and
  // the WORDS for a change live on the handover card in the rail.
  const unit = el('span', { class: 'tray__item tray__item--unit', hidden: true }, icon('unit', 'tray__i'));
  const tray = el('div', { class: 'tray', 'aria-hidden': true },
    el('div', 'tray__side',
      el('span', 'tray__item tray__item--lives', ...hearts),
      el('span', 'tray__item tray__item--pips', ...pips),
    ),
    el('div', 'tray__side tray__side--right', pierce, blast, active, unit),
  );
  const rail = el('div', { class: 'rail', 'aria-live': 'polite' });
  const hud = el('div', { class: 'hud', id: 'hud' }, progress, margin, rail, tray);
  document.body.append(hud);

  const last = {
    score: -1, hour: '', lives: -1, max: -1, left: -1, flight: false, watch: null as 'holds' | 'yours' | null,
    shield: -1, maxShield: -1, blast: -1, pierce: '', fuse: -1, active: -1, activeMax: -1,
  };
  /** oldest first, which is the order they are read in */
  const cards: Card[] = [];
  let now = 0;

  /** ONE CARD PER EVENT, and a node per card — this is the one place in the
   *  HUD that builds DOM rather than updating handles it kept. It is worth
   *  it: a stack whose members are reused has to rewrite a card's text when
   *  the one above it expires, which reads as a glitch, and the browser
   *  reflowing three elements a handful of times a board is nothing beside a
   *  horde being posed. */
  function say(key: string, text: string, ms: number, tone: Tone = 'info', rank = 5, sub = '', wide = false, glyph?: IconName): void {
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
    const node = el('div', `rail__card rail__card--${tone}${wide ? ' rail__card--wide' : ''}${glyph ? ` rail__card--${glyph}` : ''}`,
      // A DROP'S CARD LEADS WITH ITS OWN SILHOUETTE rather than the dot every
      // other card uses — which is the drops' own law (a drop met in play and
      // a drop named on a screen are the same thing twice), and the reason
      // colour alone is never the information
      glyph ? icon(glyph, 'rail__glyph') : el('i', 'rail__dot'),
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
    // grouped the way every other screen writes a score, so 1,520 on the
    // board is 1,520 on the card that follows it
    if (sim.score !== last.score) { last.score = sim.score; score.textContent = num(sim.score); }
    const hh = hhmm(clock);
    if (hh !== last.hour) { last.hour = hh; hour.textContent = hh; }
    // THE TRAY, and only when a number moved — the same rule the margin has
    // kept since it was written: layout is not free on a phone.
    const max = Math.max(CONFIG.run.lives, sim.lives);
    if (sim.lives !== last.lives || max !== last.max) {
      last.lives = sim.lives;
      last.max = max;
      // a SPENT life stays in the row, dimmed. A glyph that vanishes reflows
      // the row and moves the ones beside it, which reads as the readout
      // twitching rather than as something being lost
      for (let i = 0; i < hearts.length; i++) {
        hearts[i].classList.toggle('tray__i--off', i >= max);
        hearts[i].classList.toggle('tray__i--spent', i < max && i >= sim.lives);
      }
    }
    if (sim.shield !== last.shield || sim.maxShield !== last.maxShield) {
      last.shield = sim.shield;
      last.maxShield = sim.maxShield;
      for (let i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('tray__i--off', i >= sim.maxShield);
        pips[i].classList.toggle('tray__i--spent', i < sim.maxShield && i >= sim.shield);
      }
    }
    if (sim.active.charges !== last.active || sim.active.max !== last.activeMax) {
      last.active = sim.active.charges;
      last.activeMax = sim.active.max;
      active.hidden = sim.active.max === 0;
      for (let i = 0; i < shoves.length; i++) {
        shoves[i].classList.toggle('tray__i--off', i >= sim.active.max);
        shoves[i].classList.toggle('tray__i--spent', i < sim.active.max && i >= sim.active.charges);
      }
    }
    if (sim.mods.blast !== last.blast) {
      last.blast = sim.mods.blast;
      blast.hidden = sim.mods.blast === 0;
      for (let i = 0; i < cans.length; i++) cans[i].classList.toggle('tray__i--off', i >= sim.mods.blast);
    }
    // PIERCE IS THE ONE THAT HAD NO READOUT ANYWHERE. It is ARMED when it is
    // caught and does not open until the first contact (`grantPierce`), so
    // the ball's glow — the only place it showed — said nothing for the whole
    // wait. Armed is the glyph alone; RUNNING is the glyph over a fuse that
    // empties, because a window you cannot see the end of is a window you
    // cannot spend.
    const state = sim.piercing() ? 'run' : sim.mods.pierceArmed > 0 ? 'armed' : '';
    if (state !== last.pierce) {
      last.pierce = state;
      pierce.hidden = state === '';
      pierce.classList.toggle('tray__item--running', state === 'run');
    }
    if (state === 'run') {
      const total = CONFIG.drops.pierceTime * CONFIG.sim.hz;
      const pctLeft = clamp((sim.mods.pierceUntil - sim.tick) / total, 0, 1);
      const w = Math.round(pctLeft * 100);
      if (w !== last.fuse) { last.fuse = w; fuse.style.width = `${w}%`; }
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
        case 'dive': say('dive', 'Saved', 1100, 'state', 3); break;
        // A DROP CAUGHT IS SAID AGAIN (2026-09-20). It was cut when the rail
        // went in, on the argument that the rim's colour and the bearer's
        // canisters already carry it — which was true of BLAST and PIERCE and
        // was never true of MULTI, which is not a held thing at all: it
        // happens and it is over, and nothing anywhere said it had. The cost
        // of a card is also much lower now than the 26px line that argument
        // was made against, so all three are said, quietly and last in rank.
        case 'catch': {
          const kind = DROPS[e.value] ?? 'multi';
          say(`drop:${kind}`, CONFIG.drops.kinds[kind].name, 1200, 'info', 6, '', false, DROP_ICON[kind]);
          break;
        }
        // THE BARRICADE IS DOWN, which is the one hazard event with a
        // consequence you cannot see coming: past this the wall is open and
        // a ball leaves through it. `gapCrack` is not said — it fires per
        // plank and the planks themselves are the count.
        case 'gapBreak': say('gap', 'The barricade is down', 1600, 'danger', 2); break;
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
    watch(state) {
      if (state === last.watch) return;
      last.watch = state;
      unit.hidden = state === null;
      unit.classList.toggle('tray__item--holds', state === 'holds');
    },
  };
}
