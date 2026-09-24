// The Last Lodge's daily standings (`meta/lodge.ts`) and how a run travels
// to them (`meta/protocol.ts`) — the rules the game and the server share. A
// score is ranked only once its run has been REPLAYED; these hold the replay
// to the run the player's own sim played, and refuse everything else.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { daySeed } from '../src/meta/daily.ts';
import { dailyKit } from '../src/meta/kit.ts';
import { LODGE, dayOpen, lodgeRun, openDays, siegeOpts, verifyLodge, type LodgeRun } from '../src/meta/lodge.ts';
import { fromWire, toWire } from '../src/meta/protocol.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import { isSiege } from '../src/meta/night.ts';
import { MAX_BOARD_TICKS, encodeFrames, hashSim } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { recordReference } from './helpers.ts';

const DAY = 20719;

/** the Lodge on `day` played the way the app plays it — its board opened at
 *  `at` — by the reference for `seconds`, and sent the way the app sends it */
function sent(seconds: number, day = DAY, at = 0): { run: LodgeRun; sim: Sim } {
  const r = lodgeRun(day);
  const ledger = r.ledger();
  const board = r.board();
  const sim = new Sim(r.seed, board, ledger);
  sim.tick = at;
  sim.startBoard(board, ledger);
  const frames = recordReference(sim, seconds);
  return { run: { day, startedAt: at, ticks: sim.tick, hash: hashSim(sim), log: encodeFrames(frames) }, sim };
}

describe('the day\'s run', () => {
  it('is the Lodge, on the day\'s waves and the day\'s kit, at its one difficulty', () => {
    expect(isSiege(LODGE)).toBe(true);
    const r = lodgeRun(DAY);
    const kit = dailyKit(DAY);
    expect(r.place).toBe(LODGE);
    expect(r.tier).toBe('easy');
    expect(r.seed).toBe(daySeed(DAY));
    expect([r.survivorKind, r.ballKind, r.paddleKind]).toEqual([kit.survivor, kit.ball, kit.paddle]);
    expect(r.ledger().score).toBe(0);
    // …and it is every siege's rule, not the Lodge's alone
    expect(siegeOpts(LODGE, DAY)).toMatchObject({ place: LODGE, tier: 'easy', seed: daySeed(DAY), day: DAY });
  });

  it('a date is open for as long as it is that date somewhere', () => {
    const now = Date.UTC(2026, 8, 23, 12); // noon UTC on the 23rd
    const today = Math.floor(now / 86_400_000);
    expect(dayOpen(today, now)).toBe(true);
    // UTC+14 is already on the 24th
    expect(dayOpen(today + 1, now)).toBe(true);
    expect(dayOpen(today + 2, now)).toBe(false);
    // …and at noon UTC the 22nd has only just ended at UTC−12, so a run
    // begun there before its midnight has its grace — two hours, then shut
    expect(dayOpen(today - 1, now)).toBe(true);
    expect(dayOpen(today - 1, Date.UTC(2026, 8, 23, 13, 59))).toBe(true);
    expect(dayOpen(today - 1, Date.UTC(2026, 8, 23, 14, 1))).toBe(false);
    expect(dayOpen(today - 2, now)).toBe(false);
    expect(openDays(now).last - openDays(now).first).toBeLessThanOrEqual(2);
    expect(dayOpen(1.5, now)).toBe(false);
  });
});

describe('a run is ranked only as far as it replays', () => {
  it('a genuine run replays to the score the player saw', () => {
    const { run, sim } = sent(60);
    expect(sim.stats.kills).toBeGreaterThan(5);
    const v = verifyLodge(run);
    expect(v).toEqual({ ok: true, score: sim.score, wave: Math.max(0, sim.waveOn) });
  });

  it('…whatever tick its board opened on', () => {
    const { run, sim } = sent(30, DAY, 4321);
    const v = verifyLodge(run);
    expect(v.ok && v.score).toBe(sim.score);
  });

  it('a hash the replay does not reach is refused — a forged run, or another build\'s', () => {
    const { run } = sent(30);
    expect(verifyLodge({ ...run, hash: run.hash ^ 1 })).toEqual({ ok: false, why: 'replay' });
  });

  it('a run is the DAY\'s: the same log sent as another day does not replay', () => {
    const { run } = sent(30);
    expect(verifyLodge({ ...run, day: DAY + 1 })).toEqual({ ok: false, why: 'replay' });
  });

  it('a log that is not one, or does not fit the run it claims, is refused before it is played', () => {
    const { run } = sent(10);
    expect(verifyLodge({ ...run, log: new Uint8Array([9, 9, 9]) })).toEqual({ ok: false, why: 'log' });
    expect(verifyLodge({ ...run, startedAt: -1 })).toEqual({ ok: false, why: 'log' });
    expect(verifyLodge({ ...run, ticks: 1.5 })).toEqual({ ok: false, why: 'log' });
    // its frames run past the tick it claims to end on, or start before it opened
    expect(verifyLodge({ ...run, ticks: 1 })).toEqual({ ok: false, why: 'log' });
    expect(verifyLodge({ ...run, startedAt: 5000, ticks: 5000 + run.ticks })).toEqual({ ok: false, why: 'log' });
    // a length no board could have is refused by `rebuild` without a tick played
    expect(verifyLodge({ ...run, ticks: run.startedAt + MAX_BOARD_TICKS + 1 })).toEqual({ ok: false, why: 'replay' });
    // …and a clock past what a double counts, which would never finish
    expect(verifyLodge({ ...run, log: encodeFrames([]), startedAt: 2 ** 53, ticks: 2 ** 53 + 2 })).toEqual({ ok: false, why: 'log' });
  });

  it('a run is cheap enough to check: a minute of play replays in well under a second', () => {
    const { run } = sent(60);
    const t0 = performance.now();
    verifyLodge(run);
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(CONFIG.sim.hz).toBe(120);
  });
});

describe('a run on the wire', () => {
  it('travels as JSON and arrives as the run it was', () => {
    const { run } = sent(20);
    const back = fromWire(JSON.parse(JSON.stringify(toWire(run, 'web'))));
    expect(back).toEqual({ sim: SIM_VERSION, platform: 'web', run });
    expect(verifyLodge(back!.run).ok).toBe(true);
  });

  it('anything else is not a run', () => {
    const { run } = sent(5);
    const w = toWire(run, 'web');
    const { sim: _, ...unversioned } = w;
    for (const bad of [null, 7, 'run', [], unversioned, { ...w, platform: 'toaster' }, { ...w, day: '20719' }, { ...w, ticks: 1.5 }, { ...w, ticks: 2 ** 53 }, { ...w, log: 7 }, { ...w, log: '%%%' }]) {
      expect(fromWire(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});
