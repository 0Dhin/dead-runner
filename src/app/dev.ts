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

import { typing } from './dom.ts';

export interface Dev {
  /** how deep into the night the board on screen is, and open the night at a
   *  given depth instead */
  board(): number;
  open(i: number): void;
  /** how many boards tonight's night is — the place's own, since
   *  2026-09-20, so the keys wrap at six on the Street and eight in the Park */
  length(): number;
  /** wind the clock, in hours; the board keeps playing */
  wind(hours: number): void;
  /** re-aim the camera by a step: the pitch in degrees, and the far end's
   *  scale (`render.camera.farScale`) */
  view(dPitch: number, dFar: number): void;
  /** one line of what the frame costs, for the readout `f` toggles */
  perf(): string;
  /** play the next (or previous) sound row, centred, and say which */
  audition(dir: number): string;
  /** the next music track */
  skip(): void;
}

const HELP = '[ ] or 1-9 · board of the night    , . · hour (with shift, six)    - = · camera pitch (with shift, the far end\'s scale)    f · frame cost    s S · the next or previous sound    m · the next track';

export function installDev(dev: Dev): void {
  // eslint-disable-next-line no-console -- the point of it is to be seen
  console.info(`%c zombie breakout %c ${HELP} `, 'background:#35e0c8;color:#000;font-weight:bold', '');
  // THE READOUT: what a frame costs, on the device it is running on — the
  // one measurement `render.perf` cannot make for itself. Dev DOM, styled
  // inline because it ships in no build and belongs to no screen.
  const readout = document.createElement('pre');
  readout.style.cssText = 'position:fixed;left:8px;bottom:8px;margin:0;padding:4px 6px;font:11px/1.3 monospace;color:#35e0c8;background:rgba(0,0,0,.55);border-radius:4px;pointer-events:none;z-index:99';
  readout.hidden = true;
  document.body.append(readout);
  setInterval(() => { if (!readout.hidden) readout.textContent = dev.perf(); }, 500);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    switch (e.key) {
      case '[': dev.open((dev.board() + dev.length() - 1) % dev.length()); return;
      case ']': dev.open((dev.board() + 1) % dev.length()); return;
      case ',': dev.wind(-1); return;
      case '.': dev.wind(1); return;
      case '<': dev.wind(-6); return;
      case '>': dev.wind(6); return;
      case '-': dev.view(-2, 0); return;
      case '=': dev.view(2, 0); return;
      case '_': dev.view(0, -0.04); return;
      case '+': dev.view(0, 0.04); return;
      case 'f': readout.hidden = !readout.hidden; return;
      case 's': dev.audition(1); return;
      case 'S': dev.audition(-1); return;
      case 'm': dev.skip(); return;
      default:
    }
    // 1-9 open a board directly; anything else is the game's or the page's
    const d = Number(e.key);
    if (Number.isInteger(d) && d >= 1 && d <= dev.length()) dev.open(d - 1);
  });
}
