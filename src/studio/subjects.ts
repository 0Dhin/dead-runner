// THE SITTERS — what the studio can photograph (2026-09-18).
//
// A FAMILY OF THINGS IS A TABLE, so this is one, and the horde's rows are
// DERIVED off `CONFIG.zombies` rather than written down: a new body is a new
// portrait for the price of `npm run studio`, and there is no list here to
// forget to add it to.
//
// A row owes three things and knows nothing else: where its file goes, which
// named meshes are in the shot, and how to stand the thing up in front of the
// lens. The frame, the camera and the light are the studio's and are the same
// for every sitter — which is the whole reason the pictures match.

import { CONFIG, type ZombieType } from '../config.ts';
import type { Studio } from './studio.ts';

const S = CONFIG.studio;

export interface Subject {
  /** the folder under `src/ui/art/` … */
  group: string;
  /** … and the file's name in it, which is the ROW's key: the UI looks a
   *  portrait up by the same string it looks the row up by */
  id: string;
  /** what the contact sheet calls it */
  label: string;
  /** THE MESHES THIS SHOT IS OF, by name. Everything else in the scene is
   *  hidden, so nothing can wander into a portrait; a name the scene does not
   *  have throws. A family added here names its own meshes where they are
   *  built, the way `render/puppet.ts` names its two. */
  meshes: string[];
  /** Stand it in front of the lens and leave it in the pose the shutter
   *  wants. The board is already empty and the head's mark already set. */
  pose(s: Studio): void;
}

/**
 * A BODY, mid-stride, walking onto its mark.
 *
 * It is stood in the studio's neutral slot (`studio.slot`) because a block's
 * tone, warmth and height are its slot's, and it is WALKED rather than posed
 * because the gait rides distance: the only way to a stride from out here is
 * to cover the ground for it. Everything that would make it read as something
 * other than a body walking — a commit's red coil, a stagger's white flash, a
 * chill, the milling crowd's dropped arms — is explicitly off, because a
 * portrait is of the row and not of a moment in a rally.
 */
function bodySubject(type: ZombieType): Subject {
  const def = CONFIG.zombies[type];
  return {
    group: 'horde',
    id: type,
    label: def.name,
    meshes: ['bodies', 'bodyEyes'],
    pose(s) {
      const z = s.sim.zombies[S.slot];
      const pace = def.speed;
      const walk = pace * s.walkFrames * S.walk.dt;
      z.type = type;
      z.def = def;
      z.r = def.r;
      z.hp = def.hp;
      z.alive = true;
      z.pending = false;
      z.breached = false;
      z.commitAt = -1;
      z.staggerUntil = 0;
      z.chillUntil = 0;
      z.pressing = false;
      z.paused = false;
      // not holding either: a body milling in the crowd lets its arms hang
      // (`REACH_HOLD`), and the walk-on posture is the one the row is known by
      z.holdUntil = -1;
      z.kx = 0;
      z.ky = 0;
      z.vx = 0;
      z.vy = pace;
      z.x = z.px = s.stand.x;
      // it ARRIVES on the mark: the walk starts that far up-lane of it, so
      // however long the stride takes, the body is photographed in the same
      // place — which is the middle of the key's shadow box
      z.y = z.py = s.stand.y + walk;
      for (let i = 0; i < s.walkFrames; i++) {
        z.px = z.x;
        z.py = z.y;
        z.y -= pace * S.walk.dt;
        s.frame(S.walk.dt);
      }
    },
  };
}

export const SUBJECTS: Subject[] = (Object.keys(CONFIG.zombies) as ZombieType[]).map(bodySubject);
