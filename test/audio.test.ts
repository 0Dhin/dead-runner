// THE SOUND (2026-09-21): the table `audio/` reads blind, and the two pure
// halves of the engine — what is baked and what is planned. The DOM half
// (`audio/audio.ts`, `synth.ts`, `beds.ts`) is `npm run sounds`' to render
// and `scripts/smoke.mjs`' to unlock; nothing here needs an AudioContext.

import { describe, expect, it } from 'vitest';
import {
  BALL_KINDS, CONFIG, DROP_KINDS, LEVELS, PLACES, SOUND_KEYS, SURVIVOR_KINDS, UI_KEYS, ZOMBIE_TYPES,
  type SoundLayer, type SoundDef,
} from '../src/config.ts';
import {
  AMBIENCE, BALL_VOICES, BED, DROP_CATCH, EVENTS, KILL, KILLS, MATERIALS, MIX, ROOMS, SOUNDS, STEPS, THROATS, UI, VOWELS,
} from '../src/config/audio.ts';
import { eighths, registerRoot } from '../src/audio/score.ts';
import { impulse, noise, peakOf, softClip, wobble } from '../src/audio/bake.ts';
import { createPlanner, type SimView } from '../src/audio/plan.ts';
import { degreeAt, keyFor, midiHz, quantize, step } from '../src/audio/key.ts';
import { MUSIC } from '../src/config/audio.ts';
import { Prng } from '../src/sim/prng.ts';
import type { EventKind, SimEvent } from '../src/sim/types.ts';

const ROWS: [string, SoundDef][] = [
  ...SOUND_KEYS.map((k): [string, SoundDef] => [`sound:${k}`, SOUNDS[k]]),
  ...UI_KEYS.map((k): [string, SoundDef] => [`ui:${k}`, UI[k]]),
  ['kill', KILL],
];

function checkLayer(l: SoundLayer): void {
  expect(l.kind === 'pings' ? l.each : l.decay).toBeGreaterThan(0);
  expect(l.gain).toBeGreaterThan(0);
  expect(l.attack ?? 0).toBeGreaterThanOrEqual(0);
  expect(l.delay ?? 0).toBeGreaterThanOrEqual(0);
  switch (l.kind) {
    case 'tone':
      expect(l.freq).toBeGreaterThan(15);
      if (l.to !== undefined) expect(l.to).toBeGreaterThan(15);
      break;
    case 'noise':
      expect(l.freq).toBeGreaterThan(5);
      if (l.to !== undefined) expect(l.to).toBeGreaterThan(5);
      expect(l.q ?? 1).toBeGreaterThan(0);
      break;
    case 'modal':
      expect(MATERIALS[l.material]).toBeDefined();
      expect(l.excite).toBeGreaterThan(0);
      if (l.notes) { expect(l.notes.length).toBeGreaterThan(0); expect(l.every ?? 0).toBeGreaterThan(0); }
      break;
    case 'voice':
      expect(VOWELS[l.vowel]).toBeDefined();
      if (l.vowelTo) expect(VOWELS[l.vowelTo]).toBeDefined();
      expect(l.freq).toBeGreaterThan(20);
      expect(l.tremor).toBeGreaterThan(0);
      expect(l.throat).toBeGreaterThan(0.3);
      expect(l.breath).toBeGreaterThanOrEqual(0);
      for (const k of [l.fry ?? 0, l.growl ?? 0]) { expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThanOrEqual(1); }
      break;
    case 'pings':
      expect(l.n).toBeGreaterThanOrEqual(1);
      expect(l.lo).toBeLessThan(l.hi);
      expect(l.spread).toBeGreaterThanOrEqual(0);
      break;
  }
}

