// THE SETTINGS RECORD (2026-09-18): read like the profile — `unknown` in, a
// valid record out, one field at a time — so a corrupt or older save costs
// one switch and never the rest.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { DRAG_FEELS, QUALITIES, defaultSettings, readSettings } from '../src/meta/settings.ts';
import { LEVELS } from '../src/config.ts';

describe('the settings', () => {
  it('defaults are the game as shipped: pause on leaving, shake, a normal hand, sixty a second, auto quality, the music quiet and between boards', () => {
    expect(defaultSettings()).toEqual({ pauseOnLeave: true, shake: true, drag: 'normal', frameRate: 'sixty', quality: 'auto', effects: 'normal', air: 'normal', music: 'quiet', shell: 'normal', musicInPlay: false, standings: true });
    expect(CONFIG.input.drag[defaultSettings().drag]).toBe(1);
  });

  it('anything at all reads to a valid record', () => {
    for (const raw of [undefined, null, 0, 'garbage', '{"pauseOnLeave":', [], { v: 9 }]) expect(readSettings(raw)).toEqual(defaultSettings());
  });

  it('salvages field by field: a bad value costs one switch', () => {
    const s = readSettings({ pauseOnLeave: false, shake: 'yes', drag: 'heavy', frameRate: 'fast', quality: 'phone', music: 'deafening', air: 'quiet' });
    expect(s).toEqual({ pauseOnLeave: false, shake: true, drag: 'heavy', frameRate: 'sixty', quality: 'phone', effects: 'normal', air: 'quiet', music: 'quiet', shell: 'normal', musicInPlay: false, standings: true });
    expect(readSettings({ effects: 'off', musicInPlay: true })).toMatchObject({ effects: 'off', musicInPlay: true });
    expect(readSettings(JSON.stringify({ shake: false })).shake).toBe(false);
    expect(readSettings({ standings: false }).standings).toBe(false);
  });

  it('the choices are the tables\' own keys', () => {
    expect(DRAG_FEELS).toEqual(Object.keys(CONFIG.input.drag));
    expect(QUALITIES).toEqual(['auto', ...Object.keys(CONFIG.render.perf.tiers)]);
    expect(LEVELS).toEqual(Object.keys(CONFIG.audio.mix.levels));
  });

  it('the one sound switch it replaced is read as the default the levels salvage against', () => {
    expect(readSettings({ sound: 'full' })).toMatchObject({ effects: 'normal', air: 'normal', music: 'quiet', shell: 'normal' });
    expect(readSettings({ sound: 'effects' })).toMatchObject({ effects: 'normal', air: 'off', music: 'quiet', shell: 'normal' });
    expect(readSettings({ sound: 'off' })).toMatchObject({ effects: 'off', air: 'off', music: 'off', shell: 'off' });
    // a level written since outranks it
    expect(readSettings({ sound: 'off', air: 'loud' }).air).toBe('loud');
  });
});
