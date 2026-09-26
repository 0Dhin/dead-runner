// The in-play HUD (docs/screens/hud.md): the margin across the top, the rail
// of transient cards under it, the tray of counts in the apron under the
// breach line. Reads the sim once a frame, touches the DOM only on a change.
// What changes during a rally is drawn on the bearer; the margin is reference
// and dims in flight, while the rail and the rally, being events, do not.

import { BALL_KINDS, CONFIG, ZOMBIE_TYPES, type DropKind } from '../config.ts';
import { icon, type IconName } from '../ui/icon.ts';
import type { Sim } from '../sim/sim.ts';
import { el } from '../ui/el.ts';
import { cssHex, num } from '../ui/format.ts';
import { clamp } from '../math.ts';

export interface HudOpts {
  /** the corner glyph's tap: the pause, exactly what the top edge does */
  onMenu(): void;
  /** the ball's tap, beside it: switch the waiting ball for the next the
   *  bag holds (`Input.swap`) */
  onSwap(): void;
  /** where a sim point is on screen, in CSS px (`Stage.screen`), for the mark */
  screen(x: number, y: number, h: number): readonly [number, number];
}

export interface Hud {
  /** per frame, in real ms: the cards and the mark run on through a hitstop */
  update(sim: Sim, dtMs: number): void;
  /** the board's card, said once as the board is revealed: the name leads,
   *  the place, special and watch under it */
  board(text: string, sub?: string): void;
  consume(sim: Sim): void;
  /** anything else worth a line for a moment (the dev keys use it) */
  toast(text: string): void;
  /** who holds the shield on a Relief night: the tray's glyph lit while the
   *  unit drives, dim while you do, absent on any other night */
  watch(state: 'holds' | 'yours' | null): void;
  /** the fallen on this board, for the cards — the HUD cannot know a night's past */
  fallen(who: { name: string; carried: string } | null): void;
}

/** lives marks built once: the sheet's lives plus every life a perk can add */
const MARKS = CONFIG.run.lives + Object.values(CONFIG.perks).reduce((s, p) => s + (p.once?.lives ?? 0), 0);

/** A card: one event, one line. The lowest `rank` goes when a fourth arrives,
 *  never the newest; a repeat coalesces on `key`. */
type Tone = 'danger' | 'state' | 'info';
interface Card {
  key: string;
  text: string;
  sub: string;
  tone: Tone;
  rank: number;
  until: number;
  count: number;
  node: HTMLElement;
}
/** how deep the rail goes: what fits under the margin on the shortest phone */
const RAIL = 3;
/** the widest active any paddle row carries, so the glyphs are built once */
const ACTIVE_MAX = Math.max(0, ...Object.values(CONFIG.paddles).map((r) => r.active?.charges ?? 0));
const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];
const DROP_ICON: Record<DropKind, IconName> = { multi: 'cluster', pierce: 'lance', blast: 'canister' };
const RALLY = CONFIG.score.rally;
const COMBO = CONFIG.score.combo;
/** an award this heavy (the heaviest body's score) kicks the score harder */
const HEAVY = Math.max(...ZOMBIE_TYPES.map((t) => CONFIG.zombies[t].score));
/** ms a multi-kill's mark lives; a heavier count in the same throw restarts it */
const MARK_MS = 800;
const tierOf = (n: number): number => n >= RALLY.tiers[1] ? 2 : n >= RALLY.tiers[0] ? 1 : 0;

