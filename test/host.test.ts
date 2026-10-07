// The host adapter over a fake of Wavedash's SDK (docs/systems/host-wavedash.md).
// The SDK never throws from a call of its own: a host it could not reach is
// a `success: false` answer, and a file not there is `success: true` with
// `false` in it. The adapter must tell the two apart, since a cloud that
// could not be read must never be pushed to, and a file not there is a
// fresh game's to make.

import { describe, expect, it } from 'vitest';
import type { WavedashSDK } from '@wvdsh/sdk-js/runtime';
import { hostOf } from '../src/app/host.ts';

type Answer<T> = { success: true; data: T } | { success: false; data: null; message: string };
const ok = <T,>(data: T): Answer<T> => ({ success: true, data });
const down = <T,>(): Answer<T> => ({ success: false, data: null, message: 'network' });

/** the few calls `hostOf` makes, each answered as scripted */
function fake(o: {
  exists?: Answer<boolean>;
  download?: Answer<string>;
  upload?: Answer<string>;
  score?: Answer<unknown>;
  friends?: Answer<unknown[]>;
  local?: string | null;
  /** what the host was told, in order */
  seen?: string[];
  fire?: ((e: { isFullscreen: boolean }) => void) | undefined;
}): WavedashSDK {
  const files = new Map<string, Uint8Array>();
  if (o.local !== undefined && o.local !== null) files.set('saves/profile.json', new TextEncoder().encode(o.local));
  return {
    init: () => true,
    requestStats: () => Promise.resolve(ok(true)),
    requestFullscreen: () => Promise.resolve(true),
    getUser: () => ({ id: 'u1', username: 'ann', avatarUrl: 'https://img.wavedash.com/cdn-cgi/image/width=128/ann' }),
    listFriends: () => Promise.resolve(o.friends ?? ok([{ userId: 'u2', username: 'bo', avatarUrl: 'https://img.wavedash.com/bo' }, { userId: 'u3', username: 'cy' }])),
    getUserJwt: () => Promise.resolve(ok('x.y.z')),
    ensureGameplayJwt: () => Promise.resolve('x.y.z'),
    remoteFileExists: () => Promise.resolve(o.exists ?? ok(true)),
    downloadRemoteFile: () => Promise.resolve(o.download ?? ok('saves/profile.json')),
    readLocalFile: (path: string) => Promise.resolve(files.get(path) ?? null),
    writeLocalFile: (path: string, data: Uint8Array) => { files.set(path, data); return Promise.resolve(true); },
    uploadRemoteFile: () => Promise.resolve(o.upload ?? ok('saves/profile.json')),
    getOrCreateLeaderboard: () => Promise.resolve(ok({ id: 7 })),
    uploadLeaderboardScore: () => Promise.resolve(o.score ?? ok({})),
    setStat: () => true,
    storeStats: () => true,
    updateLoadProgressZeroToOne: (f: number) => { o.seen?.push(`load ${f}`); },
    updateUserPresence: (d: Record<string, unknown>) => { o.seen?.push(`presence ${JSON.stringify(d)}`); return Promise.resolve(ok(true)); },
    Events: { FULLSCREEN_CHANGED: 'FullscreenChanged' },
    on: (name: string, cb: (e: { isFullscreen: boolean }) => void) => { o.seen?.push(`on ${name}`); o.fire = cb; return () => {}; },
    LeaderboardSortOrder: { ASC: 0, DESC: 1 },
    LeaderboardDisplayType: { NUMERIC: 0 },
  } as unknown as WavedashSDK;
}

describe('the host over the SDK', () => {
  it('pulls a file that is there', async () => {
    await expect(hostOf(fake({ local: '{"v":7}' })).pull('saves/profile.json')).resolves.toBe('{"v":7}');
  });

  it('pulls null for a file that is not there', async () => {
    await expect(hostOf(fake({ exists: ok(false) })).pull('saves/profile.json')).resolves.toBeNull();
  });

  it('throws for a cloud it could not ask, which is not a file not there', async () => {
    await expect(hostOf(fake({ exists: down() })).pull('saves/profile.json')).rejects.toThrow('network');
    await expect(hostOf(fake({ download: down(), local: 'stale' })).pull('saves/profile.json')).rejects.toThrow('network');
  });

  it('says whether a push took', async () => {
    await expect(hostOf(fake({})).push('saves/profile.json', '{}')).resolves.toBe(true);
    await expect(hostOf(fake({ upload: down() })).push('saves/profile.json', '{}')).resolves.toBe(false);
  });

  it('says whether a score took', async () => {
    await expect(hostOf(fake({})).score('lodge', 100, { day: 1 })).resolves.toBe(true);
    await expect(hostOf(fake({ score: down() })).score('lodge', 100, { day: 1 })).resolves.toBe(false);
  });

  it('tells the host how far the load is, clamped', () => {
    const o = { seen: [] as string[] };
    const h = hostOf(fake(o));
    h.loading(0.3);
    h.loading(1.4);
    expect(o.seen).toEqual(['load 0.3', 'load 1']);
  });

  it('hears fullscreen go and says so', () => {
    const o = { seen: [] as string[], fire: undefined as undefined | ((e: { isFullscreen: boolean }) => void) };
    const went: boolean[] = [];
    expect(hostOf(fake(o)).onFullscreen((on) => went.push(on))).toBe(true);
    o.fire!({ isFullscreen: true });
    o.fire!({ isFullscreen: false });
    expect(went).toEqual([true, false]);
  });

  it('sets a presence with a null detail where none was said', () => {
    const o = { seen: [] as string[] };
    hostOf(fake(o)).presence('At the Camp');
    hostOf(fake(o)).presence('Halloway Street', 'Easy');
    expect(o.seen).toEqual(['presence {"status":"At the Camp","details":null}', 'presence {"status":"Halloway Street","details":"Easy"}']);
  });

  it('names the player with their picture, and their friends with theirs', async () => {
    const h = hostOf(fake({}));
    expect(h.user()).toEqual({ id: 'u1', name: 'ann', avatar: 'https://img.wavedash.com/cdn-cgi/image/width=128/ann' });
    await expect(h.friends()).resolves.toEqual([
      { id: 'u2', name: 'bo', avatar: 'https://img.wavedash.com/bo' },
      { id: 'u3', name: 'cy', avatar: null },
    ]);
    await expect(hostOf(fake({ friends: down() })).friends()).resolves.toEqual([]);
  });
});
