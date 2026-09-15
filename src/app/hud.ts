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
  consume(sim: Sim): void;
  best(): number;
  /** the card that names where a board is set, on arriving somewhere new */
  place(name: string): void;
  /** …and anything else worth a line for a moment (the dev keys use it) */
  toast(text: string): void;
}

const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];
const DROP_LABEL: Record<DropKind, string> = { multi: 'MULTI-BALL', pierce: 'PIERCE', blast: 'BLAST ARMED' };
const BEST_KEY = 'zb.best';

export function createHud(onPause: () => void): Hud {
  const score = el('div', { class: 'hud__score', text: '0' });
  const bestEl = el('div', { class: 'hud__sub', text: 'best 0' });
  const enc = el('div', 'hud__enc');
  const remaining = el('div', 'hud__sub');
  const lives = el('div', 'hud__lives');

  // built once and toggled, rather than rewritten: a pip is a class, not a
  // string of HTML the browser has to parse every time a shield drops
  const pips = Array.from({ length: CONFIG.breach.shield }, () => el('i'));
  const shield = el('div', { class: 'hud__shield', title: 'shield' }, ...pips);

  const pierceBar = el('b');
  const pierce = el('span', { class: 'mod mod--pierce', hidden: true }, pierceBar, 'pierce');
  const blast = el('span', { class: 'mod mod--blast', hidden: true });
  const mods = el('div', 'hud__mods', pierce, blast);

  const pause = el('button', { class: 'hud__pause', id: 'pause', type: 'button', 'aria-label': 'Pause', text: '❚❚', onclick: () => onPause() });
  const toast = el('div', { class: 'toast', 'aria-live': 'polite' });

  document.body.append(
    el('div', { class: 'hud', id: 'hud' },
      el('div', 'hud__col hud__col--left', score, bestEl),
      el('div', 'hud__col hud__col--centre', enc, remaining, mods),
      el('div', 'hud__col hud__col--right', lives, shield, pause),
    ),
    toast,
  );

  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* private mode */ }

  const last = { score: -1, best: -1, enc: '', remaining: -1, lives: -1, shield: -1, pierce: -1, blast: -1 };
  let toastUntil = 0;
  let now = 0;

  function say(text: string, ms = 1100): void {
    toast.textContent = text;
    toast.classList.add('show');
    toastUntil = now + ms;
  }

  function update(sim: Sim, dtMs: number): void {
    now += dtMs;
    if (sim.score !== last.score) { last.score = sim.score; score.textContent = String(sim.score); }
    if (sim.score > best) {
      best = sim.score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* fine */ }
    }
    if (best !== last.best) { last.best = best; bestEl.textContent = `best ${best}`; }
    const name = `${sim.encounterIndex + 1}/${CONFIG.run.encounters.length} · ${sim.encounter.name}`;
    if (name !== last.enc) { last.enc = name; enc.textContent = name; }
    // the ones still walking in count: a board is not nearly done because the
    // next wave has not arrived yet
    const left = sim.remaining();
    if (left !== last.remaining) { last.remaining = left; remaining.textContent = `${left} left`; }
    if (sim.lives !== last.lives) { last.lives = sim.lives; lives.textContent = '♥'.repeat(sim.lives) + '♡'.repeat(Math.max(0, CONFIG.run.lives - sim.lives)); }
    if (sim.shield !== last.shield) {
      last.shield = sim.shield;
      for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < sim.shield);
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
    best: () => best,
    place: (name) => say(name, 1800),
    toast: (text) => say(text, 1400),
  };
}
