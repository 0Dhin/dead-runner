// THE ART IS PART OF THE ROW LANDING (2026-09-18).
//
// A row's portrait is shot in the studio (`src/studio/`, `npm run studio`) and
// read by key (`ui/art.ts`, `bodyArt`, `survivorArt`), so a row added to
// `CONFIG.zombies` or `CONFIG.survivors` without a shoot is a hole in the
// collection that nothing else would say a word about — the screen draws its
// plate, the shelf keeps its count, and the only tell is an icon that is not
// there. This is that word.
//
// It goes through the app's OWN lookup rather than reading the directory, so
// what is proved is the thing the screen does: that `portrait(group, id)`
// resolves. The second test globs each folder directly, which makes the pair a
// cross-check — a lookup whose pattern stopped matching the files on disk fails
// the first, and a picture left behind by a renamed row fails the second.
//
// ONE TABLE PER FOLDER, and the folder is the group the screen asks for: the
// horde under `horde/`, the survivors under `survivors/`. A family added to
// `studio/subjects.ts` adds a row here and nothing else.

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
  // the PACKS (2026-09-24): objects the bearer wears, shot alone like a shield
  { group: 'packs', rows: PACK_KINDS, files: PACKS },
  // bare hands are no object to photograph (2026-09-24)
  { group: 'shields', rows: PADDLE_KINDS.filter((k) => k !== 'hands'), files: SHIELDS },
  { group: 'balls', rows: BALL_KINDS, files: BALLS },
  { group: 'drops', rows: DROP_KINDS, files: DROPS },
  // a PLACE's poster (2026-09-23): its card on Tonight's deck, shot in the
  // real game rather than the studio's room, and a hole all the same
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