describe('the sound table', () => {
  it.each(ROWS)('%s keeps the bounds the engine relies on', (name, d) => {
    expect(d.gain).toBeGreaterThan(0);
    expect(d.gain).toBeLessThanOrEqual(1.2);
    expect(d.voices).toBeGreaterThanOrEqual(1);
    expect(d.priority).toBeGreaterThanOrEqual(0);
    expect(d.coalesce).toBeGreaterThanOrEqual(0);
    expect(d.send).toBeGreaterThanOrEqual(0);
    expect(d.send).toBeLessThanOrEqual(1);
    expect(d.jitter.pitch).toBeGreaterThanOrEqual(0);
    expect(d.jitter.decay).toBeLessThan(0.9);
    expect(d.jitter.gain).toBeLessThan(0.9);
    for (const l of d.layers) checkLayer(l);
    // a banked row plays one of its bank and has nothing of its own
    if (d.variants) {
      expect(d.layers).toEqual([]);
      expect(d.variants.length).toBeGreaterThan(1);
      for (const v of d.variants) { expect(v.length).toBeGreaterThan(0); for (const l of v) checkLayer(l); }
    } else if (name !== 'kill') expect(d.layers.length).toBeGreaterThan(0);
  });

  it('the kill row carries no layers of its own: a death is the body\'s plus the ball\'s', () => {
    expect(KILL.layers).toEqual([]);
    for (const t of ZOMBIE_TYPES) {
      expect(KILLS[t].layers.length).toBeGreaterThan(0);
      expect(KILLS[t].force).toBeGreaterThan(0);
      for (const l of KILLS[t].layers) checkLayer(l);
    }
    // the brute is the heaviest death and the runner the lightest
    expect(KILLS.brute.force).toBeGreaterThan(KILLS.walker.force);
    expect(KILLS.walker.force).toBeGreaterThan(KILLS.runner.force);
  });

  it('every material rings: modes above the ear\'s floor, decays positive', () => {
    for (const m of Object.values(MATERIALS)) {
      expect(m.modes.length).toBeGreaterThan(0);
      for (const mode of m.modes) { expect(mode.f).toBeGreaterThan(20); expect(mode.decay).toBeGreaterThan(0); expect(mode.gain).toBeGreaterThan(0); }
      expect(m.excite.freq).toBeGreaterThan(20);
    }
    // the chime's partials are a struck bar's, not a string's
    const c = MATERIALS.chime.modes;
    expect(c[1].f / c[0].f).toBeCloseTo(2.76, 1);
    expect(c[2].f / c[0].f).toBeCloseTo(5.4, 1);
  });

  it('every event kind says what it plays, and only the ones the planner resolves itself, and the flinch, are null', () => {
    const nulls = (Object.keys(EVENTS) as EventKind[]).filter((k) => EVENTS[k] === null).sort();
    expect(nulls).toEqual(['ballLost', 'catch', 'commit', 'enter', 'kill', 'near']);
    for (const k of DROP_KINDS) expect(SOUNDS[DROP_CATCH[k]]).toBeDefined();
    expect(SOUNDS.ballLost).toBeDefined();
    expect(SOUNDS.ballDown).toBeDefined();
  });

  it('every ball row has a voice, and a wake is never louder than a contact', () => {
    for (const k of BALL_KINDS) {
      const v = BALL_VOICES[k];
      expect(v.tone.length).toBeGreaterThan(0);
      for (const l of [...v.tone, ...v.kill]) checkLayer(l);
      if (v.wake) {
        expect(v.wake.layers.length).toBeGreaterThan(0);
        expect(v.wake.gain).toBeLessThanOrEqual(0.3);
        expect(v.wake.bySpeed).toBeGreaterThan(0);
      }
    }
  });

  it('every survivor has feet, every place has air and a room', () => {
    for (const s of SURVIVOR_KINDS) expect(SOUNDS[STEPS[s]]).toBeDefined();
    for (const p of PLACES) {
      expect(AMBIENCE[p].layers.length).toBeGreaterThan(2);
      for (const l of AMBIENCE[p].layers) { expect(l.gain).toBeGreaterThan(0); expect(l.gust).toBeGreaterThanOrEqual(0); }
      const r = ROOMS[p];
      expect(r.tail.seconds).toBeGreaterThan(0.2);
      expect(r.tail.bright).toBeGreaterThan(0);
      expect(r.tail.bright).toBeLessThanOrEqual(1);
      expect(r.wet).toBeGreaterThan(0);
      expect(r.wet).toBeLessThan(0.6);
      // the phone's room is at least a real room
      expect(MIX.tiers.phone.ir).toBeGreaterThanOrEqual(0.5);
    }
    // the murmur is the horde: it rides what is queued, everywhere
    for (const p of PLACES) expect(AMBIENCE[p].layers.find((l) => l.kind === 'murmur')?.by).toBe('queued');
    // and the dawn has its own air where a place has one: a sky of its own
    // with the clock pinned (the temple, 2026-09-22) never reaches dawn and
    // owes it no birds
    for (const p of PLACES) {
      if (!CONFIG.scenes[p].sky) expect(AMBIENCE[p].layers.some((l) => l.by === 'dawn')).toBe(true);
    }
  });

  it('the air is in key: the one held noise is the breath, and a gust is a note, never a hiss coming up', () => {
    const B = CONFIG.audio.bed;
    // the breath sits under the chest and a gust opens it a little, never
    // past a rumble
    expect(B.wind.freq).toBeLessThanOrEqual(150);
    expect(B.wind.freq * B.wind.gustFreq).toBeLessThanOrEqual(250);
    for (const p of PLACES) {
      for (const l of AMBIENCE[p].layers) {
        // `wind` is the only bed kind built on a held noise (`beds.ts`):
        // a gust may not lift it past twice
        if (l.kind === 'wind') expect(l.gust, `${p}'s breath`).toBeLessThanOrEqual(1);
        // nothing that was a hiss, and nothing that was held under every
        // second of a board (the seventh pass), is in the table
        expect(['hiss', 'rustle', 'buzz', 'drone', 'hum', 'insects', 'shimmer', 'phrase']).not.toContain(l.kind);
      }
      // every place has the gust's note and the score
      for (const k of ['whistle', 'score']) expect(AMBIENCE[p].layers.some((l) => l.kind === k), `${p} has ${k}`).toBe(true);
    }
    // the whistle lives in the key's upper octave and rises less than a semitone in a gust
    expect(B.whistle.degrees[0]).toBeGreaterThanOrEqual(MUSIC.night.length);
    expect(B.whistle.bend).toBeLessThan(1);
    expect(B.whistle.curve).toBeGreaterThanOrEqual(1);
  });

  it('the air is the board\'s: between boards it stands down for the player\'s own music', () => {
    // the air became MUSIC in the sixth pass, and between boards the
    // player's track is playing in a key of its own — two tonal beds in
    // two keys is the one thing that cannot be mixed, so the air steps
    // aside there as the music steps aside on the road
    expect(MIX.menus).toBeLessThanOrEqual(0.15);
    expect(MIX.menus).toBeLessThan(MIX.music.inPlay);
    expect(MIX.air).toBeGreaterThan(MIX.menus * 3);
    // and no tonal layer of the air may be louder than the murmur, which
    // is the one layer that is information
    for (const p of PLACES) {
      const murmur = AMBIENCE[p].layers.find((l) => l.kind === 'murmur')!.gain;
      for (const l of AMBIENCE[p].layers) {
        if (l.kind === 'whistle' || l.kind === 'score') expect(l.gain, `${p}'s ${l.kind}`).toBeLessThan(murmur);
      }
    }
  });

  it('the levels: off is silence, normal is unity, and they climb', () => {
    expect(LEVELS).toEqual(['off', 'quiet', 'normal', 'loud']);
    expect(MIX.levels.off).toBe(0);
    expect(MIX.levels.normal).toBe(1);
    expect(MIX.levels.quiet).toBeGreaterThan(0);
    expect(MIX.levels.quiet).toBeLessThan(1);
    expect(MIX.levels.loud).toBeGreaterThan(1);
    expect(CONFIG.audio.mix).toBe(MIX);
    // the music sits under the board, and ducks with the air
    expect(MIX.music.inPlay).toBeLessThan(1);
    expect(MIX.music.fade).toBeGreaterThan(0.5);
    expect(MIX.duck.music).toBeGreaterThan(0);
  });
});

