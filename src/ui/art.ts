// The collection's art: the studio's portraits (`npm run studio`), the plate
// they sit on and the colour of its stand — one decision, so every screen
// draws a row's art the same way (docs/systems/studio-and-art.md). One eager
// glob: Vite hashes each file, so a re-shot portrait invalidates itself
// (under 4 kB it comes back as a data URL). A missing file is a hole that
// `test/studio.test.ts` catches, never a runtime fallback. A person is not a
// row and has no file: their portrait is drawn at runtime (`faces.ts`).

import { CONFIG, type BallKind, type PaddleKind } from '../config.ts';
import { el } from './el.ts';
import { cssHex } from './format.ts';

const FILES = import.meta.glob('./art/*/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** the row's portrait, or null if it has not been shot */
export function portrait(group: string, id: string): string | null {
  const src = FILES[`./art/${group}/${id}.webp`] ?? null;
  if (import.meta.env.DEV && !src) console.error(`no portrait for ${group}/${id} — run npm run studio`);
  return src;
}

/** The colour a row stands on: the stand under its portrait and the accent its
 *  page is drawn in, one answer. A body's ring and a drop's token are
 *  `render.colors`; a shield's its panel, a ball's its glow (the core is
 *  near-white on most); anything else the corpse grey. A person stands on
 *  their jacket (`faces.ts`). */
export function standColour(id: string): number {
  const colors = CONFIG.render.colors as Record<string, number>;
  if (colors[id] !== undefined) return colors[id];
  if (Object.hasOwn(CONFIG.balls, id)) return CONFIG.balls[id as BallKind].glow;
  if (Object.hasOwn(CONFIG.paddles, id)) return CONFIG.paddles[id as PaddleKind].body;
  // a pack stands on the fallen's colour: what the fallen carries away
  if (Object.hasOwn(CONFIG.stash.packs, id)) return colors.fallen;
  return colors.corpse;
}

/** A portrait on its plate (`.ld-portrait`): the picture is alpha, the ground
 *  drawn from tokens. `cls` is the size (`ld-portrait--big` for a hero). */
export function portraitPlate(src: string | null, ring: number, cls = ''): HTMLElement {
  return el('span', {
    class: `ld-portrait${cls ? ` ${cls}` : ''}`,
    style: `--ring:${cssHex(ring)}`,
    'aria-hidden': true,
  }, src ? shot(src) : null);
}

/** a plate drawn empty given its picture, once it exists */
export function fillPlate(plate: HTMLElement, src: string): void {
  if (!plate.querySelector('.ld-portrait__shot')) plate.append(shot(src));
}

const shot = (src: string): HTMLElement => el('img', {
  class: 'ld-portrait__shot',
  src,
  // the master's own size, so the box is known before the bytes arrive
  width: CONFIG.studio.size.w,
  height: CONFIG.studio.size.h,
  // never block a scrolling frame on decoding
  decoding: 'async',
  // decoration: the row's title already names it
  alt: '',
});
