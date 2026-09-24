// THE SETTINGS — what the player has asked the game to do differently, as
// one small record. Read the way the profile is read (`meta/profile.ts`):
// `unknown` in, a valid record out, field by field, so a corrupt or older
// save costs one switch and never the rest. Headless: `app/save.ts` is
// where it lives, `main.ts` is what applies it, and a screen only ever
// hands a new record back.
//
// Every setting here is a REAL switch — something the loop, the stage or
// the input reads live (docs/screens/settings.md: no dead toggles). A setting is
// never a number the player tunes; it names a choice, and `CONFIG` holds
// the numbers behind it (`input.drag`, `render.perf`).

import { CONFIG, LEVELS, type Level } from '../config.ts';
import { isObj } from './salvage.ts';

/** how far the shield moves for a thumb's travel (`CONFIG.input.drag`) */
export type DragFeel = keyof typeof CONFIG.input.drag;
/** the frame cap: sixty a second (`render.perf.fps`), or the display's own */
export type FrameRate = 'sixty' | 'display';
/** the quality tier: chosen by the screen, or pinned (`render.perf.tiers`) */
export type Quality = 'auto' | keyof typeof CONFIG.render.perf.tiers;

export interface Settings {
  /** the board pauses when the window loses focus or the tab is hidden —
   *  a phone put down. Off: it plays on. (A Relief board the unit holds
   *  plays on through a blur either way.) */
  pauseOnLeave: boolean;
  /** the frame's kick on a brute going down, a blast, a breach */
  shake: boolean;
  drag: DragFeel;
  frameRate: FrameRate;
  quality: Quality;
  /** THE SOUND, a level per bus (`CONFIG.audio.mix.levels` holds the gain
   *  behind each name): the effects (the shield, the ball, the horde), the
   *  air (the street), the music (the player's own tracks), the shell (taps
   *  and chimes) — and whether the music plays under a live board or waits
   *  for between boards. It was one three-way switch until 2026-09-21. */
  effects: Level;
  air: Level;
  music: Level;
  shell: Level;
  musicInPlay: boolean;
  /** THE LODGE'S RUNS GO TO THE STANDINGS (2026-09-23) — on until the player
   *  says otherwise. Leaving the standings turns it off, or the next run
   *  would silently make them a player again. Off, nothing is sent and
   *  whatever waited to be is held back; the standings are still READ. */
  standings: boolean;
}

export const DRAG_FEELS = Object.keys(CONFIG.input.drag) as DragFeel[];
export const FRAME_RATES: FrameRate[] = ['sixty', 'display'];
export const QUALITIES: Quality[] = ['auto', ...(Object.keys(CONFIG.render.perf.tiers) as (keyof typeof CONFIG.render.perf.tiers)[])];

export const defaultSettings = (): Settings => ({
  pauseOnLeave: true,
  shake: true,
  drag: 'normal',
  frameRate: 'sixty',
  quality: 'auto',
  effects: 'normal',
  air: 'normal',
  // the music under the game, not over it: quiet, and between boards
  music: 'quiet',
  shell: 'normal',
  musicInPlay: false,
  standings: true,
});

const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const oneOf = <T extends string>(v: unknown, of: readonly T[], d: T): T => (of.includes(v as T) ? v as T : d);

/** Any input at all → valid settings. Never throws, never returns null. */
export function readSettings(input: unknown): Settings {
  let raw = input;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) as unknown; } catch { return defaultSettings(); }
  }
  if (!isObj(raw)) return defaultSettings();
  const d = defaultSettings();
  return {
    pauseOnLeave: bool(raw.pauseOnLeave, d.pauseOnLeave),
    shake: bool(raw.shake, d.shake),
    drag: oneOf(raw.drag, DRAG_FEELS, d.drag),
    frameRate: oneOf(raw.frameRate, FRAME_RATES, d.frameRate),
    quality: oneOf(raw.quality, QUALITIES, d.quality),
    // the one switch this replaced is read once more, as the default the
    // four levels salvage against: 'effects' was the air off, 'off' was all
    effects: oneOf(raw.effects, LEVELS, raw.sound === 'off' ? 'off' : d.effects),
    air: oneOf(raw.air, LEVELS, raw.sound === 'off' || raw.sound === 'effects' ? 'off' : d.air),
    music: oneOf(raw.music, LEVELS, raw.sound === 'off' ? 'off' : d.music),
    shell: oneOf(raw.shell, LEVELS, raw.sound === 'off' ? 'off' : d.shell),
    musicInPlay: bool(raw.musicInPlay, d.musicInPlay),
    standings: bool(raw.standings, d.standings),
  };
}
