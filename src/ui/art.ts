// THE COLLECTION'S ART — the portraits the studio shoots (`src/studio/`,
// `npm run studio`), the plate they sit on, and the colour that plate's stand
// takes. One module, because those three things are one decision: a row's art
// is a photograph of the row on a ground the UI draws, and every screen that
// shows one has to draw it the same way.
//
// ONE GLOB, eager: Vite hashes every file into `/assets/`, which `public/
// _headers` caches for a year, so a re-shot portrait is a new filename and
// invalidates itself. Nothing else in the app knows where the files are, and
// the build is what resolves them — a path typed into a screen would be a
// string nobody checks. (A picture under Vite's 4 kB inline limit comes back
// as a data URL instead of a path. Nothing here cares, and neither does an
// `<img>`, but it is worth knowing before wondering where the file went —
// the smallest portrait today is the Blade's 4.3 kB, a few hundred bytes
// over it.)
//
// A MISSING FILE IS A HOLE, and the guard is a test (`test/studio.test.ts`)
// rather than a runtime fallback: a portrait is part of a row landing, and a
// fallback silhouette would let the hole ship quietly. What is here instead is
// a word in the console under `npm run dev`, for whoever just added a row.

import { CONFIG, type BallKind, type PaddleKind, type SurvivorKind } from '../config.ts';
import { el } from './el.ts';
import { cssHex } from './format.ts';

const FILES = import.meta.glob('./art/*/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** the row's portrait, or null if it has not been shot */
export function portrait(group: string, id: string): string | null {
  const src = FILES[`./art/${group}/${id}.webp`] ?? null;
  if (import.meta.env.DEV && !src) console.error(`no portrait for ${group}/${id} — run npm run studio`);
  return src;
}

/**
 * THE COLOUR A ROW STANDS ON: the stand under its portrait, and the accent the
 * row's own page is drawn in — one answer, so the two can never disagree.
 *
 * Each table answers in its own terms, because each has one colour that IS the
 * row. A body's hit ring and a drop's token are `render.colors` — the same
 * values the diorama paints them. A SURVIVOR's is its jacket and a SHIELD's is
 * its panel. A BALL's is its GLOW rather than its core: the core is near-white
 * on most rows, and the glow is the light it actually lays on the road, which
 * is the thing a plate's stand stands in for. Anything with none of its own
 * takes the corpse grey.
 */
export function standColour(id: string): number {
  const colors = CONFIG.render.colors as Record<string, number>;
  if (colors[id] !== undefined) return colors[id];
  if (Object.hasOwn(CONFIG.survivors, id)) return CONFIG.survivors[id as SurvivorKind].palette[0];
  if (Object.hasOwn(CONFIG.balls, id)) return CONFIG.balls[id as BallKind].glow;
  if (Object.hasOwn(CONFIG.paddles, id)) return CONFIG.paddles[id as PaddleKind].body;
  // a PACK (2026-09-24) stands on the fallen's colour, which its page is
  // already drawn in: what a pack carries is what the fallen carries away
  if (Object.hasOwn(CONFIG.stash.packs, id)) return colors.fallen;
  return colors.corpse;
}

/** A PORTRAIT ON ITS PLATE (`.ld-portrait`): the picture is the body alone on
 *  alpha, and the ground under it is drawn here from tokens. `cls` is the size
 *  — nothing for a row's icon, `ld-portrait--big` for a page's hero, and the
 *  studio's sheet passes its own so it can show the sizes side by side. */
export function portraitPlate(src: string | null, ring: number, cls = ''): HTMLElement {
  return el('span', {
    class: `ld-portrait${cls ? ` ${cls}` : ''}`,
    style: `--ring:${cssHex(ring)}`,
    'aria-hidden': true,
  }, src ? el('img', {
    class: 'ld-portrait__shot',
    src,
    // the master's own size, so the box is known before the bytes arrive.
    // The plate is a fixed size in CSS either way, so nothing here reflows —
    // this is the intrinsic size stated rather than inferred.
    width: CONFIG.studio.size.w,
    height: CONFIG.studio.size.h,
    // a decorative image on a list that is being scrolled: never block the
    // frame on decoding one
    decoding: 'async',
    // the row is the button and the picture is decoration, so it has no
    // accessible name of its own — the row's title already says "Walker",
    // and a described image would have a screen reader say it twice
    alt: '',
  }) : null);
}
