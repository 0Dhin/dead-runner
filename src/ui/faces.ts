// A person's portrait. A survivor is generated, so there is no file to ship
// (docs/systems/studio-and-art.md): the app's rig sits for them, a frame each
// under a screen, and the still is kept for the session by who they look
// like and the shield they sit with. A plate asked for before its still
// exists is drawn empty and filled when it lands; with no painter (the
// studio, a test) it stays empty, and a sitting that fails leaves its plates
// empty for the next ask to try again.

import type { PaddleKind } from '../config.ts';
import { lookOf, sitterKey } from '../meta/look.ts';
import type { Person } from '../meta/people.ts';
import { fillPlate, portraitPlate } from './art.ts';

/** the shield a person sits with, as the rig would dress them: its row and
 *  its paint (the kit's one accent, `Gear.color` `'row'`, is its colour) */
export interface Held { paddle: PaddleKind; paint: number | null }

/** draws `who` holding `held` and hands back a URL for the still, some
 *  frames later, or null when it would not come out */
export type Painter = (who: Person, held: Held, done: (url: string | null) => void) => void;

let painter: Painter | null = null;
let holding: (who: Person) => Held = (who) => ({ paddle: who.kit.paddle, paint: null });
const shots = new Map<string, string>();
const waiting = new Map<string, HTMLElement[]>();

/** the app's rig, once there is one, and what each person sits holding */
export function paintFaces(p: Painter, held: (who: Person) => Held): void {
  painter = p;
  holding = held;
}

/** the colour a person stands on: their jacket */
export const standOf = (who: Person): number => lookOf(who).palette[0];

/** their portrait on its plate; `big` for a page's hero */
export function faceOf(who: Person, big = false): HTMLElement {
  const held = holding(who);
  const key = `${sitterKey(who)}|${held.paddle}|${held.paint ?? ''}`;
  const plate = portraitPlate(shots.get(key) ?? null, standOf(who), big ? 'ld-portrait--big' : '');
  if (shots.has(key) || !painter) return plate;
  const list = waiting.get(key);
  if (list) { list.push(plate); return plate; }
  waiting.set(key, [plate]);
  painter(who, held, (url) => {
    const plates = waiting.get(key) ?? [];
    waiting.delete(key);
    if (url === null) return;
    shots.set(key, url);
    for (const p of plates) fillPlate(p, url);
  });
  return plate;
}
