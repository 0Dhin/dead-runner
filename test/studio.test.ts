// THE ART IS PART OF THE ROW LANDING (2026-09-18).
//
// A body's portrait is shot in the studio (`src/studio/`, `npm run studio`) and
// read by key (`ui/art.ts`, `bodyArt`), so a row added to `CONFIG.zombies`
// without a shoot is a hole in the bestiary that nothing else would say a word
// about — the screen draws its plate, the roster keeps its count, and the only
// tell is an icon that is not there. This is that word.
//
// It goes through the app's OWN lookup rather than reading the directory, so
// what is proved is the thing the screen does: that `portrait('horde', t)`
// resolves. The second test globs the folder directly, which makes the pair a
// cross-check — a lookup whose pattern stopped matching the files on disk fails
// the first, and a picture left behind by a renamed row fails the second.

import { describe, expect, it } from 'vitest';
import { CONFIG, type ZombieType } from '../src/config.ts';
import { portrait } from '../src/ui/art.ts';

const types = Object.keys(CONFIG.zombies) as ZombieType[];
const FILES = import.meta.glob('../src/ui/art/horde/*.webp', { eager: true, query: '?url', import: 'default' });

describe('every body has been photographed', () => {
  it('has a portrait the screen can find', () => {
    for (const t of types) expect(portrait('horde', t), `horde/${t} — run npm run studio`).toBeTruthy();
  });

  // the other direction: a row renamed or dropped leaves its picture behind,
  // and a file nothing reads is a file nobody notices is stale
  it('and nothing is photographed that is not a row', () => {
    const shot = Object.keys(FILES).map((f) => f.slice(f.lastIndexOf('/') + 1, -'.webp'.length));
    expect(shot.slice().sort()).toEqual(types.slice().sort());
  });
});
