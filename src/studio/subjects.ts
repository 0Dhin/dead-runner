// THE SITTERS — what the studio can photograph (2026-09-18).
//
// A FAMILY OF THINGS IS A TABLE, so this is one, and every family's rows are
// DERIVED off its own config table rather than written down — the horde off
// `CONFIG.zombies`, the survivors off `CONFIG.survivors`, the balls and the
// drops off theirs: a new row is a new portrait for the price of
// `npm run studio`, and there is no list here to forget to add it to.
//
// A row owes four things and knows nothing else: where its file goes, which
// world box it is shot in, which named meshes are in the shot, and how to
// stand the thing up in front of the lens. The box is one per FAMILY (a ball
// in the bodies' box is a dot); the lens's angle and the light are the
// studio's and are the same for every sitter — which is the whole reason the
// pictures match.

import { BALL_KINDS, CONFIG, DROP_KINDS, PACK_KINDS, PADDLE_KINDS, SURVIVOR_KINDS, ZOMBIE_TYPES, type BallKind, type DropKind, type PackKind, type PaddleKind, type SurvivorKind, type ZombieType } from '../config.ts';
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
  /** WHICH WORLD BOX it is shot in (`CONFIG.studio.frame`): one per family,
   *  because a ball in the bodies' box is a dot. The lens's angle, distance
   *  and light are the studio's and are the same whichever box this names —
   *  that is what keeps the pictures a set. */
  frame: 'body' | 'energy' | 'shield' | 'pack';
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
      // the kind's SIGNATURE look, not whoever this slot rolled: a negative
      // entry tick is the puppets' word for it (`Puppets.dress`)
      z.enterTick = -1;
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

/**
 * A SURVIVOR, braced behind the shield — AND PHOTOGRAPHED FROM BEHIND, which
 * is not a second camera but the same one (2026-09-18).
 *
 * The studio's lens stands at the near end, the side the game's own camera is
 * on. A body walks TOWARD that end, so it is met face-on; the bearer stands
 * braced AGAINST it, so the very same lens takes his back — which is the only
 * side of a survivor a player has ever seen, and the side every row's identity
 * was authored onto (the Keeper's cap worn backward, her ponytail, the number
 * on her shorts,
 * the Relief's rams and calf plates, a machine's visor bar). A front
 * three-quarter would have been a riot shield with a helmet over it, the same
 * picture three times.
 *
 * It is POSED, not walked: the bearer's side-step rides distance the way a
 * gait does, and a brace with its feet together is what this row is known by.
 * So it is stood on the mark with no drag behind it and given a moment to
 * settle — the lean is sprung, and the arms are SOLVED onto the shield's
 * handles every frame (`solveArm`), which takes a frame or two to arrive.
 *
 * The shield it holds is the CORDON on every row (`clear`), for the reason a
 * body stands in slot 6: a portrait is of the row, and the helmet taking the
 * held shield's colour would have made three survivors' pictures a record of
 * whatever was equipped the day they were shot.
 */
