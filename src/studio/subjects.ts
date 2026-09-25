// The sitters: every family's rows derived off its own config table, so a
// new row is a new portrait for the price of `npm run studio`. A sitter says
// where its file goes, which frame (one per family), which meshes, and how to
// stand the thing up; the lens and the light are the studio's.

import { BALL_KINDS, CONFIG, DROP_KINDS, PACK_KINDS, PADDLE_KINDS, SURVIVOR_KINDS, ZOMBIE_TYPES, type BallKind, type DropKind, type PackKind, type PaddleKind, type StudioFamily, type SurvivorKind, type ZombieType } from '../config.ts';
import type { Studio } from './studio.ts';

const S = CONFIG.studio;

export interface Subject {
  /** the folder under `src/ui/art/` … */
  group: string;
  /** … and the file's name: the row's key, which the UI looks it up by */
  id: string;
  label: string;
  /** the world box it is shot in (`CONFIG.studio.frame`), one per family */
  frame: StudioFamily;
  /** the meshes in the shot, by name; everything else is hidden, and a name
   *  the scene lacks throws */
  meshes: string[];
  /** stand it up in the pose the shutter wants, on an already-empty board */
  pose(s: Studio): void;
}

/** A body walked onto its mark (the gait rides distance, so a stride has to
 *  be walked), in the neutral slot (`studio.slot`: a block's tone and height
 *  are its slot's), with every state off — a portrait is of the row. */
function bodySubject(type: ZombieType): Subject {
  const def = CONFIG.zombies[type];
  return {
    group: 'horde',
    id: type,
    label: def.name,
    frame: 'body',
    meshes: ['bodies', 'bodyEyes', 'bodyCasters'],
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
      // a negative entry tick asks for the kind's signature look
      z.enterTick = -1;
      z.holdUntil = -1;
      z.kx = 0;
      z.ky = 0;
      z.vx = 0;
      z.vy = pace;
      z.x = z.px = s.stand.x;
      // it arrives on the mark whatever the stride's length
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

/** A survivor in the display pose (`PaddleRig.showcase`), turned to face the
 *  same lens as the live hero on the Camp does — so the portrait that shows
 *  until the first live frame is the same person at the same angle. Posed,
 *  not walked, and given frames to settle. No shield, no pack and no ball:
 *  the portrait is the person. */
function survivorSubject(kind: SurvivorKind): Subject {
  const def = CONFIG.survivors[kind];
  return {
    group: 'survivors',
    id: kind,
    label: def.name,
    frame: 'body',
    meshes: ['paddle', 'paddleLights'],
    pose(s) {
      s.wear(def, true);
      s.bare(true);
      s.pack(null);
      s.showcase(true);
      const p = s.sim.paddle;
      // `px === x`: standing still, no side-step; turned, he stands the rest's
      // standoff up the lane from the paddle, so the paddle goes back by it
      p.x = p.px = s.stand.x;
      p.y = s.stand.y - CONFIG.render.paddle.shield.rest.standOff;
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/** A ball at a crawl (`studio.crawl`), not a dead stop: the stretch needs a
 *  direction to be built along, and a crawl leaves it at 1. */
function ballSubject(kind: BallKind): Subject {
  const def = CONFIG.balls[kind];
  return {
    group: 'balls',
    id: kind,
    label: def.name,
    frame: 'energy',
    // the row's sphere and halo, plus the sprite pools for its weather and
    // sigil; a plain row spawns nothing into them
    meshes: [`ball-${kind}`, 'ballHalo', 'vfxEnergy', 'vfxMatter', 'vfxSigils'],
    pose(s) {
      const b = s.sim.balls[0];
      b.alive = true;
      b.attached = false;
      b.kind = kind;
      b.x = b.px = s.stand.x;
      b.y = b.py = s.stand.y;
      b.vx = 0;
      b.vy = S.crawl;
      // the lift and the serve blend run on the presentation clock
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/** A drop hovering, in the balls' frame: its finish is the ball's own. */
function dropSubject(kind: DropKind): Subject {
  const def = CONFIG.drops.kinds[kind];
  return {
    group: 'drops',
    id: kind,
    label: def.name,
    frame: 'energy',
    meshes: [`drop${def.form[0].toUpperCase()}${def.form.slice(1)}`, 'dropHalos'],
    pose(s) {
      // slot 0 every time: its id is the bob's phase
      const d = s.sim.drops[0];
      d.alive = true;
      d.kind = kind;
      d.x = s.stand.x;
      d.y = d.py = s.stand.y;
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/** A shield alone, turned to face the lens (its back is all handles), in a
 *  frame wide enough for the widest row, since width is the trade. */
function shieldSubject(kind: PaddleKind): Subject {
  const def = CONFIG.paddles[kind];
  return {
    group: 'shields',
    id: kind,
    label: def.name,
    frame: 'shield',
    meshes: ['paddle', 'paddleLights'],
    pose(s) {
      s.sim.paddleKind = kind;
      s.sim.paddle.w = def.w;
      s.alone(true);
      const p = s.sim.paddle;
      p.x = p.px = s.stand.x;
      p.y = s.stand.y;
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/** A pack alone on the bones a braced bearer would hang it from, in a frame
 *  sized to the biggest tier so a satchel is small. Unturned: the lens
 *  already sees a pack's outward face. */
function packSubject(kind: PackKind): Subject {
  const def = CONFIG.stash.packs[kind];
  return {
    group: 'packs',
    id: kind,
    label: def.name,
    frame: 'pack',
    meshes: ['paddle'],
    pose(s) {
      s.pack(kind);
      s.packOnly(true);
      const p = s.sim.paddle;
      p.x = p.px = s.stand.x;
      p.y = s.stand.y;
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/** every sitter, in the contact sheet's order (nothing else depends on it) */
export const SUBJECTS: Subject[] = [
  ...ZOMBIE_TYPES.map(bodySubject),
  ...SURVIVOR_KINDS.map(survivorSubject),
  ...PACK_KINDS.map(packSubject),
  // bare hands have no object; the shelf draws a glyph
  ...PADDLE_KINDS.filter((k) => k !== 'hands').map(shieldSubject),
  ...BALL_KINDS.map(ballSubject),
  ...DROP_KINDS.map(dropSubject),
];
