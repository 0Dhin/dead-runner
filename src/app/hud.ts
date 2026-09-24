// The in-play HUD, in three parts. The MARGIN across the top: score, the
// menu glyph, the rally, a hairline of the board's progress. The RAIL under it: every
// transient card. The TRAY along the bottom: what you HOLD — lives, shield
// pips, and what you are carrying. Reads the sim once per frame and only
// touches the DOM when a value changed; layout is not free on a phone.
//
// THE PADDLE IS THE HUD (docs/screens/hud.md). Everything that changes DURING a rally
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
// pause button: the top edge is the gesture (`CONFIG.input.topEdge`) — and
// THE CORNER GLYPH SAYS SO (2026-09-22): three bars where the hour used to
// be, a real button that does what the edge does. The edge was tappable
// chrome nobody could see, which is the inverse of the rule that visible
// chrome is tappable chrome and just as broken. THE HOUR CAME OFF the same
// day: nothing in play acts on it — the sky says the hour, the board's card
// names it at the opening and the map says how far the night has gone — and
// a number is on screen only where the player does something with it.
//
// THE RALLY (`SCORE.rally`, the same day) is the one live count up here: the
// sim's `streak` of clean catches, drawn centred under the top edge from a
// few catches on, popping on every catch, taking the state colour at the
// first tier and gold at the second (the tiers the music climbs at — one
// table, so the picture and the notes agree by construction), and on a lost
// ball turning red and FALLING before it goes. It does not dim in flight:
// the margin is reference, and a rally is the event of the rally. The
// score itself KICKS on every award, harder for a heavy one, and stays at
// the margin's 30 % while a ball is up — a twitch in the periphery being the
// amount of attention a score deserves mid-rally.
//
// THE MARK (`SCORE.combo`) is the ONE number that floats in the lane: a
// multi-kill's count at the spot of the body that made it, one mark per
// throw. Not "+50" on every corpse — a body's own score never varies, so
// that would be a label, and the rail's own measurement (8–13 cards on a
// hard board, a quarter to a third wiped unread) was of a far quieter thing
// than a number a contact. Three from one throw is news, and the visible
// footprint of the verb that did it. It is DOM, projected through the
// camera once at birth (`Stage.screen`): crisp type in tokens, no fill on
// the lane, and a mark that lives 0.8 s does not need to follow the slide.
//
// AND A BREACH PULSES THE FRAME: a red bloom up from the line for a pip, the
// whole edge for a life. Losing was the quietest thing on screen — a small
// card and a glance from the bearer — and red is that line's own language.

import { CONFIG, ZOMBIE_TYPES, type DropKind } from '../config.ts';
import { icon, type IconName } from '../ui/icon.ts';
import type { Sim } from '../sim/sim.ts';
import { el } from '../ui/el.ts';
import { num } from '../ui/format.ts';
import { clamp } from '../math.ts';

export interface HudOpts {
  /** the corner glyph's tap: the pause, exactly what the top edge does */
  onMenu(): void;
  /** where a sim point is on screen, in CSS px (`Stage.screen`) — for the
   *  multi-kill mark, the one thing here drawn AT a place in the lane */
  screen(x: number, y: number, h: number): readonly [number, number];
}

