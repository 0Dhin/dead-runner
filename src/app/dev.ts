// DEV CONTROLS — keys for LOOKING at the game rather than playing it: any
// board, at any hour of the day, without editing a table or retyping a URL.
//
// Dev server only. `import.meta.env.DEV` is a compile-time constant, so the
// guard around `installDev` folds to `if (false)` in a deploy build and this
// module falls out of the bundle with it — nothing here ships, and nothing
// here needs to be written as though a player might find it.
//
// It has no UI of its own. What it did, it says through the HUD's own toast,
// which is why `npm run shots` is unaffected: the screen is untouched until a
// key is pressed, and the harness presses none of these.

import { CONFIG } from '../config.ts';

export interface Dev {
  /** how deep into the night the board on screen is, and open the night at a
   *  given depth instead */
  board(): number;
  open(i: number): void;
  /** wind the clock, in hours; the board keeps playing */
  wind(hours: number): void;
  /** re-aim the camera by a step: the pitch in degrees, and the far end's
   *  scale (`render.camera.farScale`) */
  view(dPitch: number, dFar: number): void;
}

const HELP = '[ ] or 1-9 · board of the night    , . · hour (with shift, six)    - = · camera pitch (with shift, the far end\'s scale)';

export function installDev(dev: Dev): void {
  // eslint-disable-next-line no-console -- the point of it is to be seen
  console.info(`%c zombie breakout %c ${HELP} `, 'background:#35e0c8;color:#000;font-weight:bold', '');
  const n = CONFIG.night.nodes;
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case '[': dev.open((dev.board() + n - 1) % n); return;
      case ']': dev.open((dev.board() + 1) % n); return;
      case ',': dev.wind(-1); return;
      case '.': dev.wind(1); return;
      case '<': dev.wind(-6); return;
      case '>': dev.wind(6); return;
      case '-': dev.view(-2, 0); return;
      case '=': dev.view(2, 0); return;
      case '_': dev.view(0, -0.04); return;
      case '+': dev.view(0, 0.04); return;
      default:
    }
    // 1-9 open a board directly; anything else is the game's or the page's
    const d = Number(e.key);
    if (Number.isInteger(d) && d >= 1 && d <= n) dev.open(d - 1);
  });
}