export function createHud(opts: HudOpts): Hud {
  // reduced motion keeps the state and drops the movement
  const motion = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const score = el('div', { class: 'hud__score', text: '0' });
  // a real button that does what the top edge does; the canvas under it never
  // sees the tap, so no drag starts there
  const menu = el('button', { class: 'hud__menu', type: 'button', 'aria-label': 'Pause' }, icon('menu', 'hud__menu-i'));
  menu.addEventListener('click', () => opts.onMenu());
  // the ball in play and how many of it are left, beside the menu and out of
  // the thumb's way: tapped while it waits, the next ball the bag holds
  const ballN = el('span', { class: 'hud__ball-n' });
  const ball = el('button', { class: 'hud__ball', type: 'button', hidden: true }, el('span', 'hud__ball-dot'), ballN);
  ball.addEventListener('click', () => opts.onSwap());
  const bar = el('i');
  const progress = el('div', { class: 'hud__progress', 'aria-hidden': true }, bar);
  const margin = el('div', 'hud__margin',
    el('div', 'hud__col hud__col--left', score),
    el('div', 'hud__col hud__col--right', ball, menu),
  );
  const rallyNum = el('span', { class: 'hud__rally-n', text: '0' });
  const rally = el('div', { class: 'hud__rally', 'aria-hidden': true }, rallyNum, el('span', { class: 'hud__rally-l', text: 'Rally' }));
  // the two pulses, first in the HUD so everything else paints over them
  const flashLine = el('div', { class: 'hud__flash hud__flash--line', 'aria-hidden': true });
  const flashLife = el('div', { class: 'hud__flash hud__flash--life', 'aria-hidden': true });

  // ── the tray ────────────────────────────────────────────────────────────
  const hearts = Array.from({ length: MARKS }, () => icon('heart', 'tray__i'));
  const pips = Array.from({ length: CONFIG.breach.shieldMax }, () => icon('shield', 'tray__i'));
  const cans = Array.from({ length: CONFIG.drops.blastMax }, () => icon('canister', 'tray__i'));
  const lance = icon('lance', 'tray__i');
  const fuse = el('i', 'tray__fuse');
  const pierce = el('span', { class: 'tray__item tray__item--pierce', hidden: true }, lance, fuse);
  const blast = el('span', { class: 'tray__item tray__item--blast', hidden: true }, ...cans);
  // an active's charges (the Ram) are a count you hold, like a blast charge
  const shoves = Array.from({ length: ACTIVE_MAX }, () => icon('shove', 'tray__i'));
  const active = el('span', { class: 'tray__item tray__item--active', hidden: true }, ...shoves);
  // who has the shield, as a state; the words for a change are the rail's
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
    endless: false, bagged: false, ball: '',
  };
  const cards: Card[] = [];
  let now = 0;
  /** the throw's mark; its animation is cancelled on a bump, or its finish
   *  would take the node away */
  let mark: { node: HTMLElement; n: number; at: number; anim: Animation } | null = null;

  /** a pop, restarted from the top each time — an animation, since a class
   *  would need a reflow to run twice. Nothing under reduced motion. */
  function pop(node: HTMLElement, k: number, ms = 240): void {
    if (!motion) return;
    node.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})`, offset: 0.3 }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' });
  }
  function flash(node: HTMLElement, peak: number, ms: number): void {
    node.animate([{ opacity: motion ? peak : peak * 0.5 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
  }
  /** the rally breaks: red, and falling. Only when a count was showing — a
   *  fresh board's 0 is handled quietly in `update`. */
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
  /** one mark per throw: a heavier count moves it to the new body and bumps it */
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

  /** One card per event and a node per card: reused nodes would rewrite a
   *  card's text when the one above expires, which reads as a glitch. */
  function say(key: string, text: string, ms: number, tone: Tone = 'info', rank = 5, sub = '', wide = false, glyph?: IconName): void {
    // a repeat bumps a count rather than taking a second slot
    const same = cards.find((c) => c.key === key);
    if (same) {
      same.count++;
      same.until = now + ms;
      same.node.querySelector('.rail__text')!.textContent = `${same.text} ×${same.count}`;
      return;
    }
    if (cards.length >= RAIL) {
      // the lowest rank goes, oldest first among equals — never the newest
      let worst = 0;
      for (let i = 1; i < cards.length; i++) if (cards[i].rank > cards[worst].rank) worst = i;
      drop(cards[worst]);
    }
    const node = el('div', `rail__card rail__card--${tone}${wide ? ' rail__card--wide' : ''}${glyph ? ` rail__card--${glyph}` : ''}`,
      // a drop's card leads with its own silhouette rather than the dot
      glyph ? icon(glyph, 'rail__glyph') : el('i', 'rail__dot'),
      el('span', { class: 'rail__text', text }),
      sub ? el('span', { class: 'rail__sub', text: sub }) : null,
    );
    rail.append(node);
    // one frame on the entry state, so the transition has somewhere to come from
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
    // grouped like every other screen's score, and kicked on every award —
    // not on the first write, which is the night's score carried in
    if (sim.score !== last.score) {
      const d = sim.score - last.score;
      if (last.score >= 0 && d > 0) pop(score, d >= HEAVY ? 1.3 : 1.12, d >= HEAVY ? 320 : 220);
      last.score = sim.score;
      score.textContent = num(sim.score);
    }
    // the rally: popped on every catch, harder on a tier crossed. A drop to 0
    // with no loss (a fresh board) goes quietly; a loss breaks it in `consume`.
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
    // the tray, only when a number moved
    const max = Math.max(CONFIG.run.lives, sim.lives);
    if (sim.lives !== last.lives || max !== last.max) {
      last.lives = sim.lives;
      last.max = max;
      // a spent life stays in the row, dimmed, so the row never reflows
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
    // Pierce is armed on the catch and opens at the first contact: armed is
    // the glyph alone, running is the glyph over a fuse that empties.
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
    // the hairline: what is still to come over what the board opened with;
    // a siege has nothing to empty, so none
    if (sim.endless !== last.endless) { last.endless = sim.endless; progress.hidden = sim.endless; }
    const left = sim.total > 0 && !sim.endless ? sim.remaining() / sim.total : 0;
    const pct = Math.round(left * 100);
    if (pct !== last.left) { last.left = pct; bar.style.width = `${pct}%`; }
    const flight = sim.inFlight();
    if (flight !== last.flight) { last.flight = flight; hud.classList.toggle('hud--flight', flight); }
    // the ball, while the board spends from a bag with a ball of its own in
    // it: with only the Standard there is nothing to show or switch to
    let bagged = sim.bagged && sim.ballKind !== 'standard';
    for (let i = 0; sim.bagged && !bagged && i < BALL_KINDS.length; i++) bagged = BALL_KINDS[i] !== 'standard' && sim.carried[BALL_KINDS[i]] > 0;
    if (bagged !== last.bagged) { last.bagged = bagged; ball.hidden = !bagged; }
    if (bagged) {
      const k = sim.ballKind;
      const n = k === 'standard' ? 0 : sim.carried[k];
      const can = sim.switchable;
      const key = `${k}|${n}|${can}`;
      if (key !== last.ball) {
        last.ball = key;
        ball.style.setProperty('--tone', cssHex(CONFIG.balls[k].core));
        ballN.textContent = n > 0 ? String(n) : '';
        ball.disabled = !can;
        ball.setAttribute('aria-label', `${CONFIG.balls[k].name}${n > 0 ? `, ${n} left` : ''}${can ? '. Tap to switch' : ''}`);
      }
    }

    for (let i = cards.length - 1; i >= 0; i--) if (now > cards[i].until) drop(cards[i]);
  }

  let fallen: { name: string; carried: string } | null = null;

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        // a pip, not a life: at zero pips `lifeLost` speaks instead
        case 'breach':
          if (e.value > 0) { say('breach', 'Shield breached', 1400, 'danger', 2); flash(flashLine, 0.5, 420); }
          break;
        // a life is one card whichever way it went
        case 'lifeLost': say('life', 'Life lost', 1800, 'danger', 1); flash(flashLife, 0.65, 700); breakRally(); break;
        case 'ballLost': breakRally(); break;
        case 'kill': markKill(sim, e.x, e.y); break;
        case 'pierceEnd': say('pierce', 'Pierce over', 900, 'info', 5); break;
        // the Keeper's save
        case 'dive': say('dive', 'Saved', 1100, 'state', 3); break;
        // a ball of the bag's lost with the rally, and what is served next
        case 'spent': {
          const k = BALL_KINDS[e.value];
          if (k) say('spent', `${CONFIG.balls[k].name} lost`, 1600, 'danger', 2, sim.ballKind === k ? `${sim.carried[k]} left` : `Next: ${CONFIG.balls[sim.ballKind].name}`);
          break;
        }
        // a drop caught is said too: multi is not a held thing, and nothing
        // else says it happened
        case 'catch': {
          const kind = DROPS[e.value] ?? 'multi';
          say(`drop:${kind}`, CONFIG.drops.kinds[kind].name, 1200, 'info', 6, '', false, DROP_ICON[kind]);
          break;
        }
        // the barricade down is said; `gapCrack` is not (the planks are the count)
        case 'gapBreak': say('gap', 'The barricade is down', 1600, 'danger', 2); break;
        // a siege's wave (the first is the board card's) and the shield relit
        case 'wave': if (e.value > 0) say('wave', `Wave ${e.value + 1}`, 1600, 'info', 3); break;
        case 'rest': say('rest', 'Shield restored', 1400, 'state', 3); break;
        // the fallen, as they walk on and as they end
        case 'enter':
          if (fallen && sim.zombies[e.id].fallen) say('fallen', `${fallen.name} has turned`, 3200, 'danger', 1, `Put them down. Carrying ${fallen.carried}`);
          break;
        case 'fallen':
          if (e.value === 1) say('fallen', `${fallen?.name ?? 'They'} can rest now`, 2600, 'state', 1, `Your bag is back: ${fallen?.carried ?? 'nothing'}`);
          else say('fallen', `${fallen?.name ?? 'They'} got through`, 2600, 'danger', 1, 'Lost, and what they carried with them');
          break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    fallen(who) { fallen = who; },
    // the rail's wide card, wrapping, whether or not there is a sub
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