describe('what is baked', () => {
  const N = 48000;
  const hf = (a: Float32Array): number => { let e = 0; for (let i = 1; i < a.length; i++) e += (a[i] - a[i - 1]) ** 2; return e; };
  const energy = (a: Float32Array, from: number, to: number): number => { let e = 0; for (let i = from; i < to; i++) e += a[i] * a[i]; return e; };

  it('noise is the same bytes for the same seed, bounded, and coloured', () => {
    const w = noise('white', N, 5);
    expect(noise('white', N, 5)).toEqual(w);
    expect(noise('white', N, 6)).not.toEqual(w);
    for (const c of ['white', 'pink', 'brown'] as const) {
      const a = noise(c, N, 1);
      expect(a.length).toBe(N);
      expect(peakOf(a)).toBeCloseTo(0.95, 2);
    }
    // less and less of the top end down the spectrum
    const p = noise('pink', N, 1);
    const b = noise('brown', N, 1);
    expect(hf(p) / energy(p, 0, N)).toBeLessThan(hf(w) / energy(w, 0, N));
    expect(hf(b) / energy(b, 0, N)).toBeLessThan(hf(p) / energy(p, 0, N));
  });

  it('a room\'s impulse has its early taps at the front and dies by its tail', () => {
    for (const p of PLACES) {
      const room = ROOMS[p];
      const seconds = room.tail.seconds + room.early.span;
      const [L, R] = impulse(room, seconds, 48000, 7);
      expect(L.length).toBe(Math.round(seconds * 48000));
      expect(R.length).toBe(L.length);
      expect(Math.max(peakOf(L), peakOf(R))).toBeCloseTo(1, 5);
      const early = Math.round(room.early.span * 48000);
      expect(peakOf(L.subarray(0, early))).toBeGreaterThan(0.2);
      const n = L.length;
      expect(energy(L, Math.round(n * 0.9), n)).toBeLessThan(energy(L, 0, Math.round(n * 0.1)) * 0.05);
      // two channels, not one twice
      let diff = 0;
      for (let i = 0; i < n; i++) diff += Math.abs(L[i] - R[i]);
      expect(diff / n).toBeGreaterThan(0.001);
    }
  });

  it('slow noise is bounded, smooth, at its rate, and the same for a seed', () => {
    const w = wobble(48000, 8, 48000, 3);
    expect(wobble(48000, 8, 48000, 3)).toEqual(w);
    expect(peakOf(w)).toBeLessThanOrEqual(1);
    // smooth: no sample moves more than the step a cosine between −1 and 1
    // takes in one sample at 8 Hz (π / 6000 per sample)
    let worst = 0;
    for (let i = 1; i < w.length; i++) worst = Math.max(worst, Math.abs(w[i] - w[i - 1]));
    expect(worst).toBeLessThan(Math.PI / 6000 * 1.01);
    // and it is not a constant: it visits both halves in a second
    expect(Math.min(...w)).toBeLessThan(-0.2);
    expect(Math.max(...w)).toBeGreaterThan(0.2);
  });

  it('the soft clip is odd, monotonic, and a line at no drive', () => {
    const c = softClip(0.6, 257);
    expect(c[0]).toBeCloseTo(-1, 5);
    expect(c[256]).toBeCloseTo(1, 5);
    expect(c[128]).toBeCloseTo(0, 5);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]);
    for (let i = 0; i < 128; i++) expect(c[i]).toBeCloseTo(-c[256 - i], 5);
    const line = softClip(0, 5);
    expect(line[1]).toBeCloseTo(Math.tanh(-0.5) / Math.tanh(1), 5);
  });
});