function survivorSubject(kind: SurvivorKind): Subject {
  const def = CONFIG.survivors[kind];
  return {
    group: 'survivors',
    id: kind,
    label: def.name,
    frame: 'body',
    // the body and the shield are `paddle`; the lit rim, the canisters, the
    // caps and the visor are the second mesh (`render/paddle.ts`)
    meshes: ['paddle', 'paddleLights'],
    pose(s) {
      // DRIVING, so a row with a visor wears it lit: the Relief's bar is its
      // one emissive thing and the whole of how it reads as a machine, and
      // dim is what it looks like standing down. Rows without one ignore it.
      s.wear(def, true);
      // THE SHIELD IS NOT IN THE SHOT. A survivor row is the PERSON — the
      // shield is `CONFIG.paddles`, a row of its own with art of its own —
      // and the same Cordon in all three pictures would have been the one
      // thing they had in common, across a frame too narrow to hold it
      // (2.2 wide against 1.9; the first shots came back cropped, which is
      // what the harness is for). The arms stay solved onto handles that are
      // no longer drawn, which from behind is a brace, and right.
      s.bare(true);
      // AND NO PACK (2026-09-24): the pack is the rig's, one build a tier,
      // with a portrait of its own — on the person it hid the back the row
      // was authored onto, and said which tier happened to be worn
      s.pack(null);
      const p = s.sim.paddle;
      // on the mark with no drag behind it: `px === x` is a bearer standing
      // still, and the side-step's phase is distance, not time
      p.x = p.px = s.stand.x;
      p.y = s.stand.y;
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/**
 * A BALL, at rest on its own light (2026-09-18).
 *
 * ALMOST still, and the almost is load-bearing. The stretch and the roll both
 * ride speed (`render/ball.ts`), and a portrait wants the object rather than a
 * moment of travel — but at a dead stop `travel` has no direction to aim the
 * stretch along. A crawl leaves `long` at 1.000 and the roll at nothing, and
 * gives the matrix a direction to be built from. The seam shows at rest
 * anyway: it is a band about the ball's own Y, which is world up until
 * something rolls it.
 *
 * The POOL it lights on the road is not in the shot, because there is no road
 * in here — the same reason the grounding is off for a body. The plate's stand
 * is what a portrait has instead.
 */
function ballSubject(kind: BallKind): Subject {
  const def = CONFIG.balls[kind];
  return {
    group: 'balls',
    id: kind,
    label: def.name,
    frame: 'energy',
    // the row's own sphere, and the halo over it. One mesh per row exists
    // because rows differ in geometry, so a shot names its own — and the
    // sprite pools, for the weather a row trails (`BallDef.wake`): a
    // fireball at rest still burns, and its portrait is the ball WITH its
    // flames. A plain row spawns nothing into them, so they cost the shot
    // nothing.
    // …and the sigils, for the one row that lays one under itself (the
    // Void, 2026-09-21): a flat mark under a floating ball is that row's
    // whole identity, and the pool draws nothing for any other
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
      // the lift ramps in over `ballFx.liftIn` and the serve blend runs out
      // over `serveBlend`, both on the presentation clock — so the ball has
      // to be given the seconds, not placed and photographed
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/**
 * A DROP, hovering (2026-09-18).
 *
 * The silhouette was already right in CSS — which is the information a drop
 * carries — so what the photograph adds is the FINISH, and the finish is the
 * ball's own (`energyMaterial`). That is why these share the balls' box: two
 * shelves making one claim have to be shot in one frame.
 *
 * What a still cannot carry either way is the MOTION signature — the orbit,
 * the stillness, the heartbeat. The street is where that lives.
 */
function dropSubject(kind: DropKind): Subject {
  const def = CONFIG.drops.kinds[kind];
  return {
    group: 'drops',
    id: kind,
    label: def.name,
    frame: 'energy',
    // this form's own mesh and the family's halo — never another form's, or
    // the lance would be standing in the cluster's portrait
    meshes: [`drop${def.form[0].toUpperCase()}${def.form.slice(1)}`, 'dropHalos'],
    pose(s) {
      // slot 0, and its own `id` left alone: a drop's id is only a phase
      // offset for the bob and the orbit, and `View.reset` zeroes the clock
      // they ride — so the same slot every time is the same picture every time
      const d = s.sim.drops[0];
      d.alive = true;
      d.kind = kind;
      d.x = s.stand.x;
      d.y = d.py = s.stand.y;
      // settled for the same frames as every other sitter, so one number
      // governs how long the whole table is given to arrive
      for (let i = 0; i < S.settle; i++) s.frame(S.walk.dt);
    },
  };
}

/**
 * A SHIELD, alone, facing the lens (2026-09-22).
 *
 * The one family that was NOT photographed, while a shield was a panel and a
 * rim — which CSS could draw honestly. A shield is an OBJECT now
 * (`PaddleDef.build`: a barrier in hazard stripes, a length of guardrail, a
 * net, a car door), and CSS drawing seventeen boxes in perspective is a
 * second renderer in the shell. So it is shot like everything else, in a box
 * of its own (`studio.frame.shield`, wide enough for the widest row the
 * perk stack allows, because SCALE IS INFORMATION and a narrower bar is the
 * trade).
 *
 * The bearer is OFF (`PaddleRig.alone`) — a survivor is a row of its own with
 * art of its own — and the rig is TURNED to face the lens, because the lens
 * stands at the near end like the game's camera, and unturned it would take
 * the shield's back: the side the player knows, but the side with the
 * handles on it. The portrait is the face the horde sees. It settles for the
 * same frames as a survivor so the sprung lean and the solved arms (still
 * solved, onto handles nobody is drawn holding) come to rest.
 */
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

/**
 * A PACK, alone, hung where the bearer would carry it (2026-09-24).
 *
 * The pack is an OBJECT the bearer wears (`render.paddle.packs`, one build a
 * tier) and the tier is the claim its page makes — three balls, four, six —
 * so it is shot the way a shield is: without the person, in a box of its own
 * sized to the biggest tier, SCALE BEING INFORMATION (the satchel is small in
 * its frame because a satchel is small). Its boxes hang on the bones a posed
 * bearer would hang them from (`PaddleRig.packOnly` leaves the bones and
 * takes the body), so a satchel sits behind a hip that is not drawn and the
 * straps run over shoulders that are not there — which from this lens reads
 * as a bag hanging, and is the same picture the street shows.
 *
 * UNTURNED, unlike a shield: the lens stands where the game's camera does,
 * and a pack is the one object whose OUTWARD face is the side the player
 * knows — so the three-quarter of its back the lens already takes is the
 * portrait. Worn by the Sentry (the studio's default), whose scale every
 * box is stated at.
 */
function packSubject(kind: PackKind): Subject {
  const def = CONFIG.stash.packs[kind];
  return {
    group: 'packs',
    id: kind,
    label: def.name,
    frame: 'pack',
    // the pack's boxes are the bearer's cel mesh; nothing lit rides an
    // unworn pack (the canisters are off with the body)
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

/** Every row of every table, in the order the contact sheet shows them —
 *  bodies, the people who hold the line, what they carry it in, what you
 *  hold, what you find. Nothing else depends on the order. */
export const SUBJECTS: Subject[] = [
  ...ZOMBIE_TYPES.map(bodySubject),
  ...SURVIVOR_KINDS.map(survivorSubject),
  ...PACK_KINDS.map(packSubject),
  // bare hands are no object to photograph (2026-09-24); the shelf draws a glyph
  ...PADDLE_KINDS.filter((k) => k !== 'hands').map(shieldSubject),
  ...BALL_KINDS.map(ballSubject),
  ...DROP_KINDS.map(dropSubject),
];
