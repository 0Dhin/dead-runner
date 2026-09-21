// THE SETTINGS — what the player has asked the game to do differently, as
// one small record. Read the way the profile is read (`meta/profile.ts`):
// `unknown` in, a valid record out, field by field, so a corrupt or older
// save costs one switch and never the rest. Headless: `app/save.ts` is
// where it lives, `main.ts` is what applies it, and a screen only ever
// hands a new record back.
//
// Every setting here is a REAL switch — something the loop, the stage or
// the input reads live (docs/ui.md W21: no dead toggles). A setting is
// never a number the player tunes; it names a choice, and `CONFIG` holds
// the numbers behind it (`input.drag`, `render.perf`).

import { CONFIG, SOUND_LEVELS, type SoundLevel } from '../config.ts';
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
  /** everything, the effects without the air, or silence — a choice, and
   *  `CONFIG.audio.mix.levels` holds the bus gains behind each */
  sound: SoundLevel;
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
  sound: 'full',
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
    sound: oneOf(raw.sound, SOUND_LEVELS, d.sound),
  };
}