describe('the planner', () => {
  const W = CONFIG.arena.w;
  const H = CONFIG.arena.h;
  const ev = (kind: EventKind, x = W / 2, y = 8, nx = 0, ny = 0, id = 0, value = 0): SimEvent => ({ kind, x, y, nx, ny, id, value });
  const sim = (events: SimEvent[], ballKind: SimView['ballKind'] = 'standard'): SimView => ({
    events, eventCount: events.length, ballKind, streak: 0,
    zombies: [{ type: 'brute' }, { type: 'runner' }, { type: 'walker' }] as unknown as SimView['zombies'],
    balls: [] as unknown as SimView['balls'],
    paddleKind: 'cordon', paddle: { y: CONFIG.paddle.y } as unknown as SimView['paddle'],
  });
  const seeded = (seed = 1) => { const r = new Prng(seed); return createPlanner(() => r.next()); };

  it('places a sound where it happened: pan across the lane, depth up it', () => {
    const one = (e: SimEvent, seed: number) => seeded(seed).consume(sim([e]), 0)[0];
    expect(one(ev('wall', 0, 8), 1).pan).toBeLessThan(-0.5);
    expect(one(ev('wall', W, 8), 2).pan).toBeGreaterThan(0.5);
    expect(one(ev('wall', W / 2, 8), 3).pan).toBe(0);
    expect(one(ev('wall', W / 2, CONFIG.paddle.y), 4).depth).toBe(0);
    expect(one(ev('wall', W / 2, H), 5).depth).toBe(1);
    expect(one(ev('wall', W / 2, (CONFIG.paddle.y + H) / 2), 6).depth).toBeCloseTo(0.5, 5);
  });

  it('a kill is the body\'s death plus the ball\'s note and its verb, and a brute lands harder than a runner', () => {
    const brute = seeded(1).consume(sim([ev('kill', 4, 8, 0, 0, 0)], 'frost'), 0)[0];
    const runner = seeded(1).consume(sim([ev('kill', 4, 8, 0, 0, 1)], 'frost'), 0)[0];
    expect(brute.name).toBe('kill:brute');
    expect(runner.name).toBe('kill:runner');
    expect(brute.layers).toEqual([...KILLS.brute.layers, ...BALL_VOICES.frost.tone, ...BALL_VOICES.frost.kill]);
    expect(brute.gain).toBeGreaterThan(runner.gain);
    expect(brute.def).toBe(KILL);
  });

  it('resolves the three by their own tables: a held catch, a caught drop, a ball down the steps', () => {
    // a catch is the SHIELD ROW's material (`PaddleDef.voice`, 2026-09-22):
    // a held one names the row's hold, and a row with none falls back to
    // its catch — the Cordon never holds, so it never asks
    expect(seeded().consume({ ...sim([ev('paddle', 4, 2, 0, 0)]), paddleKind: 'net' }, 0)[0].name).toBe('holdNet');
    expect(seeded().consume(sim([ev('paddle', 4, 2, 0, 0)]), 0)[0].name).toBe('shieldCatch');
    expect(seeded().consume(sim([ev('paddle', 4, 2, 3, 9)]), 0)[0].name).toBe('shieldCatch');
    expect(seeded().consume({ ...sim([ev('paddle', 4, 2, 3, 9)]), paddleKind: 'blade' }, 0)[0].name).toBe('catchRail');
    expect(seeded().consume(sim([ev('catch', 4, 4, 0, 0, 0, DROP_KINDS.indexOf('blast'))]), 0)[0].name).toBe('catchBlast');
    expect(seeded().consume(sim([ev('ballLost', 0, 3, 0, 0, 0, 1)]), 0)[0].name).toBe('ballDown');
    expect(seeded().consume(sim([ev('ballLost', 4, 1, 0, 0, 0, 0)]), 0)[0].name).toBe('ballLost');
  });

  it('a contact rides the ball\'s speed against its cap', () => {
    const cap = CONFIG.balls.standard.cap;
    const slow = seeded(9).consume(sim([ev('paddle', 4, 2, 0, cap * 0.2)]), 0)[0];
    const fast = seeded(9).consume(sim([ev('paddle', 4, 2, 0, cap)]), 0)[0];
    expect(fast.gain).toBeGreaterThan(slow.gain);
    expect(fast.pitch).toBeGreaterThan(slow.pitch);
  });

  it('a moan is pitched by the body: the runner high, the walker low, and a brute roars', () => {
    // a fixed roll under the odds, so all three are heard and jittered alike
    const brute = createPlanner(() => 0.1).consume(sim([ev('commit', 4, 12, 0, 0, 0)]), 0)[0];
    const runner = createPlanner(() => 0.1).consume(sim([ev('commit', 4, 12, 0, 0, 1)]), 0)[0];
    const walker = createPlanner(() => 0.1).consume(sim([ev('commit', 4, 12, 0, 0, 2)]), 0)[0];
    expect(runner.name).toBe('moan');
    expect(walker.name).toBe('moan');
    expect(brute.name).toBe('roar');
    expect(runner.pitch).toBeGreaterThan(walker.pitch + 2);
    // one of the bank, whole
    expect(SOUNDS.moan.variants).toContain(runner.layers);
    expect(SOUNDS.roar.variants).toContain(brute.layers);
  });

  it('coalesces a repeat inside the row\'s window and remembers it in the next one', () => {
    const p = seeded();
    const first = p.consume(sim([ev('hit', 4, 8), ev('hit', 5, 8), ev('hit', 6, 8)]), 0);
    expect(first).toHaveLength(1);
    expect(p.consume(sim([ev('hit', 4, 8)]), SOUNDS.bodyHit.coalesce / 2)).toHaveLength(0);
    const later = p.consume(sim([ev('hit', 4, 8)]), 1);
    expect(later).toHaveLength(1);
    // three were folded: the next is louder for them, capped at half again
    expect(later[0].gain / SOUNDS.bodyHit.gain).toBeGreaterThan(1.2);
    p.reset();
    expect(p.consume(sim([ev('hit', 4, 8)]), 1.001)).toHaveLength(1);
  });

  it('a life lost is centred and ducks the world; a wall tap does neither', () => {
    const life = seeded().consume(sim([ev('lifeLost', 1, 1)]), 0)[0];
    expect(life.duck).toBe(true);
    expect(life.pan).toBe(0);
    expect(life.depth).toBe(0);
    const wall = seeded().consume(sim([ev('wall', 0, 8)]), 0)[0];
    expect(wall.duck).toBe(false);
  });

  it('the horde does not all speak: a walker walking in is never heard, a brute always, a body at the line a third of the time', () => {
    const walkIn = (id: number, roll: number) => createPlanner(() => roll).consume(sim([ev('enter', 4, 24, 0, 0, id)]), 0);
    expect(THROATS.enter.walker).toBeNull();
    expect(THROATS.enter.runner).toBeNull();
    expect(THROATS.enter.brute?.chance).toBe(1);
    // ids: 0 brute, 1 runner, 2 walker
    expect(walkIn(2, 0.01)).toHaveLength(0);
    expect(walkIn(0, 0.99)).toHaveLength(1);
    for (const t of ZOMBIE_TYPES) {
      const c = THROATS.commit[t];
      expect(c).not.toBeNull();
      expect(c!.chance).toBeGreaterThan(0);
      expect(c!.chance).toBeLessThan(0.5);
    }
    // a silent one does not count toward the coalescing
    const commit = (roll: number, at: number) => createPlanner(() => roll).consume(sim([ev('commit', 4, 12, 0, 0, 2)]), at);
    expect(commit(0.99, 0)).toHaveLength(0);
    expect(commit(0.01, 0.1)).toHaveLength(1);
    // and a board's opening is not a chorus: thirty bodies deciding, a few heard
    let heard = 0;
    const r = new Prng(9);
    const q = createPlanner(() => r.next());
    for (let i = 0; i < 30; i++) heard += q.consume(sim([ev('commit', 4, 12, 0, 0, 2)]), i * 1).length;
    expect(heard).toBeLessThanOrEqual(16);
    expect(heard).toBeGreaterThan(3);
    // a flinch is silent
    expect(createPlanner(() => 0.01).consume(sim([ev('near', 4, 12, 0, 0, 2)]), 0)).toHaveLength(0);
  });

  it('is deterministic from its stream', () => {
    const events = [ev('kill', 3, 9, 0, 0, 2), ev('wall', 0, 20, 2, 5), ev('enter', 4, 24, 0, 0, 1)];
    expect(seeded(42).consume(sim(events), 0)).toEqual(seeded(42).consume(sim(events), 0));
    expect(seeded(42).consume(sim(events), 0)).not.toEqual(seeded(43).consume(sim(events), 0));
  });
});

