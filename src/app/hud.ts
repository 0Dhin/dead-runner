// The DOM layer: score, lives, shield, the modifiers, toasts, and the four
// screens. Reads the sim once per frame and only touches the DOM when a
// value changed — layout is not free on a phone.

import { CONFIG, type DropKind } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { $ } from './dom.ts';

export type Screen = 'title' | 'pause' | 'cleared' | 'over' | 'won' | null;

export interface HudCallbacks {
  onPlay(): void;
  onResume(): void;
  onRestart(): void;
  onNext(): void;
  onPause(): void;
}

export interface Hud {
  update(sim: Sim, dtMs: number): void;
  consume(sim: Sim): void;
  show(screen: Screen, sim: Sim): void;
  screen(): Screen;
  best(): number;
  /** the card that names where a board is set, on arriving somewhere new */
  place(name: string): void;
  /** …and anything else worth a line for a moment (the dev keys use it) */
  toast(text: string): void;
}

const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];
const DROP_LABEL: Record<DropKind, string> = { multi: 'MULTI-BALL', pierce: 'PIERCE', blast: 'BLAST ARMED' };
const BEST_KEY = 'dead-runners.best';

export function createHud(cb: HudCallbacks): Hud {
  const score = $('score');
  const bestEl = $('best');
  const enc = $('enc');
  const remaining = $('remaining');
  const mods = $('mods');
  const lives = $('lives');
  const shield = $('shield');
  const pause = $('pause');
  const toast = $('toast');
  const screen = $('screen');
  const sTitle = $('screen-title');
  const sBody = $('screen-body');
  const sStars = $('stars');
  const primary = $<HTMLButtonElement>('screen-primary');
  const secondary = $<HTMLButtonElement>('screen-secondary');

  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* private mode */ }

  const last = { score: -1, best: -1, enc: '', remaining: -1, lives: -1, shield: -1, mods: '' };
  let toastUntil = 0;
  let now = 0;
  let current: Screen = null;

  pause.addEventListener('click', () => cb.onPause());
  primary.addEventListener('click', () => {
    if (current === 'title') cb.onPlay();
    else if (current === 'pause') cb.onResume();
    else if (current === 'cleared') cb.onNext();
    else cb.onRestart();
  });
  secondary.addEventListener('click', () => cb.onRestart());
  // the title screen: a tap anywhere is Play
  screen.addEventListener('pointerup', (e) => {
    if (current === 'title' && e.target === screen) cb.onPlay();
  });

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
      let s = '';
      for (let i = 0; i < CONFIG.breach.shield; i++) s += `<i class="${i < sim.shield ? 'on' : ''}"></i>`;
      shield.innerHTML = s;
    }
    let m = '';
    if (sim.piercing()) {
      const frac = Math.max(0, (sim.mods.pierceUntil - sim.tick) / (CONFIG.drops.pierceTime * CONFIG.sim.hz));
      m += `<span class="mod mod--pierce"><b style="width:${(frac * 100).toFixed(0)}%"></b>pierce</span>`;
    }
    if (sim.mods.blast > 0) m += `<span class="mod mod--blast">blast ×${sim.mods.blast}</span>`;
    if (m !== last.mods) { last.mods = m; mods.innerHTML = m; }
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

  function starsHtml(n: number): string {
    return '★'.repeat(n) + '<span class="dim">' + '★'.repeat(3 - n) + '</span>';
  }

  function show(s: Screen, sim: Sim): void {
    current = s;
    screen.hidden = s === null;
    document.body.classList.toggle('has-screen', s !== null);
    secondary.hidden = true;
    sStars.innerHTML = '';
    if (s === null) return;
    if (s === 'title') {
      sTitle.textContent = 'Dead Runners';
      sBody.innerHTML = 'Keep the ball in play. Hit the horde. Hold the line.<br>' +
        '<span class="legend"><i style="background:#4fd1ff"></i>multi-ball <i style="background:#c07cff"></i>pierce <i style="background:#ff9a3c"></i>blast</span>';
      primary.textContent = 'Play';
    } else if (s === 'pause') {
      sTitle.textContent = 'Paused';
      sBody.textContent = `${sim.encounter.name} · ${sim.score} pts`;
      primary.textContent = 'Resume';
      secondary.textContent = 'Restart run';
      secondary.hidden = false;
    } else if (s === 'cleared') {
      sTitle.textContent = `${sim.encounter.name} cleared`;
      sStars.innerHTML = starsHtml(sim.stars);
      sBody.textContent = `${sim.stats.kills} down · ${sim.score} pts`;
      const lastBoard = sim.encounterIndex + 1 >= CONFIG.run.encounters.length;
      primary.textContent = lastBoard ? 'Finish' : 'Next';
    } else if (s === 'over') {
      sTitle.textContent = 'Overrun';
      sBody.textContent = `${sim.score} pts · best ${best}`;
      primary.textContent = 'Try again';
    } else {
      sTitle.textContent = 'Run complete';
      sBody.textContent = `${sim.score} pts · best ${best}`;
      primary.textContent = 'Play again';
    }
  }

  return { update, consume, show, screen: () => current, best: () => best, place: (name) => say(name, 1800), toast: (text) => say(text, 1400) };
}
