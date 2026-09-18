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
// string nobody checks.
//
// A MISSING FILE IS A HOLE, and the guard is a test (`test/studio.test.ts`)
// rather than a runtime fallback: a portrait is part of a row landing, and a
// fallback silhouette would let the hole ship quietly. What is here instead is
// a word in the console under `npm run dev`, for whoever just added a row.

import { CONFIG } from '../config.ts';
import { el } from './el.ts';
import { cssHex } from './format.ts';

const FILES = import.meta.glob('./art/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** the row's portrait, or null if it has not been shot */
export function portrait(group: string, id: string): string | null {
  const src = FILES[`./art/${group}/${id}.png`] ?? null;
  if (import.meta.env.DEV && !src) console.error(`no portrait for ${group}/${id} — run npm run studio`);
  return src;
}

/** THE COLOUR THE GAME DRAWS A KIND IN: its hit ring in the street, its bar on
 *  the stats page, the stand under its portrait. A sitter with no colour of its
 *  own — which is everything but the horde — stands on the corpse grey. */
export const standColour = (id: string): number =>
  (CONFIG.render.colors as Record<string, number>)[id] ?? CONFIG.render.colors.corpse;

/** A PORTRAIT ON ITS PLATE (`.ld-portrait`): the picture is the body alone on
 *  alpha, and the ground under it is drawn here from tokens. `cls` is the size
 *  — nothing for a row's icon, `ld-portrait--big` for a page's hero, and the
 *  studio's sheet passes its own so it can show the sizes side by side. */
export function portraitPlate(src: string | null, ring: number, cls = ''): HTMLElement {
  return el('span', {
    class: `ld-portrait${cls ? ` ${cls}` : ''}`,
    style: `--ring:${cssHex(ring)}`,
    'aria-hidden': true,
  }, src ? el('img', { class: 'ld-portrait__shot', src, alt: '' }) : null);
}