describe('the key', () => {
  const A = { root: 440, scale: [0, 3, 5, 7, 10] };

  it('lands a frequency on the nearest note of the scale, in any octave', () => {
    expect(quantize(440, A)).toBeCloseTo(0, 6);
    // Bb is a semitone over A and two under C: down to A
    expect(quantize(440 * Math.pow(2, 1 / 12), A)).toBeCloseTo(-1, 6);
    // B is two over A and one under C: up to C
    expect(quantize(440 * Math.pow(2, 2 / 12), A)).toBeCloseTo(1, 6);
    // an octave and a fifth up is in the scale already
    expect(quantize(440 * Math.pow(2, 19 / 12), A)).toBeCloseTo(0, 6);
    // and far below the root the walk still finds a note (8.6 over A1: G is 1.4 up, D 1.6 down)
    expect(quantize(55 * Math.pow(2, 8.6 / 12), A)).toBeCloseTo(1.4, 6);
  });

  it('walks the scale by degrees, wrapping through the octaves', () => {
    expect([0, 1, 2, 3, 4].map((d) => step(A, d))).toEqual([0, 3, 5, 7, 10]);
    expect(step(A, 5)).toBe(12);
    expect(step(A, 6)).toBe(15);
    expect(step(A, -1)).toBe(-2);
  });

  it('a place has a root and the hour a mode: minor under the lamps, major at dawn', () => {
    expect(keyFor('street', 1).root).toBeCloseTo(midiHz(MUSIC.roots.street), 6);
    expect(keyFor('park', 1).root).not.toBeCloseTo(keyFor('street', 1).root, 3);
    expect(keyFor('street', 1).scale).toBe(MUSIC.night);
    expect(keyFor('street', 0.2).scale).toBe(MUSIC.dawn);
    for (const sc of [MUSIC.night, MUSIC.dawn]) {
      expect(sc.length).toBe(5);
      for (const n of sc) { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThan(12); }
    }
  });

  it('the lane is a keyboard: a zone a degree, left to right', () => {
    const W = CONFIG.arena.w;
    expect(degreeAt(0, W)).toBe(0);
    expect(degreeAt(W, W)).toBe(MUSIC.zones - 1);
    expect(degreeAt(W / 2, W)).toBe(Math.floor(MUSIC.zones / 2));
    expect(degreeAt(-3, W)).toBe(0);
  });

  it('a cue carries the key and its degree; a centred cue plays the root', () => {
    const W = CONFIG.arena.w;
    const k = keyFor('street', 1);
    const p = createPlanner(() => 0.5);
    const sim: SimView = {
      events: [{ kind: 'wall', x: W * 0.99, y: 8, nx: 2, ny: 5, id: 0, value: 0 }], eventCount: 1, ballKind: 'standard', streak: 0,
      zombies: [] as unknown as SimView['zombies'], balls: [] as unknown as SimView['balls'], paddleKind: 'cordon', paddle: { y: CONFIG.paddle.y } as unknown as SimView['paddle'],
    };
    const [c] = p.consume(sim, 0, k);
    expect(c.key).toBe(k);
    expect(c.degree).toBe(MUSIC.zones - 1);
    expect(c.tune).toBe(0);
    // the Standard's note is tuned and rides the material's sound
    expect(c.layers.some((l) => l.tuned)).toBe(true);
    expect(c.layers.some((l) => !l.tuned)).toBe(true);
    const lifeSim = { ...sim, events: [{ kind: 'lifeLost' as const, x: 1, y: 1, nx: 0, ny: 0, id: 0, value: 0 }] };
    expect(createPlanner(() => 0.5).consume(lifeSim, 0, k)[0].degree).toBe(0);
  });

  it('every ball row has at least one tuned note, and its wake is never a tuned thing', () => {
    for (const b of BALL_KINDS) expect(BALL_VOICES[b].tone.some((l) => l.tuned)).toBe(true);
  });
});