export interface Hud {
  /** per frame, in real milliseconds — the cards' and the mark's clocks
   *  run on through a hitstop, which is the world's hold and not theirs */
  update(sim: Sim, dtMs: number): void;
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
  /** THE FALLEN ON THIS BOARD (2026-09-24), in words for the cards: who
   *  they were and what they carry — told as the board opens, since the
   *  HUD cannot know a night's past */
  fallen(who: { name: string; carried: string } | null): void;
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
const RALLY = CONFIG.score.rally;
const COMBO = CONFIG.score.combo;
/** an award this heavy kicks the score harder: the heaviest body's own
 *  score, so a brute going down and a board's bonus are the big kicks and
 *  a walker is the small one */
const HEAVY = Math.max(...ZOMBIE_TYPES.map((t) => CONFIG.zombies[t].score));
/** ms a multi-kill's mark lives; a heavier count in the same throw restarts it */
const MARK_MS = 800;
/** the rally's tier for a count: 0 under the first, then 1, then 2 */
const tierOf = (n: number): number => n >= RALLY.tiers[1] ? 2 : n >= RALLY.tiers[0] ? 1 : 0;

export function createHud(opts: HudOpts): Hud {
  // a pop, a fall and a flash are motion, and a player who asked for less
  // gets the state without the movement: the count still changes, the flash
  // is half as strong, the mark still appears — it just does not travel
  const motion = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const score = el('div', { class: 'hud__score', text: '0' });
  // THE MENU GLYPH: a real button (a keyboard and a screen reader get
  // something to land on) that does what the top edge does. It is the one
  // thing in the HUD that takes the pointer; the canvas under it never sees
  // the tap, so no drag starts from the worst place to start one.
  const menu = el('button', { class: 'hud__menu', type: 'button', 'aria-label': 'Pause' }, icon('menu', 'hud__menu-i'));
  menu.addEventListener('click', () => opts.onMenu());
  const bar = el('i');
  const progress = el('div', { class: 'hud__progress', 'aria-hidden': true }, bar);
  // TWO ANCHORS, not three. The margin was score-left / hour-centre /
  // lives-right; the lives went to the tray and a centred hour over an empty
  // right column reads as a caption for the lane rather than as chrome. Score
  // left and the menu glyph right — the hour is gone (the head of this file
  // says why), and what floats in the middle is the RALLY, which is not
  // chrome but the event of the rally, and is there only while there is one.
  const margin = el('div', 'hud__margin',
    el('div', 'hud__col hud__col--left', score),
    el('div', 'hud__col hud__col--right', menu),
  );
  const rallyNum = el('span', { class: 'hud__rally-n', text: '0' });
  const rally = el('div', { class: 'hud__rally', 'aria-hidden': true }, rallyNum, el('span', { class: 'hud__rally-l', text: 'Rally' }));
  // the two pulses: a bloom up from the breach line for a pip, the whole
  // edge for a life. First in the HUD so everything else paints over them.
  const flashLine = el('div', { class: 'hud__flash hud__flash--line', 'aria-hidden': true });
  const flashLife = el('div', { class: 'hud__flash hud__flash--life', 'aria-hidden': true });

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
  const hud = el('div', { class: 'hud', id: 'hud' }, flashLine, flashLife, progress, margin, rally, rail, tray);
  document.body.append(hud);

  const last = {
    score: -1, lives: -1, max: -1, left: -1, flight: false, watch: null as 'holds' | 'yours' | null,
    shield: -1, maxShield: -1, blast: -1, pierce: '', fuse: -1, active: -1, activeMax: -1, rally: 0,
    endless: false,
  };
  /** oldest first, which is the order they are read in */
  const cards: Card[] = [];
  let now = 0;
  /** the throw's mark, if one is up: the node, the count it says, when it
   *  was last bumped, and its animation (cancelled on a bump, or its finish
   *  would take the node away from under the bump) */
  let mark: { node: HTMLElement; n: number; at: number; anim: Animation } | null = null;

  /** A POP: the thing scales up and settles, restarted from the top each
   *  time. The Web Animations API rather than a class, because a class has
   *  to be removed, reflowed and re-added to run twice, and a pop is the one
   *  thing here that runs twice in a row. Under reduced motion, nothing. */
  function pop(node: HTMLElement, k: number, ms = 240): void {
    if (!motion) return;
    node.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})`, offset: 0.3 }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' });
  }
  function flash(node: HTMLElement, peak: number, ms: number): void {
    node.animate([{ opacity: motion ? peak : peak * 0.5 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
  }
  /** THE RALLY BREAKS: the count turns red and falls out of the frame, then
   *  the element is off. Only when a count was showing — a fresh board also
   *  puts the sim's streak to 0, and that is handled quietly in `update`. */
  function breakRally(): void {
    if (last.rally < RALLY.show) return;
    last.rally = 0;
    rally.classList.add('hud__rally--broken');
    const frames = motion
      ? [{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: 'translateY(0) scale(1.15)', opacity: 1, offset: 0.15 }, { transform: 'translateY(18px) scale(1)', opacity: 0 }]
      : [{ opacity: 1 }, { opacity: 0 }];
    const a = rallyNum.animate(frames, { duration: 520, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => { rally.classList.remove('hud__rally--on', 'hud__rally--broken'); a.cancel(); };
  }
  /** THE MARK: a multi-kill's count at the body that made it, one per
   *  throw — a heavier count in the same throw moves the mark to the new
   *  body and bumps it rather than laying a second one beside the first */
  function markKill(sim: Sim, x: number, y: number): void {
    const n = sim.flightKills;
    if (n < COMBO.from) return;
    const [sx, sy] = opts.screen(x, y, 0.9);
    if (!(mark && n > mark.n && now - mark.at < MARK_MS)) {
      if (mark) { mark.anim.cancel(); mark.node.remove(); }
      const node = el('div', 'hud__mark', el('span', 'hud__mark-n'));
      hud.append(node);
      mark = { node, n: 0, at: 0, anim: node.animate([], { duration: 1 }) };
    }
    const m = mark;
    m.anim.cancel();
    m.n = n;
    m.at = now;
    m.node.style.left = `${sx}px`;
    m.node.style.top = `${sy}px`;
    const span = m.node.firstElementChild as HTMLElement;
    span.textContent = `×${n}`;
    const frames = motion
      ? [
        { transform: 'translateY(0) scale(0.6)', opacity: 0 },
        { transform: 'translateY(-4px) scale(1.3)', opacity: 1, offset: 0.16 },
        { transform: 'translateY(-8px) scale(1)', opacity: 1, offset: 0.45 },
        { transform: 'translateY(-22px) scale(1)', opacity: 0 },
      ]
      : [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }];
    m.anim = span.animate(frames, { duration: MARK_MS, easing: 'ease-out', fill: 'forwards' });
    m.anim.onfinish = () => { if (mark === m) mark = null; m.node.remove(); };
  }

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

  function update(sim: Sim, dtMs: number): void {
    now += dtMs;
    // grouped the way every other screen writes a score, so 1,520 on the
    // board is 1,520 on the card that follows it — and KICKED on every
    // award, harder for a heavy one. Not on the first write: a board opens
    // with the night's score carried in, and that is not an award.
    if (sim.score !== last.score) {
      const d = sim.score - last.score;
      if (last.score >= 0 && d > 0) pop(score, d >= HEAVY ? 1.3 : 1.12, d >= HEAVY ? 320 : 220);
      last.score = sim.score;
      score.textContent = num(sim.score);
    }
    // THE RALLY: shown from `show` catches, popped on every catch, harder on
    // a tier crossed (the beat the two chime notes land on). A count that
    // drops without a loss event — a fresh board — goes quietly; a loss
    // breaks it in `consume`, where the event is, before this sees the 0.
    const r = sim.streak;
    if (r !== last.rally) {
      const was = last.rally;
      last.rally = r;
      if (r >= RALLY.show) {
        const tier = tierOf(r);
        rallyNum.textContent = String(r);
        rally.classList.toggle('hud__rally--t1', tier === 1);
        rally.classList.toggle('hud__rally--t2', tier === 2);
        rally.classList.remove('hud__rally--broken');
        rally.classList.add('hud__rally--on');
        pop(rallyNum, tier > tierOf(was) ? 1.6 : 1.22, tier > tierOf(was) ? 360 : 220);
      } else if (was >= RALLY.show) rally.classList.remove('hud__rally--on');
    }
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
    // what the board opened with. It empties as bodies are put down — and
    // on a board that never ends (the siege) there is nothing to empty, so
    // it is not drawn at all
    if (sim.endless !== last.endless) { last.endless = sim.endless; progress.hidden = sim.endless; }
    const left = sim.total > 0 && !sim.endless ? sim.remaining() / sim.total : 0;
    const pct = Math.round(left * 100);
    if (pct !== last.left) { last.left = pct; bar.style.width = `${pct}%`; }
    const flight = sim.inFlight();
    if (flight !== last.flight) { last.flight = flight; hud.classList.toggle('hud--flight', flight); }

    for (let i = cards.length - 1; i >= 0; i--) if (now > cards[i].until) drop(cards[i]);
  }

  /** the fallen on this board, for the cards (`Hud.fallen`) */
  let fallen: { name: string; carried: string } | null = null;

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        // A PIP, NOT A LIFE. At zero pips a breach spends a life instead and
        // `loseLife` emits below, so this stays quiet there rather than
        // putting two cards up for one moment.
        case 'breach':
          if (e.value > 0) { say('breach', 'Shield breached', 1400, 'danger', 2); flash(flashLine, 0.5, 420); }
          break;
        // …and the life is ONE card whichever way it went — the last ball
        // down, or a body through at no pips; the frame pulses red at its
        // edges, and the rally is broken if one was showing
        case 'lifeLost': say('life', 'Life lost', 1800, 'danger', 1); flash(flashLife, 0.65, 700); breakRally(); break;
        case 'ballLost': breakRally(); break;
        case 'kill': markKill(sim, e.x, e.y); break;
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
        // THE SIEGE (2026-09-22): a wave arriving is a card — the one
        // number an endless board has to count in, said where the board's
        // name was — and the shield relit at a rest is the other. The first
        // wave is the board card's, not a card of its own.
        case 'wave': if (e.value > 0) say('wave', `Wave ${e.value + 1}`, 1600, 'info', 3); break;
        case 'rest': say('rest', 'Shield restored', 1400, 'state', 3); break;
        // THE FALLEN (2026-09-24): said as they walk on — the one body on
        // the board worth naming — and as they end, whichever way
        case 'enter':
          if (fallen && sim.zombies[e.id].fallen) say('fallen', `Your fallen ${fallen.name}`, 3200, 'state', 1, `Carrying ${fallen.carried}`);
          break;
        case 'fallen':
          if (e.value === 1) say('fallen', 'Your pack is back', 2600, 'state', 1, fallen?.carried ?? '');
          else say('fallen', 'Your fallen got through', 2600, 'danger', 1, 'What they carried is gone');
          break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    fallen(who) { fallen = who; },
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
