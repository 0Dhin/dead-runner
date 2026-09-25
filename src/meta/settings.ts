// The settings, one small record salvaged field by field like the profile, so
// a corrupt save costs one switch. `main.ts` applies it. Every setting is a
// real switch something reads live (no dead toggles), and names a choice;
// `CONFIG` holds the numbers behind it. See docs/screens/settings.md.

import { CONFIG, LEVELS, type Level } from '../config.ts';
import { isObj } from './salvage.ts';

/** how far the shield moves for a thumb's travel (`CONFIG.input.drag`) */
export type DragFeel = keyof typeof CONFIG.input.drag;
export type FrameRate = 'sixty' | 'display';
export type Quality = 'auto' | keyof typeof CONFIG.render.perf.tiers;

export interface Settings {
  /** the board pauses when the window loses focus or the tab is hidden (a
   *  Relief board the unit holds plays on through a blur either way) */
  pauseOnLeave: boolean;
  shake: boolean;
  drag: DragFeel;
  frameRate: FrameRate;
  quality: Quality;
  /** a level per bus (`CONFIG.audio.mix.levels` holds each gain): effects,
   *  air, music, shell; and whether the music plays under a live board */
  effects: Level;
  air: Level;
  music: Level;
  shell: Level;
  musicInPlay: boolean;
  /** the Lodge's runs go to the standings. Leaving the standings turns it
   *  off, or the next run would silently make the player again. Off, nothing
   *  is sent; the standings are still read */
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
    // the old single `sound` switch is the default the levels salvage
    // against: 'effects' meant the air off, 'off' meant all
    effects: oneOf(raw.effects, LEVELS, raw.sound === 'off' ? 'off' : d.effects),
    air: oneOf(raw.air, LEVELS, raw.sound === 'off' || raw.sound === 'effects' ? 'off' : d.air),
    music: oneOf(raw.music, LEVELS, raw.sound === 'off' ? 'off' : d.music),
    shell: oneOf(raw.shell, LEVELS, raw.sound === 'off' ? 'off' : d.shell),
    musicInPlay: bool(raw.musicInPlay, d.musicInPlay),
    standings: bool(raw.standings, d.standings),
  };
}
