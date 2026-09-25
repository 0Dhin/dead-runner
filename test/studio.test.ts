// Every row has its portrait (`npm run studio`), and every portrait a row.
// A row added without a shoot is a silent hole in the collection. The first
// test goes through the app's own lookup (`portrait(group, id)`), the second
// globs each folder, so a lookup that stopped matching the files fails one
// and a picture left behind by a renamed row fails the other. One table per
// folder; a family added to `studio/subjects.ts` adds a row here.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, DROP_KINDS, PACK_KINDS, PADDLE_KINDS, PLACES, SURVIVOR_KINDS, ZOMBIE_TYPES } from '../src/config.ts';
import { portrait } from '../src/ui/art.ts';

const HORDE = import.meta.glob('../src/ui/art/horde/*.webp', { eager: true, query: '?url', import: 'default' });
const SURVIVORS = import.meta.glob('../src/ui/art/survivors/*.webp', { eager: true, query: '?url', import: 'default' });
const PACKS = import.meta.glob('../src/ui/art/packs/*.webp', { eager: true, query: '?url', import: 'default' });
const SHIELDS = import.meta.glob('../src/ui/art/shields/*.webp', { eager: true, query: '?url', import: 'default' });
const BALLS = import.meta.glob('../src/ui/art/balls/*.webp', { eager: true, query: '?url', import: 'default' });
const DROPS = import.meta.glob('../src/ui/art/drops/*.webp', { eager: true, query: '?url', import: 'default' });
const POSTERS = import.meta.glob('../src/ui/art/places/*.webp', { eager: true, query: '?url', import: 'default' });

const TABLES: { group: string; rows: string[]; files: Record<string, unknown> }[] = [
  { group: 'horde', rows: ZOMBIE_TYPES, files: HORDE },
  { group: 'survivors', rows: SURVIVOR_KINDS, files: SURVIVORS },
  { group: 'packs', rows: PACK_KINDS, files: PACKS },
  // bare hands are no object to photograph
  { group: 'shields', rows: PADDLE_KINDS.filter((k) => k !== 'hands'), files: SHIELDS },
  { group: 'balls', rows: BALL_KINDS, files: BALLS },
  { group: 'drops', rows: DROP_KINDS, files: DROPS },
  // a place's poster: shot in the real game, not the studio, a hole all the same
  { group: 'places', rows: PLACES, files: POSTERS },
];

describe.each(TABLES)('every $group row has been photographed', ({ group, rows, files }) => {
  it('has a portrait the screen can find', () => {
    for (const id of rows) expect(portrait(group, id), `${group}/${id} — run npm run studio`).toBeTruthy();
  });

  // the other direction: a row renamed or dropped leaves its picture behind,
  // and a file nothing reads is a file nobody notices is stale
  it('and nothing is photographed that is not a row', () => {
    const shot = Object.keys(files).map((f) => f.slice(f.lastIndexOf('/') + 1, -'.webp'.length));
    expect(shot.slice().sort()).toEqual(rows.slice().sort());
  });
});
