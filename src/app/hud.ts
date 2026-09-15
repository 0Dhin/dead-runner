// The in-play HUD: score, best, which board, what is left, lives, shield,
// the live modifiers, and the one line of transient text over the stage.
// Reads the sim once per frame and only touches the DOM when a value
// changed — layout is not free on a phone.
//
// The SCREENS are not here. They live on the shell (`ui/shell.ts`) and are
// built from the kit; this file owns only what sits over the board while it
// is being played.

import { CONFIG, type DropKind } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { el } from '../ui/el.ts';

export interface Hud {
  update(sim: Sim, dtMs: number): void;
  /** which board of the night this is, and what it is called. The night is
   *  the RUN's to know (`meta/run.ts`), so it is told rather than read. */
  board(text: string): void;
  consume(sim: Sim): void;
  best(): number;
  /** the card that names where a board is set, on arriving somewhere new */
  place(name: string): void;
  /** …and anything else worth a line for a moment (the dev keys use it) */
  toast(text: string): void;
}

const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];
const DROP_LABEL: Record<DropKind, string> = { multi: 'MULTI-BALL', pierce: 'PIERCE', blast: 'BLAST ARMED' };

// THERE IS NO PAUSE BUTTON. The design took it off the HUD and made the top
// edge the gesture (`CONFIG.input.topEdge`), so nothing up here competes with
// the ball — which is also why this file no longer takes an `onPause`.
//
// The best score comes IN and never goes out: the profile owns it and is
// written when a night ends (`meta/profile.ts`). The HUD keeping its own
// localStorage key was one number saved in two places, which is the shape of
// bug where a player's best quietly disagrees with their stats screen.
export function createHud(best0 = 0): Hud {
  const score = el('div', { class: 'hud__score', text: '0' });
  const bestEl = el('div', { class: 'hud__sub', text: 'best 0' });
  const enc = el('div', 'hud__enc');
  const remaining = el('div', 'hud__sub');
  const lives = el('div', 'hud__lives');

  // built once and toggled, rather than rewritten: a pip is a class, not a
  // string of HTML the browser has to parse every time a shield drops
  // built at the MOST pips a perk can grant; the ones the run has not earned
  // are hidden rather than absent, so a Plate taken mid-night does not relayout
  const pips = Array.from({ length: CONFIG.breach.shieldMax }, () => el('i'));
  const shield = el('div', { class: 'hud__shield', title: 'shield' }, ...pips);

  const pierceBar = el('b');
  const pierce = el('span', { class: 'mod mod--pierce', hidden: true }, pierceBar, 'pierce');
  const blast = el('span', { class: 'mod mod--blast', hidden: true });
  const mods = el('div', 'hud__mods', pierce, blast);

  const toast = el('div', { class: 'toast', 'aria-live': 'polite' });

  document.body.append(
    el('div', { class: 'hud', id: 'hud' },
      el('div', 'hud__col hud__col--left', score, bestEl),
      el('div', 'hud__col hud__col--centre', enc, remaining, mods),
      el('div', 'hud__col hud__col--right', lives, shield),
    ),
    toast,
  );

  let best = best0;

  const last = { score: -1, best: -1, enc: '', remaining: -1, lives: -1, shield: -1, maxShield: -1, pierce: -1, blast: -1 };
  let toastUntil = 0;
  let now = 0;
  let board = '';

  function say(text: string, ms = 1100): void {
    toast.textContent = text;
    toast.classList.add('show');
    toastUntil = now + ms;
  }

  function update(sim: Sim, dtMs: number): void {
    now += dtMs;
    if (sim.score !== last.score) { last.score = sim.score; score.textContent = String(sim.score); }
    // the running best, so the number on screen is never behind the score
    // beside it. What is KEPT is the profile's business, at the night's end
    if (sim.score > best) best = sim.score;
    if (best !== last.best) { last.best = best; bestEl.textContent = `best ${best}`; }
    if (board !== last.enc) { last.enc = board; enc.textContent = board; }
    // the ones still walking in count: a board is not nearly done because the
    // next wave has not arrived yet
    const left = sim.remaining();
    if (left !== last.remaining) { last.remaining = left; remaining.textContent = `${left} left`; }
    if (sim.lives !== last.lives) { last.lives = sim.lives; lives.textContent = '♥'.repeat(sim.lives) + '♡'.repeat(Math.max(0, CONFIG.run.lives - sim.lives)); }
    if (sim.shield !== last.shield || sim.maxShield !== last.maxShield) {
      last.shield = sim.shield;
      last.maxShield = sim.maxShield;
      for (let i = 0; i < pips.length; i++) {
        pips[i].hidden = i >= sim.maxShield;
        pips[i].classList.toggle('on', i < sim.shield);
      }
    }

    const left0 = sim.piercing() ? Math.max(0, (sim.mods.pierceUntil - sim.tick) / (CONFIG.drops.pierceTime * CONFIG.sim.hz)) : 0;
    const frac = Math.round(left0 * 100);
    if (frac !== last.pierce) {
      last.pierce = frac;
      pierce.hidden = frac <= 0;
      pierceBar.style.width = `${frac}%`;
    }
    if (sim.mods.blast !== last.blast) {
      last.blast = sim.mods.blast;
      blast.hidden = sim.mods.blast <= 0;
      blast.textContent = `blast ×${sim.mods.blast}`;
    }
    if (toastUntil && now > toastUntil) { toastUntil = 0; toast.classList.remove('show'); }
  }

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'catch': say(DROP_LABEL[DROPS[e.value] ?? 'multi']); break;
        case 'breach': say(e.value > 0 ? 'BREACH  −1 SHIELD' : 'BREACH  −1 LIFE', 1300); break;
        case 'lifeLost': if (e.y === 0) say('BALL LOST', 1000); break;
        case 'pierceEnd': say('pierce over', 800); break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    board: (text) => { board = text; },
    best: () => best,
    place: (name) => say(name, 1800),
    toast: (text) => say(text, 1400),
  };
}
