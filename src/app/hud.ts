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
// comparing is the point. The board's title: read once, so it is a toast at
// the opening now. "N left": the horde is on screen, and the hairline says
// what it cannot. The pierce and blast chips: the ball's glow and the
// paddle's notches ARE the readout, and a chip was a second copy of it. The
// emoji hearts: they render differently on every device and read cheap
// beside a diorama that was art-directed.
//
// The SCREENS are not here. They live on the shell (`ui/shell.ts`); this file
// owns only what sits over the board while it is being played. There is no
// pause button: the top edge is the gesture (`CONFIG.input.topEdge`).

import { CONFIG, type DropKind } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { el } from '../ui/el.ts';
import { hhmm } from '../ui/format.ts';

export interface Hud {
  /** per frame. `hour` is the sky's clock, which is the scenery's to know */
  update(sim: Sim, dtMs: number, hour: number): void;
  /** the board's name, said once as the board is revealed — a toast, never
   *  a title. The night is the RUN's to know (`meta/run.ts`), so it is told.
   *  On arriving somewhere new the place is named over it, on the same card:
   *  two cards in a row were one card nobody read. */
  board(text: string, sub?: string): void;
  consume(sim: Sim): void;
  /** …and anything else worth a line for a moment (the dev keys use it) */
  toast(text: string): void;
  /** WHO HOLDS THE SHIELD, under the hour, on a Relief night: the unit,
   *  you, or the unit standing down for a board it has not held. `null`
   *  on any other night. */
  watch(text: string | null): void;
}

const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];
const DROP_LABEL: Record<DropKind, string> = { multi: 'MULTI-BALL', pierce: 'PIERCE', blast: 'BLAST ARMED' };
/** lives marks built once; a Stitched perk can take a run one past the sheet */
const MARKS = CONFIG.run.lives + 2;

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
  const hud = el('div', { class: 'hud', id: 'hud' }, progress, margin);
  const toastLine = el('span', 'toast__line');
  const toastSub = el('span', 'toast__sub');
  const toast = el('div', { class: 'toast', 'aria-live': 'polite' }, toastLine, toastSub);
  document.body.append(hud, toast);

  const last = { score: -1, hour: '', lives: -1, max: -1, left: -1, flight: false, watch: null as string | null };
  let toastUntil = 0;
  let now = 0;

  /** one card at a time, the newest winning — a second line under it when
   *  the moment has two things to say */
  function say(text: string, ms = 1100, sub = ''): void {
    toastLine.textContent = text;
    toastSub.textContent = sub;
    toastSub.hidden = sub === '';
    toast.classList.add('show');
    toastUntil = now + ms;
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
    const left = sim.zombieCount > 0 ? sim.remaining() / sim.zombieCount : 0;
    const pct = Math.round(left * 100);
    if (pct !== last.left) { last.left = pct; bar.style.width = `${pct}%`; }
    const flight = sim.inFlight();
    if (flight !== last.flight) { last.flight = flight; hud.classList.toggle('hud--flight', flight); }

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
        // the Keeper's save, said the moment it lands — the one event on
        // the shield worth a word, because it is the one you did not expect
        case 'dive': say('SAVE', 900); break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    board: (text, sub) => (sub ? say(sub, 2000, text) : say(text, 1500)),
    toast: (text) => say(text, 1400),
    watch(text) {
      if (text === last.watch) return;
      last.watch = text;
      watch.hidden = text === null;
      watch.textContent = text ?? '';
    },
  };
}