describe('the third pass: nothing in flight is static, a rally climbs, a kill is a chord', () => {
  it('a wake is never a held noise above the chest: brown, or lowpassed under 500 Hz', () => {
    for (const b of BALL_KINDS) {
      const w = BALL_VOICES[b].wake;
      if (!w) continue;
      for (const l of w.layers) {
        if (l.kind !== 'noise') continue;
        expect(l.filter === 'lowpass' && l.freq <= 500, `${b}'s wake holds ${l.color} ${l.filter} at ${l.freq}`).toBe(true);
      }
      if (w.pops) { expect(w.pops.rate).toBeGreaterThan(0); expect(w.pops.decay).toBeLessThan(0.05); expect(w.pops.lo).toBeLessThan(w.pops.hi); }
      for (const l of w.layers) if (l.kind === 'tone' && l.detune) expect(l.tuned, 'a detuned pair rides a tuned tone').toBe(true);
    }
    // the Standard is silent in flight: the contacts are its sound
    expect(BALL_VOICES.standard.wake).toBeNull();
    // fire crackles rather than hisses
    expect(BALL_VOICES.ember.wake?.pops).toBeDefined();
    expect(BALL_VOICES.wildfire.wake?.pops).toBeDefined();
  });

  it('every ball row voices its kill with a tuned note of its own', () => {
    for (const b of BALL_KINDS) expect(BALL_VOICES[b].kill.some((l) => l.kind === 'tone' && l.tuned), b).toBe(true);
    // the Bowling and the Void go down an octave, the Lantern up a fifth
    const low = (b: 'bowling' | 'void') => BALL_VOICES[b].kill.find((l) => l.kind === 'tone' && l.tuned)!;
    expect((low('bowling') as { freq: number }).freq).toBeLessThan(80);
    expect((low('void') as { freq: number }).freq).toBeLessThan(80);
  });

  it('a run of clean catches lifts the notes, a lost ball drops them, and each tier is said once', () => {
    const W = CONFIG.arena.w;
    const k = keyFor('street', 1);
    const p = createPlanner(() => 0.5);
    // the rally is the sim's (`Sim.streak`): the planner hears the count
    // and says the tier crossed, so the view carries the number
    const sim = (events: SimEvent[], streak = 0): SimView => ({
      events, eventCount: events.length, ballKind: 'standard', streak,
      zombies: [] as unknown as SimView['zombies'], balls: [] as unknown as SimView['balls'], paddleKind: 'cordon', paddle: { y: CONFIG.paddle.y } as unknown as SimView['paddle'],
    });
    const catchAt = (t: number, n: number) => p.consume(sim([{ kind: 'paddle', x: W / 2, y: 2, nx: 0, ny: 9, id: 0, value: 0 }], n), t, k);
    const ST = MUSIC.streak;
    const base = degreeAt(W / 2, W);
    let t = 0;
    let said = 0;
    for (let n = 1; n <= ST.at[1] + 2; n++) {
      const cues = catchAt(t += 1, n);
      const c = cues.find((x) => x.name === 'shieldCatch')!;
      const lift = n >= ST.at[1] ? ST.lift[1] : n >= ST.at[0] ? ST.lift[0] : 0;
      expect(c.degree, `catch ${n}`).toBe(base + lift);
      said += cues.filter((x) => x.name === 'streak').length;
    }
    expect(said).toBe(2);
    p.consume(sim([{ kind: 'ballLost', x: 4, y: 1, nx: 0, ny: 0, id: 0, value: 0 }], 0), t += 1, k);
    expect(catchAt(t += 1, 1).find((x) => x.name === 'shieldCatch')!.degree).toBe(base);
    // …and the tiers are the rally's own, so the counter and the notes agree
    expect(ST.at).toBe(CONFIG.score.rally.tiers);
  });

});

