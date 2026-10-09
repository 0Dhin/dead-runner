// The game's anonymous events (docs/systems/analytics.md): the server writes
// only what `fromEventWire` answers, every column in its fixed place, and
// the game sends nothing where it is off — no server, a sealed session, or a
// browser that opts its player out.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAnalytics, optedOut } from '../src/app/analytics.ts';
import { EVENT_BLOBS, EVENT_DOUBLES, eventPoint, fromEventWire, type EventWire } from '../src/meta/analytics.ts';
import { SIM_VERSION } from '../src/sim/version.ts';

const night: EventWire = { kind: 'end', platform: 'wavedash', sim: SIM_VERSION, nights: 3, away: 0, place: 'street', tier: 'easy', outcome: 'dawn', boards: 5, wave: 0, seconds: 412 };
const nav = (o: { gpc?: boolean; dnt?: string } = {}): Navigator => ({ globalPrivacyControl: o.gpc, doNotTrack: o.dnt ?? null }) as unknown as Navigator;

describe('an event read from anyone', () => {
  it('is taken whole when every field is one the game sends', () => {
    expect(fromEventWire(night)).toEqual(night);
    expect(fromEventWire({ ...night, kind: 'open', place: '', tier: '', outcome: '', away: -1 })).not.toBeNull();
  });

  it('has its numbers made whole and held inside their range', () => {
    const e = fromEventWire({ ...night, seconds: 412.6, boards: 1e9, away: -40, nights: -2 });
    expect(e).toMatchObject({ seconds: 413, boards: 100, away: -1, nights: 0 });
  });

  it('is refused for anything the game would not send', () => {
    for (const bad of [
      null, [], 'open', {},
      { ...night, kind: 'click' },
      { ...night, platform: 'steam' },
      { ...night, place: 'moon' },
      { ...night, tier: 'nightmare' },
      { ...night, outcome: 'running' },
      { ...night, seconds: Number.NaN },
      { ...night, wave: '3' },
      { ...night, sim: undefined },
    ]) expect(fromEventWire(bad)).toBeNull();
  });
});

describe('a data point', () => {
  it('keeps every column in its place, the kind its index', () => {
    const p = eventPoint(night, 'GB');
    expect(p.indexes).toEqual(['end']);
    expect(p.blobs).toHaveLength(EVENT_BLOBS.length);
    expect(p.doubles).toHaveLength(EVENT_DOUBLES.length);
    expect(p.blobs[EVENT_BLOBS.indexOf('country')]).toBe('GB');
    expect(p.blobs[EVENT_BLOBS.indexOf('place')]).toBe('street');
    expect(p.doubles[EVENT_DOUBLES.indexOf('seconds')]).toBe(412);
  });

  it('keeps no country but the edge\'s two letters', () => {
    expect(eventPoint(night, '203.0.113.9').blobs[EVENT_BLOBS.indexOf('country')]).toBe('');
  });
});

describe('the game\'s side', () => {
  afterEach(() => vi.unstubAllGlobals());

  const sent = (): { url: string; init: RequestInit }[] => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => { calls.push({ url, init }); return Promise.resolve(new Response('{}')); });
    return calls;
  };

  it('sends a whole event, anonymous and uncredentialed, to the server', () => {
    const calls = sent();
    const a = createAnalytics('https://api.example/', false, 'web', () => 7, nav());
    expect(a.on).toBe(true);
    a.say('night', { place: 'street', tier: 'hard' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.example/v1/events');
    expect(calls[0].init).toMatchObject({ method: 'POST', keepalive: true, credentials: 'omit' });
    expect(calls[0].init.headers).toBeUndefined();
    const e = fromEventWire(JSON.parse(String(calls[0].init.body)));
    expect(e).toMatchObject({ kind: 'night', platform: 'web', sim: SIM_VERSION, nights: 7, place: 'street', tier: 'hard', outcome: '' });
  });

  it('sends nothing with no server, in a sealed session, or for a player opted out', () => {
    const calls = sent();
    for (const a of [
      createAnalytics(null, false, 'web', () => 0, nav()),
      createAnalytics('https://api.example', true, 'web', () => 0, nav()),
      createAnalytics('https://api.example', false, 'web', () => 0, nav({ gpc: true })),
      createAnalytics('https://api.example', false, 'web', () => 0, nav({ dnt: '1' })),
    ]) {
      expect(a.on).toBe(false);
      a.say('end', { outcome: 'left' });
      a.open(0);
    }
    expect(calls).toHaveLength(0);
    expect(optedOut(nav({ dnt: '0' }))).toBe(false);
  });

  it('says how long the page was in sight each time it goes, and once only', () => {
    const calls = sent();
    const on: Record<string, () => void> = {};
    const doc = { visibilityState: 'visible', addEventListener: (k: string, f: () => void) => { on[k] = f; } };
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', { addEventListener: (k: string, f: () => void) => { on[k] = f; } });
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    createAnalytics('https://api.example', false, 'wavedash', () => 0, nav()).open(2);
    now += 90_000;
    doc.visibilityState = 'hidden';
    on.visibilitychange();
    on.pagehide();
    now += 5_000;
    doc.visibilityState = 'visible';
    on.visibilitychange();
    now += 30_000;
    on.pagehide();
    const kinds = calls.map((c) => JSON.parse(String(c.init.body)) as EventWire);
    expect(kinds.map((e) => e.kind)).toEqual(['open', 'hide', 'hide']);
    expect(kinds[0].away).toBe(2);
    expect(kinds.slice(1).map((e) => e.seconds)).toEqual([90, 30]);
    vi.restoreAllMocks();
  });
});
