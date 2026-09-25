// A person's portrait. A survivor is generated, so there is no file to ship
// (docs/systems/studio-and-art.md): the app's rig sits for them, a frame each
// under a screen, and the still is kept for the session by who they look
// like. A plate asked for before its still exists is drawn empty and filled
// when it lands; with no painter (the studio, a test) it stays empty.

import { lookOf, sitterKey, type Sitter } from '../meta/look.ts';
import { fillPlate, portraitPlate } from './art.ts';

/** draws `who` and hands back a URL for the still, some frames later */
export type Painter = (who: Sitter, done: (url: string) => void) => void;

let painter: Painter | null = null;
const shots = new Map<string, string>();
const waiting = new Map<string, HTMLElement[]>();

/** the app's rig, once there is one */
export function paintFaces(p: Painter): void {
  painter = p;
}

/** the colour a person stands on: their jacket */
export const standOf = (who: Sitter): number => lookOf(who).palette[0];

/** their portrait on its plate; `big` for a page's hero */
export function faceOf(who: Sitter, big = false): HTMLElement {
  const key = sitterKey(who);
  const plate = portraitPlate(shots.get(key) ?? null, standOf(who), big ? 'ld-portrait--big' : '');
  if (shots.has(key) || !painter) return plate;
  const list = waiting.get(key);
  if (list) { list.push(plate); return plate; }
  waiting.set(key, [plate]);
  painter(who, (url) => {
    shots.set(key, url);
    for (const p of waiting.get(key) ?? []) fillPlate(p, url);
    waiting.delete(key);
  });
  return plate;
}