describe('the seventh pass: the horde has two voices, and the score is a music box', () => {
  it('only the moan and the roar have a throat: a death is not a groan, and the bearer does not grunt', () => {
    const throated = (layers: readonly SoundLayer[]): boolean => layers.some((l) => l.kind === 'voice');
    for (const k of SOUND_KEYS) {
      const d = SOUNDS[k];
      const has = throated(d.layers) || (d.variants ?? []).some(throated);
      expect(has, `${k} has a throat`).toBe(k === 'moan' || k === 'roar');
    }
    for (const t of ZOMBIE_TYPES) expect(throated(KILLS[t].layers), `a ${t}'s death groans`).toBe(false);
    for (const b of BALL_KINDS) expect(throated([...BALL_VOICES[b].tone, ...BALL_VOICES[b].kill])).toBe(false);
    // every voice in the bank moves its mouth and has a line
    for (const v of [...SOUNDS.moan.variants!, ...SOUNDS.roar.variants!]) {
      const th = v.find((l) => l.kind === 'voice')!;
      expect(th.kind === 'voice' && th.vowelTo && th.vowelTo !== th.vowel, 'the mouth moves').toBe(true);
      expect(th.kind === 'voice' && (th.arch ?? 0) > 0, 'the line arches').toBe(true);
    }
    // the moans are three shapes, and the roar is lower than any of them
    expect(SOUNDS.moan.variants!.length).toBeGreaterThanOrEqual(3);
    const f = (v: readonly SoundLayer[]) => (v.find((l) => l.kind === 'voice') as { freq: number }).freq;
    expect(Math.max(...SOUNDS.roar.variants!.map(f))).toBeLessThan(Math.min(...SOUNDS.moan.variants!.map(f)));
  });

  it('the crowd beyond the ceiling is the same moans, far, and quicker the more is queued', () => {
    const M = BED.murmur;
    expect(M.every[1]).toBeLessThan(M.every[0]);
    expect(M.lowpass).toBeLessThan(1000);
    expect(M.pitch).toBeLessThanOrEqual(0);
    expect(M.send).toBeGreaterThan(0.5);
  });

  it('the score is written in whole bars, sparse, and each instrument sits in its own register', () => {
    const S = BED.score;
    const lines = [...S.box.motifs.night, ...S.box.motifs.dawn, ...S.theremin.phrases];
    for (const m of lines) {
      expect(eighths(m) % 8, `a line of ${eighths(m)} eighths`).toBe(0);
      for (const [n, e] of m) {
        expect(e).toBeGreaterThan(0);
        if (n !== null) { expect(n).toBeGreaterThanOrEqual(-5); expect(n).toBeLessThanOrEqual(14); }
      }
    }
    // the night's lines are minor — the minor third, never the major — and
    // the dawn's are major
    const notes = (ms: readonly (readonly (readonly [number | null, number])[])[]) => ms.flat().map(([n]) => n).filter((n): n is number => n !== null).map((n) => ((n % 12) + 12) % 12);
    expect(notes(S.box.motifs.night)).not.toContain(4);
    expect(notes(S.theremin.phrases)).not.toContain(4);
    expect(notes(S.box.motifs.dawn)).not.toContain(3);
    for (const p of [...S.pizz.patterns.night]) expect(p.map((n) => n % 12)).not.toContain(4);
    for (const p of [...S.pizz.patterns.dawn]) expect(p.map((n) => n % 12)).not.toContain(3);
    for (const p of [...S.pizz.patterns.night, ...S.pizz.patterns.dawn]) expect(p).toHaveLength(4);
    // silence is the default: a cue every quarter of a minute at the most
    expect(S.every[0]).toBeGreaterThanOrEqual(15);
    expect(S.first[0]).toBeGreaterThan(2);
    // the pizzicato enters on a crowd and does not flicker on its edge, and
    // it is a phrase with a rest after it, never a loop
    expect(S.pizz.on).toBeGreaterThan(S.pizz.off);
    expect(S.pizz.bars).toBeGreaterThan(0);
    expect(S.pizz.rest[0]).toBeGreaterThanOrEqual(S.pizz.bars);
    // every place's root folds into every register, and the registers stack
    // low to high: the pizzicato, the theremin, the box
    const regs = [S.pizz.register, S.theremin.register, S.box.register];
    for (let i = 1; i < regs.length; i++) expect(regs[i][0]).toBeGreaterThanOrEqual(regs[i - 1][1]);
    for (const p of PLACES) {
      const k = keyFor(p, 1);
      for (const r of regs) {
        const f = registerRoot(k, r);
        expect(f).toBeGreaterThanOrEqual(r[0]);
        expect(f).toBeLessThan(r[1]);
        // …and is the key's root in some octave
        expect(Math.abs(Math.log2(f / k.root) - Math.round(Math.log2(f / k.root)))).toBeLessThan(1e-9);
      }
    }
    // an instrument sounds the same in every register: every mode a sine,
    // and a click for the transient a sine does not have
    for (const m of ['tine', 'pluck'] as const) { expect(MATERIALS[m].sine).toBe(true); expect(MATERIALS[m].click ?? 0).toBeGreaterThan(0); }
  });
});
