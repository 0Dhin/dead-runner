// THE PUPPETS — every zombie and every corpse, as posed prim bodies, in two
// draw calls: one InstancedMesh of SHAPED boxes (`shapebox.ts`: a unit box
// that tapers and bevels per instance) under the character material for the
// bones, one unlit InstancedMesh for the eyes — and, since 2026-09-23, a
// third set of plain boxes that draws NOTHING in the main pass and the whole
// horde into the key's shadow map (`caster`). Reads the sim; owns only
// presentation state (eased angles, gait phase, facing, look, flinch clocks,
// the cloth's springs).
//
// WHO A BODY WAS is a LOOK (the character pass): its kind's plan, an outfit
// and a colourway (`config/zombies.ts`), rolled as it walks on and carried
// onto its corpse, so the horde is Halloway Street's people and not one
// mannequin at three sizes.
//
// Instance blocks are STABLE: live zombie z.id owns block z.id, corpse slot j
// owns block LIVE + j. A block that goes dark is written zero-scale once and
// then left alone; a settled corpse is likewise written once.
//
// The gait rides DISTANCE, never wall time: `phase` advances by how far the
// body actually moved, so one cycle always covers one stride of ground and
// the feet do not slide. A body the sim has stopped therefore stops stepping,
// on its own, without being told.

import { approach, clamp, lerp, smoothstep } from '../math.ts';
import {
  BoxGeometry, Color, Euler, Float32BufferAttribute, type InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3,
} from 'three';
import { CONFIG, SURVIVOR_KINDS, type BoneMorph, type ClothPiece, type Outfit, type PaddleKind, type Paint, type SceneDef, type SurvivorKind, type ZombieDef, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { f32, instanced, uploadFirst } from './instanced.ts';
import type { Stage } from './stage.ts';
import { B, BONE_COUNT, PARTS, PART_BONES_MAX, SLOT, SLOTS, boxMatrix, kindSkeleton, mergeMorph, shapeInto, type Skeleton, type Slot } from './body.ts';
import { type LightAttributes, glowAttribute, lampAttribute, makeCelMaterial } from './cel.ts';
import { shapeAttribute, shapedBoxGeometry, shapedDepthMaterial } from './shapebox.ts';
import { bodyLight } from './bodylight.ts';
import { type Glow, type Lamp, type SceneLight, glowAt, lampAt } from './set/light.ts';
import type { SkyState } from './sky.ts';
import {
  CLOTH_STATE, POSTURES, STRIDE_WALK, SWING_MAX, addLean, armDrift, armLag, breakSigOf, coilPose, corpsePose, flattenCorpse,
  flinchEnv, flinchPose, gaitPose, gaitSigOf, idlePose, lookPose, lungePose, makePose, posturePose, swingPiece,
  type GaitIn, type GaitSig, type Pose,
} from './gait.ts';
import { Parts } from './parts.ts';

// A live body's instance block IS its sim slot, and a corpse's is its corpse
// slot, so both of these have to be the sim's own pool sizes — not numbers
// that happen to match today.
const LIVE = CONFIG.pools.zombies;
const CORPSES = CONFIG.pools.corpses;
const N = BONE_COUNT;
const DISMEMBER = CONFIG.render.dismember;
/** the thrown parts' pool leads the mesh (`Parts`), always drawn; the
 *  packed bodies follow it (`Puppets.slotOf`) */
const PARTS_N = DISMEMBER.pool * PART_BONES_MAX;
const PARTS_EYES = DISMEMBER.pool * 2;
const CLOTH = CONFIG.render.cloth;
/** the breach line's light on the bodies near it (`render.breachLight`),
 *  its red taken linear once, the way every light term here is */
const BREACH = CONFIG.render.breachLight.bodies;
const BREACH_RED = new Color(CONFIG.render.colors.breach);
const FALL_SECONDS = 0.5;
const SETTLE_SECONDS = FALL_SECONDS + 0.6;
/** how far a corpse goes under the road as it sinks — its lying depth and
 *  a little, so the last box is covered */
const SINK_DEPTH = 0.55;
/** seconds a fresh corpse burns white — the stagger's flash, spent once on
 *  death, because a body that folds without a pop reads as fainting */
const KILL_FLASH = 0.22;
/** the corpse's drawn slide at a knock of 1; the row's knock scales it, so
 *  a heavy ball BOWLS a body over and a light one drops it where it stood */
const SLIDE = 0.35;
const TYPES: ZombieType[] = ['walker', 'runner', 'brute'];
/** how far a head may turn to watch the paddle (rad) */
const LOOK_MAX = 0.85;
/** How far the arms come up in each of a body's four states — see the note
 *  where they are used. Milling, walking in, pressing, committed. */
const REACH_HOLD = 0.4;
const REACH_WALK = 0.72;
const REACH_PRESS = 1.0;
const REACH_COMMIT = 1.15;

/**
 * A LOOK (2026-09-23, the character pass): one kind of body in one outfit in
 * one colourway — the skeleton its plan and its cloth compile to, the box
 * within each bone, the slot colours as the row states them and as the hour
 * lights them, and what each box's surface is (cloth or skin, for the
 * character light). Every block wears one (`Puppets.lookOf`), rolled when a
 * body walks on off its slot and the tick it entered, and carried onto its
 * corpse; the kind's FIRST look is its signature, the portrait's.
 */
interface Look {
  type: ZombieType;
  sk: Skeleton;
  locals: Matrix4[];
  /** the slot colours as stated, and as the hour lights them */
  base: Color[];
  lit: Color[];
  /** per bone: 1 cloth, 2 skin (`shapebox.ts`'s fourth number) */
  kind: Float32Array;
  /** how the strap and the tail move (`Outfit.cloth`) */
  strap: ClothPiece;
  tail: ClothPiece;
  /** the roll's weight: the outfit's, shared out over its colourways */
  weight: number;
  /** a head of hair whose colour is the BODY's (`CONFIG.hair`), not the look's */
  natural: boolean;
  /** one of the fallen's (`buildLooks`' last rows): the slung shield's two
   *  bones are sized on it, and `write` and `paint` know to ask whose */
  fallen: boolean;
}

/** a hanging piece that says nothing: it hangs, and swings freely */
const FREE: ClothPiece = { swing: 1, hang: true };
/** …and one that rides its bone like a box of it */
const RIGID: ClothPiece = { swing: 0, hang: false };

/** THE FALLEN WEARS YOUR SHIELD (2026-09-24): slung on the back, a slab off
 *  the collar in the row's body colour and a strip along its top in the rim's
 *  (`Puppets.fallen`'s `shield`) — the `back` bone and the strap re-anchored
 *  beside it, both RIGID on the chest so they never part. One size for every
 *  row, because it is a token and not a measurement: wider than the
 *  shoulders and proud of the head, so from this camera the strip shows
 *  over the head and the slab either side of the body, which is what a
 *  body forty pixels tall can carry. `SLUNG` is the two bones as a mask, the
 *  dismemberment's shape: `write` hides them when no shield was lost. */
const SLUNG_MORPH: Record<string, BoneMorph> = {
  back: { size: [0.74, 0.92, 0.06], offset: [0, 0.19, 0.045] },
  strap: { anchor: [0, 0.35, 0.5], pivot: [0, 0, 0.01], offset: [0, 0.65, 0.045], size: [0.8, 0.07, 0.12], bevel: 0.01 },
};
const SLUNG = (1 << B.back) | (1 << B.strap);

/** a slot resolved: its colour, and whether it is bare skin */
interface Worn { c: number; skin: boolean }

/** WHAT EVERY SLOT IS in an outfit and one colourway, off the kind's skin
 *  and hands: its colour, and whether it is bare skin (the character light
 *  warms skin). One record, annotated, so a slot added to `SLOTS` is a slot
 *  every look has to answer — the colour and the skin were two functions
 *  saying the same rules twice. */
function lookSlots(def: ZombieDef, o: Outfit, top: number): Record<Slot, Worn> {
  const skin: Worn = { c: def.skin, skin: true };
  const hands: Worn = { c: def.hands, skin: true };
  const cloth = (c: number): Worn => ({ c, skin: false });
  const paint = (p: Paint | undefined, fallback: Worn): Worn =>
    p === undefined ? fallback : p === 'top' ? cloth(top) : p === 'skin' ? skin : cloth(p);
  const bottom = paint(o.bottom, cloth(top));
  return {
    skin,
    hand: hands,
    top: cloth(top),
    arm: o.arm === 'skin' ? skin : cloth(top),
    bottom,
    shin: o.shin === 'bottom' ? bottom : paint(o.shin, bottom),
    sleeve: o.sleeve === 'skin' ? hands : cloth(top),
    shoes: o.shoes === 'skin' ? hands : paint(o.shoes, bottom),
    // a 'natural' head of hair is the BODY's (`Puppets.hairOf`); an unworn
    // hair bone has no size, and its colour is nobody's
    hair: o.hair === 'natural' ? cloth(CONFIG.hair[0]) : paint(o.hair, skin),
    accent: paint(o.accent, cloth(top)),
    coat: paint(o.coat, cloth(top)),
  };
}

function buildLooks(): { looks: Look[]; first: Record<ZombieType, number>; count: Record<ZombieType, number>; fallen: Record<SurvivorKind, number> } {
  const looks: Look[] = [];
  const first = {} as Record<ZombieType, number>;
  const count = {} as Record<ZombieType, number>;
  const fallen = {} as Record<SurvivorKind, number>;
  for (const t of TYPES) {
    const def = CONFIG.zombies[t];
    first[t] = looks.length;
    for (const o of def.outfits) {
      // the outfit's cloth over the kind's plan, bone by bone
      const sk = kindSkeleton(def, o);
      const locals: Matrix4[] = [];
      for (let i = 0; i < N; i++) locals.push(boxMatrix(sk, i, new Matrix4()));
      for (const top of o.top) {
        const slots = lookSlots(def, o, top);
        const kind = new Float32Array(N);
        for (let i = 0; i < N; i++) kind[i] = sk.slot[i] >= 0 && slots[SLOTS[sk.slot[i]]].skin ? 2 : 1;
        const base = SLOTS.map((slot) => new Color(slots[slot].c));
        looks.push({
          type: t, sk, locals, base, lit: base.map((c) => c.clone()), kind,
          strap: o.cloth?.strap ?? FREE, tail: o.cloth?.tail ?? FREE,
          weight: o.weight / o.top.length, natural: o.hair === 'natural', fallen: false,
        });
      }
    }
    count[t] = looks.length - first[t];
  }
  // THE FALLEN (2026-09-24): a walker in a survivor's own colours — the
  // jacket, the trousers, the gloves (`SurvivorDef.palette`) — over the
  // walker's first cut, so the one walking at you out of the horde is
  // recognisably the bearer you lost. Never rolled: worn by the one marked
  // body (`Zombie.fallen`), for whichever survivor fell.
  const walker = CONFIG.zombies.walker;
  const cut = walker.outfits[0];
  // …with the slung shield's bones sized (`SLUNG_MORPH`), whether or not a
  // shield was lost: `write` hides them when none was
  const sk = kindSkeleton(walker, { ...cut, morph: mergeMorph(cut.morph, SLUNG_MORPH) });
  const locals: Matrix4[] = [];
  for (let i = 0; i < N; i++) locals.push(boxMatrix(sk, i, new Matrix4()));
  for (const s of SURVIVOR_KINDS) {
    const [jacket, trousers, gloves] = CONFIG.survivors[s].palette;
    const o: Outfit = { ...cut, top: [jacket], bottom: trousers, shin: 'bottom', sleeve: 'top', shoes: trousers };
    const slots = lookSlots(walker, o, jacket);
    slots.hand = { c: gloves, skin: false };
    const kind = new Float32Array(N);
    for (let i = 0; i < N; i++) kind[i] = sk.slot[i] >= 0 && slots[SLOTS[sk.slot[i]]].skin ? 2 : 1;
    const base = SLOTS.map((slot) => new Color(slots[slot].c));
    fallen[s] = looks.length;
    looks.push({
      type: 'walker', sk, locals, base, lit: base.map((c) => c.clone()), kind,
      strap: RIGID, tail: cut.cloth?.tail ?? FREE, weight: 0, natural: false, fallen: true,
    });
  }
  // `lookOf` is a byte a block, so the table has to fit one
  if (looks.length > 255) throw new Error(`${looks.length} looks do not fit a byte`);
  return { looks, first, count, fallen };
}

/**
 * THE NUMBERS A BODY'S FRAME HANDS ITS HELPERS, as FIELDS (2026-09-23, the
 * performance pass). A number passed to a function V8 does not inline is
 * boxed — a fresh heap object a call — and `update` is far too long for its
 * helpers to be inlined into it, so the paint, the lamp light, the pose and
 * the cloth were each called with a handful of numbers per body per frame.
 * A field of an object is written in place. The frame-hygiene rule
 * (`docs/systems/render-bodies.md`) applied where it had not been — and most of the
 * 4 MB/s the probe first charged to this frame turned out to be V8 warming
 * up, which no change here can touch ("Rendering budget rules").
 */
interface Args {
  /** where the body stands in sim units, and how alight and how shocked */
  x: number; y: number; burn: number; shock: number;
  /** the root's lateral ride while standing (`compose`) */
  swayX: number;
  /** how far the drawn body is raised off the road (`write`) */
  lift: number;
  /** the tint (`paint`): a darkening, a reddening, a flash, the sink toward
   *  the road, ember and ice */
  dark: number; redden: number; flash: number; fade: number; heat: number; cold: number;
  /** the cloth's drive (`swingCloth`) */
  pace: number; fwd: number; lat: number; moving: number; phase: number; turn: number;
  hitFwd: number; hitRight: number; dt: number;
}

interface Flinch { fwd: number; right: number; t: number; mag: number; span: number }

interface Live {
  active: boolean;
  angles: Pose;
  phase: number;
  /** facing, a unit vector in world XZ */
  fx: number;
  fz: number;
  vx: number;
  vz: number;
  lastX: number;
  lastZ: number;
  /** smoothed |v| and its rate of change — the arms lag on these */
  speed: number;
  accel: number;
  /** smoothed turn rate of the facing, rad/s */
  turn: number;
  idle: number;
  look: number;
  /** eased 0..1: how far this body is reaching. Milling bodies let their arms
   *  hang; a body coming for you puts them up. */
  reach: number;
  sig: GaitSig;
  jitter: number;
  flinch: Flinch;
  type: ZombieType;
}

interface Downed {
  gen: number;
  angles: Pose;
  target: Pose;
  fx: number;
  fz: number;
  sig: GaitSig;
  jitter: number;
  /** how far off its back it came to rest — its sprawl's, signed per body */
  roll: number;
  settled: boolean;
  /** sunk all the way to the floor's colour; nothing more to write */
  faded: boolean;
  /** THE FLOOR'S BUDGET: drawn seconds since this corpse began sinking
   *  into the road (−1: not yet), how far it has sunk, and whether it is
   *  gone — drawn no more */
  sinking: number;
  sunk: number;
  gone: boolean;
  /** …and how many seconds the sink takes: the floor's `corpseSink`, or
   *  the Void's `well.take` for a body it UNMADE (`Corpse.taken`) — which
   *  goes under as it falls rather than after it has lain there */
  span: number;
  type: ZombieType;
  /** parts (bits into `PARTS`) the kill throws, on the first drawn frame —
   *  the throw needs this frame's composed bones, so it waits for them */
  fly: number;
  /** drawn seconds since this corpse appeared. The fall's clock is the
   *  sim's tick, which STOPS the moment a board resolves — and the board's
   *  LAST kill is exactly the corpse that then still has its whole fall to
   *  play, so it froze standing through the cleared ceremony. The fall runs
   *  on whichever clock is further along: tick time when the sim runs (and
   *  when a harness fast-forwards, so stills stay settled), drawn time when
   *  it has stopped — which is also what lets the final fall play in slow
   *  time through the punch-in (`render.ceremony.slow`). */
  wall: number;
}

export class Puppets {
  private readonly boxes: InstancedMesh;
  private readonly eyes: InstancedMesh;
  /** THE LOOKS (`Look`): every kind × outfit × colourway, and per kind
   *  where its looks start and how many there are */
  private readonly looks: Look[];
  private readonly lookFirst: Record<ZombieType, number>;
  private readonly lookCount: Record<ZombieType, number>;
  /** THE FALLEN's look, per survivor, and who fell on this board (2026-09-24) */
  private readonly fallenLook: Record<SurvivorKind, number>;
  private fallenAs: SurvivorKind | null = null;
  /** the shield the fallen carries on their back, and its two colours */
  private fallenShield: PaddleKind | null = null;
  private readonly slungBody = new Color();
  private readonly slungEdge = new Color();
  /** the look each block wears — rolled as a body walks on, carried to its
   *  corpse */
  private readonly lookOf = new Uint8Array(LIVE + CORPSES);
  /** …and the head of hair it has, where its look says 'natural' — an
   *  index into `CONFIG.hair`, lit for the hour in `hairLit` */
  private readonly hairOf = new Uint8Array(LIVE + CORPSES);
  private readonly hairLit: Color[] = CONFIG.hair.map((c) => new Color(c));
  /** the shaped box's per-instance numbers (`shapebox.ts`) */
  private readonly shapeAttr: InstancedBufferAttribute;
  /** SECONDARY MOTION (`gait.ts` `clothSpring`): per live slot, the strap's
   *  and the tail's swing about x and z and how fast each is moving —
   *  eight numbers a body (`CLOTH_STATE`) */
  private readonly cloth = new Float32Array(LIVE * CLOTH_STATE);
  private readonly live: Live[] = [];
  private readonly downed: Downed[] = [];
  /** THE PACKING (2026-09-23, the performance pass): each block that is
   *  drawn — a live body, a corpse on the floor — holds a SLOT, and the
   *  slots are packed after the thrown parts' pool, so the mesh draws, casts
   *  and uploads what is there and not the pool's capacity. A block without
   *  a slot (−1) is dark. Freed, a slot takes the LAST slot's block, moved
   *  whole (`release`). It was every block of the mesh (6 120 then, 6 312
   *  now) every frame whatever was
   *  alive — a quarter of them on a busy street board. */
  private readonly slotOf = new Int16Array(LIVE + CORPSES).fill(-1);
  private readonly blockAt = new Int16Array(LIVE + CORPSES);
  private used = 0;
  /** the shape attribute changed (a body dressed, a slot moved, a part
   *  thrown): send it with this frame's uploads */
  private shapeDirty = false;
  /** DISMEMBERMENT (`CONFIG.render.dismember`, `render/parts.ts`). Per block,
   *  which BONES are gone (a bit per bone, `PARTS[..].mask`); `write` hides
   *  them in the one place, never per pose generator — the overlay law's
   *  cousin. A live block's mask carries onto its corpse. */
  private readonly lost = new Uint32Array(LIVE + CORPSES);
  /** parts (bits into `PARTS`) a LIVING body throws this frame, and the sim
   *  direction of the blow that took them — set in `consume`, spent after
   *  the body's bones are composed */
  private readonly flyLive = new Uint32Array(LIVE);
  private readonly flyDir = new Float32Array(LIVE * 2);
  /** killed by a blast this batch: the blast takes EVERYTHING still on the
   *  body — it is the spectacle moment, and `blastDamage` means a blast
   *  kill is never a partial anyway. The blast event precedes its kills in
   *  the same batch (sim.ts emits in that order), which is the whole
   *  mechanism; a ball kill in the same tick riding along is more shower
   *  in a blast tick, not a bug worth state. */
  private readonly blastKill = new Uint8Array(LIVE);
  /** the wear as of the KILL, stashed per slot on the event and consumed at
   *  the corpse's first drawn frame. The corpse must not read the live
   *  block's mask then: the sim reuses zombie slots, and a new body
   *  activating the slot in between clears it — the corpse then GREW ITS
   *  ARM BACK beside the part it had already thrown (2026-09-17). `killFly`
   *  is the same stash for a throw the hit queued but the death outran. */
  private readonly killMask = new Uint32Array(LIVE);
  private readonly killFly = new Uint32Array(LIVE);
  /** …and WHO IT WAS, stashed the same way for the same reason: a corpse
   *  dressed off the live block on its first drawn frame could wear the
   *  next body's look, if the slot had re-armed the same kind in between
   *  (found in review, 2026-09-23). `killDressed` says the stash is real —
   *  the body had been drawn, so it had been dressed. */
  private readonly killLook = new Uint8Array(LIVE);
  private readonly killHair = new Uint8Array(LIVE);
  private readonly killDressed = new Uint8Array(LIVE);
  private readonly parts: Parts;
  /** scratch for the floor's budget: the drawn corpses' ticks, sorted */
  private readonly ticks = new Float64Array(CORPSES);

  // scratch — the pose path allocates nothing
  private readonly world: Matrix4[] = [];
  private readonly mRoot = new Matrix4();
  private readonly mLocal = new Matrix4();
  private readonly mDraw = new Matrix4();
  private readonly mFall = new Matrix4();
  private readonly q = new Quaternion();
  private readonly qBase = new Quaternion();
  private readonly qYaw = new Quaternion();
  private readonly qFall = new Quaternion();
  private readonly v = new Vector3();
  private readonly vScale = new Vector3();
  private readonly axis = new Vector3();
  private readonly vTip = new Vector3();
  private readonly vNow = new Vector3();
  private readonly euler = new Euler();
  private readonly color = new Color();
  private readonly white = new Color(CONFIG.render.colors.stagger);
  private readonly red = new Color(CONFIG.render.colors.breach);
  /** ALIGHT and CHILLED (2026-09-20): the ember a burning body is pulled
   *  toward and lit from within by (`vfx.fire`), and the ice a chilled one
   *  takes — the sprites say it in the air, this says it on the body */
  private readonly ember = new Color(CONFIG.vfx.fire.ember);
  private readonly ice = new Color(CONFIG.balls.frost.glow);
  /** the grey a body goes the moment it dies … */
  private readonly corpseTint = new Color(CONFIG.render.colors.corpse);
  /** …and the ground it then sinks into, which is the scene's own road */
  private readonly groundTint = new Color(CONFIG.render.colors.corpse);
  /** doubles from the first write, so V8 never has to widen a field */
  private readonly arg: Args = {
    x: 0.5, y: 0.5, burn: 0.5, shock: 0.5, swayX: 0.5, lift: 0.5,
    dark: 0.5, redden: 0.5, flash: 0.5, fade: 0.5, heat: 0.5, cold: 0.5,
    pace: 0.5, fwd: 0.5, lat: 0.5, moving: 0.5, phase: 0.5, turn: 0.5, hitFwd: 0.5, hitRight: 0.5, dt: 0.5,
  };
  private readonly gaitIn: GaitIn = { phase: 0.5, swing: 0.5, swingN: 0.5, fwdFrac: 0.5, latFrac: 0.5, kneeBase: 0.5, thighBias: 0.5, lean: 0.5, limp: 0.5 };
  private readonly pA = makePose();
  private readonly pB = makePose();
  private readonly zero = new Object3D();
  private readonly eyeColor: Record<ZombieType, Color>;
  /** each block's own take on its palette — a little lighter or darker, a
   *  little warmer or cooler — so a crowd is not clones. Set when a body
   *  walks on, carried to its corpse. */
  private readonly tone = new Float32Array(LIVE + CORPSES).fill(1);
  private readonly warm = new Float32Array(LIVE + CORPSES);
  /** the lamp light on each bone, and where it comes from — see `cel.ts`;
   *  written for every body, every frame */
  private readonly lampAttr: LightAttributes;
  private readonly lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  /** …and the balls' light, in their own colour (`render/ball.ts`) */
  private readonly glowAttr: LightAttributes;
  private readonly glow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  /** the breach line's light this frame (`Stage.breachLight`) */
  private breach = 0;
  /** the hour the palettes were last lit for, so a still sky costs nothing */
  private litTint = -1;
  private litGain = -1;
  private time = 0;

  constructor(private readonly stage: Stage) {
    // the bodies' blocks, then the detached parts' — the parts pool rides in
    // the SAME two meshes (the "two draw calls" invariant, kept on purpose),
    // in slots after every body's, so block arithmetic never learns about it
    const cap = PARTS_N + (LIVE + CORPSES) * N;
    // THE SHAPED BOX (2026-09-23): the unit box with its edges stitched, so a
    // bone can taper and bevel per instance — still one geometry, still one
    // draw (`shapebox.ts`)
    const geo = shapedBoxGeometry();
    this.lampAttr = lampAttribute(geo, cap);
    this.glowAttr = glowAttribute(geo, cap);
    this.shapeAttr = shapeAttribute(geo, cap);
    this.boxes = instanced(stage.scene, geo, makeCelMaterial({ character: true }), cap);
    // The horde CATCHES the key's shadow on these boxes and CASTS it from a
    // second set (`caster`, below) — one extra draw in the depth pass for
    // every body and every corpse, as it always was
    this.boxes.receiveShadow = true;
    // THE SHADOW'S OWN BOXES (2026-09-23): the bevel is 32 triangles a box
    // that a shadow two and a half centimetres a texel cannot show, and the
    // depth pass draws every box the main pass does. So the key's map is
    // drawn from PLAIN boxes — twelve triangles — sharing the bodies' own
    // instance matrices and shapes (the same attribute objects, uploaded
    // once), taper and all (`shapedDepthMaterial`; the inset is zero, so
    // no bevel). three has no "shadow only" flag, and its shadow pass tests
    // the MAIN camera's layers, so the set draws NOTHING in the main pass —
    // its count is zero there (`onBeforeRender`, which three calls before
    // every main-pass draw and never in the shadow pass) — and all of it in
    // the shadow pass (`onBeforeShadow`), which runs first every frame.
    const casterGeo = new BoxGeometry(1, 1, 1);
    casterGeo.setAttribute('inset', new Float32BufferAttribute(new Float32Array(casterGeo.attributes.position.count * 3), 3));
    casterGeo.setAttribute('shape', this.shapeAttr);
    // built empty and handed the bodies' own buffers, so nothing is
    // allocated to be thrown away. The COLOURS are shared for one reason
    // only: three keys a depth program on whether the mesh has instance
    // colours, and the bearer's does (`paddle.ts`), so sharing them makes
    // the two one program — built at boot by this set, which is drawn under
    // the title, where the bearer (chrome) is not (found in review)
    const caster = new InstancedMesh(casterGeo, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0);
    caster.instanceMatrix = this.boxes.instanceMatrix;
    caster.instanceColor = this.boxes.instanceColor;
    caster.frustumCulled = false;
    caster.castShadow = true;
    caster.customDepthMaterial = shapedDepthMaterial();
    caster.onBeforeShadow = () => { caster.count = this.boxes.count; };
    caster.onBeforeRender = () => { caster.count = 0; };
    // named, because the studio shows a shot's meshes BY NAME and a body's
    // portrait wants its own shadow falling across it
    caster.name = 'bodyCasters';
    stage.scene.add(caster);
    // the shot harness measures corpses off this mesh's raw matrices and has
    // to find it among every other InstancedMesh in the scene by name — the
    // set's prop mesh is the same geometry and material. It learns the block
    // layout from `__zb.bones`: the mesh's count stopped being a whole number
    // of bodies when the part pool moved in.
    this.boxes.name = 'bodies';
    this.eyes = instanced(stage.scene, new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), (LIVE + CORPSES + DISMEMBER.pool) * 2);
    // named for the same reason the boxes are: a harness finds what it needs
    // by name, never by guessing which InstancedMesh is which. The studio
    // (`src/studio/`) shows exactly the meshes a portrait is of and hides the
    // rest, so a mesh nobody named cannot wander into the shot.
    this.eyes.name = 'bodyEyes';

    const built = buildLooks();
    this.looks = built.looks;
    this.lookFirst = built.first;
    this.lookCount = built.count;
    this.fallenLook = built.fallen;
    this.eyeColor = {} as never;
    for (const t of TYPES) this.eyeColor[t] = new Color(CONFIG.zombies[t].eyes);
    for (let i = 0; i < N; i++) this.world.push(new Matrix4());
    for (let i = 0; i < LIVE; i++) {
      this.live.push({
        active: false, angles: makePose(), phase: 0, fx: 0, fz: 1, vx: 0, vz: 0, lastX: 0, lastZ: 0,
        speed: 0, accel: 0, turn: 0, idle: 0, look: 0, reach: 0.7,
        sig: gaitSigOf(i), jitter: 1, flinch: { fwd: 0, right: 0, t: 99, mag: 0, span: 1 }, type: 'walker',
      });
    }
    for (let j = 0; j < CORPSES; j++) {
      this.downed.push({ gen: -1, angles: makePose(), target: makePose(), fx: 0, fz: 1, sig: gaitSigOf(j), jitter: 1, roll: 0, settled: false, faded: false, sinking: -1, sunk: 0, gone: false, span: CONFIG.render.corpseSink, type: 'walker', fly: 0, wall: 0 });
    }
    this.zero.scale.setScalar(0);
    this.zero.updateMatrix();
    // the parts' pool is FIRST, always drawn (a few dozen instances); the
    // bodies are packed after it (`slotOf`)
    this.parts = new Parts(this.boxes, this.eyes, 0, 0, this.lampAttr, this.glowAttr, this.shapeAttr, this.zero.matrix, () => { this.shapeDirty = true; });
    this.reset();
  }

  /** how far below the road a body that went OVER THE EDGE lands
   *  (`ground.drop`); 0 where there is no edge to go over */
  private dropDepth = 0;
  /** nothing under the edges (`ground.drop.void`): a body over one FALLS */
  private abyss = false;
  /** per corpse slot, how far through its fall into the void a body is
   *  (0..1, 1 once it is gone; −1 for a body that did not go into it) and
   *  where its middle is — what the view sheds its pixels from */
  private readonly abyssK = new Float32Array(CONFIG.pools.corpses).fill(-1);
  private readonly abyssPos = new Float32Array(CONFIG.pools.corpses * 3);

  /** Stand the horde in a new place: the road is what a corpse sinks into. */
  show(scene: SceneDef): void {
    this.groundTint.set(scene.ground.road);
    this.parts.show(scene.ground.road);
    this.dropDepth = scene.ground.drop?.depth ?? 0;
    this.abyss = scene.ground.drop?.void === true;
  }

  /** corpse slot `j`'s fall into the void: its progress (0..1, 1 gone) with
   *  its middle written to `out` as world x, y, z — or −1 */
  abyssAt(j: number, out: { x: number; y: number; z: number }): number {
    const k = this.abyssK[j];
    if (k < 0) return k;
    out.x = this.abyssPos[j * 3];
    out.y = this.abyssPos[j * 3 + 1];
    out.z = this.abyssPos[j * 3 + 2];
    return k;
  }

  /**
   * Light the horde for the hour. The looks' colours (`CONFIG.zombies`: a
   * kind's skin, an outfit's cloth) are the horde's identity and never
   * change; a sky's `bodies` row is the light they are standing in. One row
   * per hour rather than a palette per hour — a walker has to be the same
   * walker whenever it is walking.
   *
   * Live bodies are painted every frame and pick this up on the next one;
   * corpses are painted when they land and as they fade, and lie in whatever
   * light they landed in after that — which is the road's, and the road is
   * lit live.
   */
  private light(sky: SkyState): void {
    if (sky.bodyTint === this.litTint && sky.bodyGain === this.litGain) return;
    this.litTint = sky.bodyTint;
    this.litGain = sky.bodyGain;
    // the hour's light on a body (`bodyLight`) — normalised so `gain` is the
    // only brightness dial, in linear, where a light × albedo multiply belongs
    const c = bodyLight(sky, this.color);
    for (const look of this.looks) {
      for (let i = 0; i < look.base.length; i++) look.lit[i].copy(look.base[i]).multiply(c);
    }
    for (let i = 0; i < this.hairLit.length; i++) this.hairLit[i].set(CONFIG.hair[i]).multiply(c);
  }

  /** how much lamp light a body at sim (x, y) stands in, onto all its bones.
   *  `burn` is how alight it is: a burning body LIGHTS ITSELF through the
   *  same per-instance term the balls use, from within — which is the
   *  strongest read a fire on a body has, and costs no light. */
  private lampOn(block: number, light: SceneLight): void {
    const { x, y, burn, shock } = this.arg;
    lampAt(light.casters, x, y, this.lamp);
    const k = this.lamp.steady * light.steady + this.lamp.flicker * light.flicker;
    const arr = f32(this.lampAttr.light);
    const ld = f32(this.lampAttr.dir);
    // and the balls': a body a ball passes lights up in the ball's colour,
    // on the side the ball is — its middle is what the direction is taken to
    glowAt(light.glows, x, y, 0.7, this.glow);
    const g = f32(this.glowAttr.light);
    const gd = f32(this.glowAttr.dir);
    let gr = this.glow.r;
    let gg = this.glow.g;
    let gb = this.glow.b;
    let gdx = this.glow.dx;
    let gdy = this.glow.dy;
    let gdh = this.glow.dh;
    // …and THE BREACH LINE's red (`render.breachLight`, 2026-09-22), which
    // was a GPU point light: a body within reach of the line stands in its
    // glow, lit from the line's side and a little from below — the band is
    // on the road, under a body's middle. Through the balls' term, so it
    // costs no light; the bearer takes none of it.
    const bk = this.breach;
    if (bk > 0) {
      const d = Math.abs(y - CONFIG.breach.y);
      if (d < BREACH.reach) {
        const f = 1 - d / BREACH.reach;
        const w = f * f * BREACH.gain * bk;
        const was = gr + gg + gb;
        gr += BREACH_RED.r * w;
        gg += BREACH_RED.g * w;
        gb += BREACH_RED.b * w;
        // the direction, weighted by how much of each light there is
        const add = (BREACH_RED.r + BREACH_RED.g + BREACH_RED.b) * w;
        gdx *= was; gdy = gdy * was - add * Math.sign(y - CONFIG.breach.y || 1); gdh = gdh * was - add * 0.4;
        const n = Math.sqrt(gdx * gdx + gdy * gdy + gdh * gdh) || 1;
        gdx /= n; gdy /= n; gdh /= n;
      }
    }
    // …and a SHOCKED body (`vfx.arc.glow`, `Puppets.shock`) lights itself
    // the same way for the moment the charge is in it, white-lilac
    if (shock > 0) {
      const S = CONFIG.vfx.arc.glow;
      gr += S.r * S.gain * shock;
      gg += S.g * S.gain * shock;
      gb += S.b * S.gain * shock;
    }
    const within = Math.max(burn, shock);
    if (within > 0) {
      if (burn > 0) {
        const F = CONFIG.vfx.fire.glow;
        gr += F.r * F.gain * burn;
        gg += F.g * F.gain * burn;
        gb += F.b * F.gain * burn;
      }
      // the light is on the body, so it comes from above and all round
      // it: pull the direction toward straight up
      gdx *= 0.3; gdy *= 0.3; gdh = gdh * 0.3 + within;
      const n = Math.sqrt(gdx * gdx + gdy * gdy + gdh * gdh) || 1;
      gdx /= n; gdy /= n; gdh /= n;
    }
    const at = this.base(block);
    for (let i = 0; i < N; i++) {
      const j = (at + i) * 3;
      arr[at + i] = k;
      // sim axes to world: x is x, up is up, up the lane is −z
      ld[j] = this.lamp.dx; ld[j + 1] = this.lamp.dh; ld[j + 2] = -this.lamp.dy;
      g[j] = gr; g[j + 1] = gg; g[j + 2] = gb;
      gd[j] = gdx; gd[j + 1] = gdh; gd[j + 2] = -gdy;
    }
  }

  /** SHOCKED (`BallDef.arc`, 2026-09-21): drawn seconds a live body has
   *  the charge in it — lit from within and flashed, off the `arc` event
   *  the view relays. Presentation only, as the flinch is. */
  private readonly shocked = new Float32Array(LIVE);

  /** WHO FELL, for the one marked body on this board to wear (`Zombie.fallen`)
   *  — and WHAT THEY CARRIED: the shield row slung on their back
   *  (`SLUNG_MORPH`), in its own colours. A row with no object (the bare
   *  hands) is nothing to carry. */
  fallen(who: SurvivorKind | null, shield: PaddleKind | null = null): void {
    this.fallenAs = who;
    const row = shield === null ? null : CONFIG.paddles[shield];
    this.fallenShield = row && row.build.parts.length > 0 ? shield : null;
    if (row) {
      this.slungBody.set(row.body);
      this.slungEdge.set(row.edge);
    }
  }

  shock(id: number, seconds: number): void {
    if (id >= 0 && id < LIVE) this.shocked[id] = Math.max(this.shocked[id], seconds);
  }

  /** how a fire on a body breathes: 0.3..1, its own phase per slot */
  private flick(id: number): number {
    return 0.65 + 0.25 * Math.sin(this.time * 23 + id * 1.7) + 0.1 * Math.sin(this.time * 9.1 + id * 0.9);
  }

  reset(): void {
    for (const l of this.live) l.active = false;
    for (const d of this.downed) { d.gen = -1; d.settled = false; d.faded = false; d.fly = 0; d.sinking = -1; d.sunk = 0; d.gone = false; d.span = CONFIG.render.corpseSink; }
    this.abyssK.fill(-1);
    this.slotOf.fill(-1);
    this.used = 0;
    this.lost.fill(0);
    this.shocked.fill(0);
    this.flyLive.fill(0);
    this.blastKill.fill(0);
    this.killMask.fill(0);
    this.killFly.fill(0);
    this.killDressed.fill(0);
    this.parts.reset();
    this.shapeDirty = true;
  }

  /**
   * Hits become flinches, near misses become smaller ones, and the kill event
   * hands the live pose to a corpse.
   *
   * A near miss must never step on a real hit: it is taken only once the hit's
   * own envelope has most of the way run out, and it plays at a third of the
   * size over a shorter window. A body being shot at twitches; a body being
   * struck is thrown.
   */
  consume(sim: Sim): void {
    let blastSeen = false;
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      if (e.kind === 'blast') { blastSeen = true; continue; }
      // A BODY OVER THE EDGE is a corpse too (`Sim.fall`), and crosses the
      // same way a kill does: the arms it had lost and who it was — before
      // this, a body that lost an arm and then fell grew it back
      if (e.kind === 'fall') { this.stashDead(e.id); continue; }
      const hit = e.kind === 'hit' || e.kind === 'kill';
      if (!hit && e.kind !== 'near') continue;
      // a kill after a blast in the same batch is the blast's (see the
      // field's note) — marked before the drawn-body guard, because a blast
      // dismembers what it kills whether or not a frame ever drew it alive.
      // The wear and any unspent throw cross HERE, on the event (see
      // `killMask`'s note): the live block's own mask may belong to a new
      // body by the time the corpse is first drawn.
      if (e.kind === 'kill') {
        if (blastSeen) this.blastKill[e.id] = 1;
        this.stashDead(e.id);
      }
      const l = this.live[e.id];
      if (!l || !l.active) continue;
      if (!hit && l.flinch.t < l.flinch.span * 0.7) continue; // a real one is still playing
      // WHERE IT CAME FROM, in the body frame — which is what `flinchPose`
      // wants, because a body jerks away from a threat rather than toward it.
      // Both events report a direction pointing AWAY from the threat (a hit
      // carries the damage's own travel, into the body; a near miss carries
      // ball → body), so both are negated. The body faces (fx, fz), and its
      // own right is (−fz, fx) under that yaw.
      const dx = -e.nx;
      const dz = e.ny;
      l.flinch.fwd = dx * l.fx + dz * l.fz;
      l.flinch.right = dx * -l.fz + dz * l.fx;
      l.flinch.t = 0;
      l.flinch.mag = hit ? 1 : 0.34;
      l.flinch.span = hit ? Math.max(0.2, sim.zombies[e.id].def.stagger + 0.1) : 0.34;

      // WEAR: a hit that cost hp costs a WHOLE ARM, and the part FLIES with
      // the blow — persistent damage you can read at a glance (a brute down
      // both arms is nearly done), and it survives onto the corpse. The head
      // is a kill's alone: lit eyes are the tell a body is still running.
      // Derived, not counted — `def.hp − hp` says how many arms should be
      // gone, so a hit the renderer never saw self-heals on the next one.
      if (e.kind === 'hit') {
        const z = sim.zombies[e.id];
        const want = Math.min(2, z.def.hp - z.hp);
        const leftFirst = breakSigOf(e.id, z.hp).leftFirst;
        let have = (this.lost[e.id] & PARTS[0].mask ? 1 : 0) + (this.lost[e.id] & PARTS[1].mask ? 1 : 0);
        for (let n = 0; n < 2; n++) {
          const p = leftFirst ? n : 1 - n;
          if (have >= want || this.lost[e.id] & PARTS[p].mask) continue;
          this.lost[e.id] |= PARTS[p].mask;
          this.flyLive[e.id] |= 1 << p;
          have++;
        }
        if (this.flyLive[e.id]) {
          this.flyDir[e.id * 2] = e.nx;
          this.flyDir[e.id * 2 + 1] = e.ny;
        }
      }
    }
  }

  update(sim: Sim, alpha: number, dt: number, light: SceneLight): void {
    this.time += dt;
    const A = this.arg;
    this.light(light.sky);
    this.breach = this.stage.breachLight();
    const { wx, wz } = this.stage;
    const kEase = approach(16, dt);
    const kVel = approach(12, dt);
    const kFace = approach(6, dt);
    const kLook = approach(4, dt);
    const kSlow = approach(5, dt);
    const kReach = approach(1.6, dt);
    const kFall = approach(9, dt);
    const tick = sim.tick;
    const commitTicks = Math.round(CONFIG.breach.commitWindup * CONFIG.sim.hz);
    // where the player is, for the heads to watch
    const paddleX = wx(lerp(sim.paddle.px, sim.paddle.x, alpha));
    const paddleZ = wz(CONFIG.paddle.y);

    // ── the living ──────────────────────────────────────────────────────
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      const l = this.live[z.id];
      if (!z.alive) {
        if (l.active) { l.active = false; this.release(z.id); }
        continue;
      }
      const def = z.def;
      const x = wx(lerp(z.px, z.x, alpha));
      const zz = wz(lerp(z.py, z.y, alpha));
      if (!l.active) {
        l.active = true;
        // a slot to be drawn in, before anything is written into it
        this.claim(z.id);
        l.type = z.type;
        l.lastX = x;
        l.lastZ = zz;
        l.vx = l.vz = 0;
        l.speed = def.speed;
        l.accel = 0;
        l.turn = 0;
        l.fx = 0;
        l.fz = 1;
        l.look = 0;
        l.reach = REACH_WALK;
        l.phase = l.sig.phase;
        l.idle = l.sig.phase * 3;
        l.jitter = 0.93 + 0.14 * ((z.id * 0.7548776662) % 1);
        this.tone[z.id] = 0.86 + 0.28 * ((z.id * 0.3819660113 + 0.21) % 1);
        this.warm[z.id] = ((z.id * 0.6180339887 + 0.5) % 1 - 0.5) * 0.14;
        // WHO IT WAS, and the cloth hanging still — the fallen in their
        // own colours, whoever they were
        if (z.fallen && this.fallenAs) {
          this.lookOf[z.id] = this.fallenLook[this.fallenAs];
          this.hairOf[z.id] = 0;
          this.setShape(z.id);
        } else this.dress(z.id, z.type, z.id, z.enterTick);
        this.cloth.fill(0, z.id * CLOTH_STATE, (z.id + 1) * CLOTH_STATE);
        l.flinch.t = 99;
        // it walks on already carrying its posture, not standing to attention
        this.pA.fill(0);
        posturePose(this.pA, POSTURES[z.type], l.sig, REACH_WALK);
        l.angles.set(this.pA);
        this.lost[z.id] = 0;
        this.flyLive[z.id] = 0;
        // killMask, killFly and blastKill are NOT cleared here: they are a
        // dead body's stash for its corpse, and this activation may be the
        // very slot reuse the stash exists to survive
        this.tint(1, 0, 0, 0, 0, 0);
        this.paint(z.id, false);
      }
      // velocity from the DRAWN motion, smoothed — the gait rides distance
      if (dt > 0) {
        l.vx += ((x - l.lastX) / dt - l.vx) * kVel;
        l.vz += ((zz - l.lastZ) / dt - l.vz) * kVel;
      }
      l.lastX = x;
      l.lastZ = zz;
      const speed = Math.sqrt(l.vx * l.vx + l.vz * l.vz);
      l.accel += ((speed - l.speed) / Math.max(dt, 1e-4) - l.accel) * kSlow;
      l.speed += (speed - l.speed) * kSlow;

      // FACING. Mostly down the arena at the player, leaning into wherever it
      // is actually going — so a body that cuts sideways turns to do it.
      const lean = Math.min(1, speed / (def.speed * 0.8)) * 0.9;
      let tx = 0;
      let tz = 1;
      if (speed > 1e-4) { tx += (l.vx / speed) * lean; tz += (l.vz / speed) * lean; }
      const tl = Math.sqrt(tx * tx + tz * tz) || 1;
      const pfx = l.fx;
      l.fx += (tx / tl - l.fx) * kFace;
      l.fz += (tz / tl - l.fz) * kFace;
      const fl = Math.sqrt(l.fx * l.fx + l.fz * l.fz) || 1;
      l.fx /= fl;
      l.fz /= fl;
      if (dt > 0) l.turn += (((l.fx - pfx) / dt) * 1.4 - l.turn) * kSlow;
      // its own right, and how its travel splits fore/aft vs sideways
      const rx = -l.fz;
      const rz = l.fx;
      let fwdFrac = 0;
      let latFrac = 0;
      if (speed > 1e-4) {
        fwdFrac = (l.vx * l.fx + l.vz * l.fz) / speed;
        latFrac = (l.vx * rx + l.vz * rz) / speed;
      }

      const look = this.looks[this.lookOf[z.id]];
      const sk = look.sk;
      const po = POSTURES[z.type];
      const moving = smoothstep(Math.min(1, speed / (def.speed * 0.3)));
      const swingN = Math.min(1.15, speed / def.speed);
      // the stride scales with the LEG (`Skeleton.leg`): a short-legged
      // brute takes shorter steps for the same ground, or its feet slide
      l.phase += (speed * dt * Math.PI * 2) / (STRIDE_WALK * l.sig.stride * sk.scale * sk.leg);
      l.idle += dt;

      const g = this.gaitIn;
      g.phase = l.phase; g.swing = SWING_MAX * 0.82 * swingN; g.swingN = swingN; g.fwdFrac = fwdFrac; g.latFrac = latFrac;
      g.kneeBase = po.kneeBase; g.thighBias = po.thighBias; g.lean = po.lean; g.limp = l.sig.limp;
      const bob = gaitPose(this.pA, g);
      const ride = idlePose(this.pB, l.idle, l.sig.breakOff, po.kneeBase);
      const t = this.pA;
      for (let k = 0; k < t.length; k++) t[k] = this.pB[k] + (t[k] - this.pB[k]) * moving;

      // the undead carriage, the commit, the hit — overlays, in that order
      const stunned = z.staggerUntil > tick;
      const committed = z.commitAt >= 0;
      const coil = committed ? 1 - smoothstep((tick - z.commitAt) / commitTicks) : 0;
      const lunge = committed ? smoothstep((tick - z.commitAt - commitTicks) / (commitTicks * 1.6)) : 0;
      // THE ARMS COME UP WHEN IT MEANS IT. A zombie milling in the crowd
      // lets them hang and shuffles; one that has picked you out reaches. The
      // classic silhouette is worth more as something a body ARRIVES at than
      // as a pose it holds all the time, so this is eased rather than switched
      // and the transition is the tell — you can see one decide.
      const holding = !z.pressing && z.holdUntil >= 0;
      const want = committed ? REACH_COMMIT : z.pressing ? REACH_PRESS : holding ? REACH_HOLD : REACH_WALK;
      l.reach += (want - l.reach) * kReach;
      const press = z.pressing && !committed ? 1 : 0;
      posturePose(t, po, l.sig, l.reach * (1 - coil * 0.75));
      if (press) addLean(t, 0.1);
      armDrift(t, l.sig, l.idle, l.phase, po.forearmPlay);
      armLag(t, l.turn, clamp(l.accel, -2, 2) / def.speed * 0.25);
      coilPose(t, coil);
      lungePose(t, lunge);

      // THE HEAD WATCHES YOU. Yaw toward the paddle relative to the body's
      // own facing, clamped and eased — a body that never turns its head is
      // the tell that nothing behind the eyes is running.
      const dxp = paddleX - x;
      const dzp = paddleZ - zz;
      // …and the MINUS is the whole of it (2026-09-18). A positive yaw turns a
      // face toward the rig's own LEFT (`lookPose`, whose face is on local −z),
      // while this angle is positive when the target is on the body's RIGHT —
      // so without it every head in the horde watched the MIRROR of the
      // paddle, turning away as the player crossed the lane. `paddle.ts` had
      // the convention right all along (`-Math.atan2`, the bearer watching the
      // ball), which is what made the two comparable at all.
      //
      // Found by the studio (`src/studio/`), which parks a body and aims its
      // head at a mark, and MEASURED in the street: one body pinned mid-lane
      // with only the RENDERER driven, the eye midpoint read against the
      // body's own axis with the paddle hard left and hard right. The head
      // swung 0.0100 per unit of paddle AGAINST it before and 0.0100 WITH it
      // after — the same number, which is what a sign is.
      const wantLook = -Math.atan2(dxp * rx + dzp * rz, dxp * l.fx + dzp * l.fz);
      // …and it locks on at the same time. A body still in the crowd only
      // half-tracks you; the idle's own scan is doing most of its head motion.
      const focus = stunned ? 0 : holding ? 0.45 : 1;
      const target = clamp(wantLook, -LOOK_MAX, LOOK_MAX) * focus;
      l.look += (target - l.look) * kLook;
      // the posture already holds the head level against the fold; this is
      // only the gaze, tipped a little down at a paddle below it
      lookPose(t, l.look, -0.12 * (1 - coil));

      l.flinch.t += dt;
      const fk = flinchEnv(l.flinch.t / l.flinch.span) * l.flinch.mag;
      flinchPose(t, l.flinch.fwd, l.flinch.right, fk);

      const a = l.angles;
      for (let k = 0; k < a.length; k++) a[k] += (t[k] - a[k]) * kEase;
      // THE CLOTH (`clothSpring`): a tie, an apron, a coat's tail swing on
      // springs of their own off how the body moves — hanging true under a
      // folded trunk, trailing the walk, swinging with the step, thrown by
      // a hit — after the ease, so the spring is the only lag they have
      A.pace = speed / def.speed;
      A.fwd = fwdFrac;
      A.lat = latFrac;
      A.moving = moving;
      A.phase = l.phase;
      A.turn = l.turn;
      A.hitFwd = l.flinch.fwd * fk;
      A.hitRight = l.flinch.right * fk;
      A.dt = dt;
      this.swingCloth(z.id, look, a);

      // root: on the floor, facing (fx, fz), bobbing with the stride, shaking
      // while stunned, coiling down as it commits
      const s = sk.scale * l.jitter;
      const shake = stunned ? Math.sin(this.time * 70) * 0.03 * fk : 0;
      const yaw = Math.atan2(-l.fx, -l.fz);
      this.qYaw.setFromAxisAngle(this.axis.set(0, 1, 0), yaw);
      this.v.set(x + shake, sk.root * l.jitter + (bob * moving - coil * 0.13) * s, zz);
      this.vScale.setScalar(l.jitter);
      this.mRoot.compose(this.v, this.qYaw, this.vScale);
      A.swayX = ride * (1 - moving);
      this.compose(sk, a, this.mRoot);
      A.lift = 0;
      this.write(z.id, this.lost[z.id]);
      // ALIGHT: lit from within, breathing (`vfx.fire`) — and SHOCKED, lit
      // the same way for the moment the charge is in it (`vfx.arc`)
      const burn = sim.tick < z.burnUntil ? this.flick(z.id) : 0;
      let shock = 0;
      if (this.shocked[z.id] > 0) {
        shock = Math.min(1, this.shocked[z.id] / CONFIG.vfx.arc.hop.glowSeconds);
        this.shocked[z.id] -= dt;
      }
      A.x = lerp(z.px, z.x, alpha);
      A.y = lerp(z.py, z.y, alpha);
      A.burn = burn;
      A.shock = shock;
      this.lampOn(z.id, light);

      // a hit knocked something off: it detaches at the bone's drawn
      // transform, on the same frame the mask hides the bone — no pop.
      // BEFORE the tint below, because `throwParts` paints the block in
      // the corpse's own tone to copy the part's colours from, and the
      // tint then restores the living body's look in the same frame
      if (this.flyLive[z.id]) {
        this.throwParts(z.id, this.flyLive[z.id], z.type, 0, this.flyDir[z.id * 2], this.flyDir[z.id * 2 + 1], def.knock, sim.ball.knock, z.id, z.hp);
        this.flyLive[z.id] = 0;
      }

      // tint: a hurt brute darkens, a committed body reddens, a stagger
      // flashes — and a burning body CHARS and glows ember, a chilled one
      // goes to ice
      const hurt = def.hp > 1 ? 0.55 + 0.45 * (z.hp / def.hp) : 1;
      const cold = sim.tick < z.chillUntil ? CONFIG.vfx.frost.tint : 0;
      A.dark = burn > 0 ? hurt * 0.7 : hurt;
      A.redden = committed ? 0.3 : 0;
      A.flash = Math.max(stunned ? fk * 0.85 : 0, shock * 0.55);
      A.fade = 0;
      A.heat = burn * 0.45;
      A.cold = cold;
      this.paint(z.id, false);
    }

    // ── the fallen ──────────────────────────────────────────────────────
    // THE FLOOR'S BUDGET (`render.corpseKeep`): never more than so many
    // drawn at once — past that the oldest begin sinking early. The
    // threshold is the keep-th newest corpse's tick, found each frame off
    // the ring (ninety-six numbers; a sort is nothing).
    let keepAfter = -Infinity;
    {
      let n = 0;
      for (let j = 0; j < sim.corpses.length; j++) {
        const c = sim.corpses[j];
        if (c.used && this.downed[j].gen === c.gen && !this.downed[j].gone) this.ticks[n++] = c.tick;
      }
      if (n > CONFIG.render.corpseKeep) {
        this.ticks.fill(Infinity, n);
        this.ticks.sort();
        keepAfter = this.ticks[n - CONFIG.render.corpseKeep];
      }
    }
    for (let j = 0; j < sim.corpses.length; j++) {
      const c = sim.corpses[j];
      const d = this.downed[j];
      const block = LIVE + j;
      if (!c.used) {
        if (d.gen !== -1) { d.gen = -1; this.release(block); }
        continue;
      }
      if (d.gone && d.gen === c.gen) continue;
      // a body just dropped here takes a slot first: its light is written
      // below, before the rest of it
      if (d.gen !== c.gen) this.claim(block);
      // a burned corpse keeps burning as picture for `vfx.fire.body.corpse`
      // seconds, dying down — then it is a charred body like any other
      const corpseAge = (tick - c.tick) * sim.dt;
      const ember = c.burned ? Math.max(0, 1 - corpseAge / CONFIG.vfx.fire.body.corpse) * this.flick(block) : 0;
      const charred = c.burned ? 0.42 : 0.85;
      A.x = c.x;
      A.y = c.y;
      A.burn = ember;
      A.shock = 0;
      this.lampOn(block, light);
      if (d.gen !== c.gen) {
        // a body just dropped here: carry the live pose and facing across
        d.gen = c.gen;
        d.type = c.type;
        d.settled = false;
        d.faded = false;
        d.sinking = -1;
        d.sunk = 0;
        d.gone = false;
        d.span = c.taken ? CONFIG.vfx.void.well.take : CONFIG.render.corpseSink;
        d.wall = 0;
        this.abyssK[j] = c.fell && this.abyss ? 0 : -1;
        d.sig = gaitSigOf(c.id * 7 + c.gen * 13 + j);
        const src = this.live[c.id];
        if (src && src.type === c.type) {
          d.angles.set(src.angles);
          d.fx = src.fx;
          d.fz = src.fz;
          d.jitter = src.jitter;
          this.tone[block] = this.tone[c.id];
          this.warm[block] = this.warm[c.id];
        } else {
          d.angles.fill(0);
          posturePose(d.angles, POSTURES[c.type], d.sig, REACH_WALK);
          d.fx = 0;
          d.fz = 1;
          d.jitter = 1;
        }
        // who it was, off the stash its death left (`killLook`); a body no
        // frame ever drew wears its kind's signature — nobody saw who it was
        if (this.killDressed[c.id]) {
          this.lookOf[block] = this.killLook[c.id];
          this.hairOf[block] = this.killHair[c.id];
          this.setShape(block);
        } else {
          this.dress(block, c.type, c.id, -1);
        }
        this.killDressed[c.id] = 0;
        d.roll = corpsePose(d.target, d.sig);
        // WHICH WAY IT LANDED DECIDES WHICH WAY LIMP IS. The sprawl is authored
        // in the body's own frame, where +X swings a limb forward. Once the fall
        // lays the body flat that same rotation points the limb at the sky if it
        // went over backwards and into the FLOOR if it went down on its face —
        // which is why buried corpses were intermittent rather than constant.
        // Mirror the sprawl for a face-down landing so limbs always splay away
        // from the ground. Same dot product the flinch uses for "forward".
        // WHICH WAY IT LANDED DECIDES WHICH WAY LIMP IS. Same dot product the
        // flinch uses for "forward": positive means it went down on its face.
        flattenCorpse(d.target, c.dx * d.fx - c.dy * d.fz > 0 ? -1 : 1);
        // THE KILL'S OWN PARTS. The wear the body carried crosses with its
        // pose; then the kill throws one more — the head under its roll (and
        // always, once there is no arm left to give), an arm
        // otherwise, sometimes a second alongside. Rolled off (id, gen) like
        // the sprawl, so a seed's board breaks the same way every run. The
        // throw itself waits for this corpse's first composed frame (below):
        // the part leaves from where the bone is drawn.
        let mask = this.killMask[c.id];
        this.killMask[c.id] = 0;
        const sig = breakSigOf(c.id, c.gen);
        const lostL = (mask & PARTS[0].mask) !== 0;
        const lostR = (mask & PARTS[1].mask) !== 0;
        let fly = 0;
        const blast = this.blastKill[c.id] !== 0;
        this.blastKill[c.id] = 0;
        if (blast) {
          // a blast takes everything the body still has
          for (let p = 0; p < PARTS.length; p++) if (!(mask & PARTS[p].mask)) fly |= 1 << p;
        } else {
          if (sig.head < DISMEMBER.headChance || (lostL && lostR)) fly = 1 << 2;
          else fly = 1 << (sig.leftFirst ? (lostL ? 1 : 0) : (lostR ? 0 : 1));
          if (sig.extra < DISMEMBER.extra) {
            if (!lostL && !(fly & 1)) fly |= 1;
            else if (!lostR && !(fly & 2)) fly |= 2;
          }
        }
        // a hit and the kill can land in one frame (blast + ball): the hit's
        // arm was masked in `consume` but its throw never spent — the
        // live loop skips a dead body — so it flies from the corpse instead
        fly |= this.killFly[c.id];
        this.killFly[c.id] = 0;
        // a body going into the void goes WHOLE: nothing struck it, and a
        // limb thrown onto the walk would lie there after it had gone
        if (c.fell && this.abyss) fly = 0;
        for (let p = 0; p < PARTS.length; p++) if (fly & (1 << p)) mask |= PARTS[p].mask;
        this.lost[block] = mask;
        d.fly = fly;
        this.tint(charred, 0, 0, 0, ember * 0.5, 0);
        this.paint(block, true);
      }
      if (d.settled) {
        // The evidence stays but stops shouting: over `corpseFade` seconds a
        // settled body sinks toward the floor's colour and its eyes go out.
        // A cleared board used to be a field of bodies as bright as the
        // living, competing with the ball. THEN IT GOES INTO THE GROUND
        // (2026-09-18): faded — or older than the floor's budget allows —
        // it sinks over `corpseSink` seconds, drawn time, and is drawn no
        // more. The sim's slot stays used until the ring comes round; the
        // picture stops paying for it here.
        if (d.sinking < 0) {
          if (d.faded) {
            if (c.tick < keepAfter) d.sinking = 0;
            continue;
          }
          const k = Math.min(1, ((tick - c.tick) * sim.dt - SETTLE_SECONDS) / CONFIG.render.corpseFade);
          A.dark = charred; A.redden = 0; A.flash = 0; A.fade = k; A.heat = ember * 0.5; A.cold = 0;
          this.paint(block, true);
          if (k >= 1) { d.faded = true; d.sinking = 0; }
          else if (c.tick < keepAfter) { d.faded = true; d.sinking = 0; }
          else continue;
        }
        d.sinking += dt;
        const u = Math.min(1, d.sinking / d.span);
        if (u >= 1) {
          d.gone = true;
          this.release(block);
          continue;
        }
        // straight down, eased in: the last bones cross the road's plane
        // and the road covers them — no shrink, no fade, a body going under
        const want = SINK_DEPTH * u * u;
        this.sink(block, -(want - d.sunk));
        d.sunk = want;
        continue;
      }
      d.wall += dt;
      const age = Math.max((tick - c.tick) * sim.dt + alpha * sim.dt, d.wall);
      const u = Math.min(1, age / FALL_SECONDS);
      const e = smoothstep(u);
      const a = d.angles;
      for (let k = 0; k < a.length; k++) a[k] += (d.target[k] - a[k]) * kFall;

      const sk = this.looks[this.lookOf[block]].sk;
      const s = sk.scale * d.jitter;
      // fall direction in world; the body rotates about the floor axis
      // perpendicular to it, pivoting at the feet, and slides a little
      let dx = c.dx;
      let dz = -c.dy;
      const dl = Math.sqrt(dx * dx + dz * dz);
      if (dl < 1e-4) { dx = 0; dz = 1; } else { dx /= dl; dz /= dl; }
      // IT FALLS BACKWARDS, AWAY FROM THE BLOW — so it turns as it goes and
      // always lands on its BACK. Before, the body kept its walking facing and
      // tipped about whatever axis the impact chose, so a hit from the side
      // laid it on its SHOULDER; the sprawl's sideways splay then pointed an
      // arm straight down and the body was buried to the elbow. Landing on its
      // back puts that splay in the ground plane every time, whichever way it
      // was walking. The direction of the blow is still what the corpse shows.
      const yaw = Math.atan2(dx, dz);
      this.qYaw.setFromAxisAngle(this.axis.set(0, 1, 0), yaw);
      this.qFall.setFromAxisAngle(this.axis.set(dz, 0, -dx), (Math.PI / 2) * 0.96 * e);
      // …and then it rolls off its back, by however much its sprawl can
      // afford (`SPRAWLS`). Once the body is flat its long axis IS the
      // direction it fell, so that is the axis to roll about. `groundLift`
      // catches whatever this puts near the road, and `npm run shots`
      // fails the board if a limb goes through it.
      if (d.roll !== 0) {
        this.q.setFromAxisAngle(this.axis.set(dx, 0, dz), d.roll * e);
        this.qFall.premultiply(this.q);
      }
      if (this.abyssK[j] >= 0) {
        this.intoTheVoid(j, block, c, d, sk, s, age, e, dx, dz, charred);
        continue;
      }
      // the slide rides the row's knock — the sim's own shove dial — so a
      // heavy ball BOWLS the body over and a light one drops it where it
      // stood; clamped so a body killed near the ceiling never ends up
      // lying outside the arena it died in
      const slide = SLIDE * Math.min(2, sim.ball.knock);
      const cy = Math.min(c.y + dz * -slide * e, CONFIG.arena.h - 0.35);
      this.v.set(wx(c.x) + dx * slide * e, 0, wz(cy));
      this.mFall.compose(this.v, this.qFall, this.vScale.setScalar(1));
      this.v.set(0, sk.root * d.jitter + 0.12 * s * e, 0);
      this.vScale.setScalar(d.jitter);
      this.mRoot.compose(this.v, this.qYaw, this.vScale);
      this.mRoot.premultiply(this.mFall);
      A.swayX = 0;
      this.compose(sk, a, this.mRoot);
      // a body that went over the edge (`Corpse.fell`) drops the terrace's
      // depth as it falls and lies on what is below — the ground lift is
      // against the road, so the drop rides on after it
      const lift = this.groundLift(block, this.lost[block]) - (c.fell ? this.dropDepth * e : 0);
      A.lift = lift;
      this.write(block, this.lost[block]);
      if (d.fly) {
        this.throwParts(block, d.fly, c.type, lift, c.dx, c.dy, CONFIG.zombies[c.type].knock, sim.ball.knock, c.id, c.gen);
        d.fly = 0;
      }
      // the impact pops white and burns off as the body goes down — the
      // stagger's flash spent once on death; repainted every fall frame so
      // the last one (flash 0) restores the corpse's colours exactly
      A.dark = charred; A.redden = 0; A.flash = c.taken ? 0 : Math.max(0, 1 - age / KILL_FLASH) * 0.85;
      A.fade = 0; A.heat = ember * 0.5; A.cold = 0;
      this.paint(block, true);
      // UNMADE (`Corpse.taken`, the Void): the road takes it AS IT FALLS,
      // over `well.take` seconds, and it is drawn no more — no flash, no
      // settling, no floor budget spent. `sinking` is kept so `presence`
      // says how much of it is still there
      if (c.taken) {
        const k = Math.min(1, age / d.span);
        if (k >= 1) { d.gone = true; this.release(block); continue; }
        d.sinking = age;
        this.sink(block, -SINK_DEPTH * k * k);
        continue;
      }
      if (age > SETTLE_SECONDS) d.settled = true;
    }

    // ── the detached ────────────────────────────────────────────────────
    // after both loops, so a part thrown this frame integrates from the
    // transform it was captured at; its writes ride the flags below
    this.parts.update(dt, light);

    // WHAT IS DRAWN IS WHAT IS THERE (`slotOf`): the parts' pool and the
    // packed bodies, and only that much of each buffer goes up
    const boxes = PARTS_N + this.used * N;
    const eyes = PARTS_EYES + this.used * 2;
    this.boxes.count = boxes;
    this.eyes.count = eyes;
    uploadFirst(this.boxes.instanceMatrix, boxes);
    uploadFirst(this.boxes.instanceColor!, boxes);
    uploadFirst(this.lampAttr.light, boxes);
    uploadFirst(this.lampAttr.dir, boxes);
    uploadFirst(this.glowAttr.light, boxes);
    uploadFirst(this.glowAttr.dir, boxes);
    uploadFirst(this.eyes.instanceMatrix, eyes);
    uploadFirst(this.eyes.instanceColor!, eyes);
    if (this.shapeDirty) {
      uploadFirst(this.shapeAttr, boxes);
      this.shapeDirty = false;
    }
  }

  /**
   * INTO THE VOID (the Last Lodge, 2026-09-22). A body shoved over an edge
   * with nothing under it drops the place's `ground.drop.depth` like any
   * other — six units, in half a second, on a smoothstep — and so it FELL
   * FOR A MOMENT AND LANDED IN THE AIR, lying on a floor that is not drawn.
   * Here it is never caught: it goes over the rail pivoting at its feet the
   * way every body goes down (`qFall`, the tip and the sprawl's roll), is
   * shoved clear of the walk (`abyss.kick`), and then GRAVITY has it — an
   * accelerating drop, a drift out from the platform, and a tumble end over
   * end about its own middle rather than its feet, arms flung up and legs
   * kicking. Over the last of its time it shrinks to nothing and flares
   * pale, and the view sheds it as pixels (`vfx.derez`) — the simulation
   * taking back what it drew. No stain, no settling, no floor budget spent.
   */
  private intoTheVoid(
    j: number, block: number, c: Sim['corpses'][number], d: Downed, sk: Skeleton, s: number,
    age: number, e: number, dx: number, dz: number, charred: number,
  ): void {
    const AB = CONFIG.render.abyss;
    const k = age / AB.seconds;
    if (k >= 1) {
      d.gone = true;
      this.abyssK[j] = 1;
      this.release(block);
      return;
    }
    const side = c.dx < 0 ? -1 : 1;
    const edge = side < 0 ? 0 : CONFIG.arena.w;
    // over the rail and clear of the walk: a shove dying away over a drift
    // that does not
    const out = AB.drift * age + AB.kick * AB.ease * (1 - Math.exp(-age / AB.ease));
    const t = Math.max(0, age - AB.hold);
    const drop = 0.5 * AB.gravity * t * t;
    // end over end about the axis it tipped on, each body at a rate of its
    // own, the rate reached over `spinUp` so the tip runs into it unbroken
    const r = ((c.id * 73 + c.gen * 151) % 97) / 97;
    const w = AB.spin[0] + (AB.spin[1] - AB.spin[0]) * r;
    const spin = w * (t - AB.spinUp * (1 - Math.exp(-t / AB.spinUp)));
    // about its MIDDLE: where the tip alone put the hips stays where the
    // hips are, and the tumble turns the body round them
    const H = sk.root * d.jitter;
    this.vTip.set(0, H, 0).applyQuaternion(this.qFall);
    this.q.setFromAxisAngle(this.axis.set(dz, 0, -dx), spin);
    this.qFall.premultiply(this.q);
    this.vNow.set(0, H, 0).applyQuaternion(this.qFall);
    this.v.set(
      this.stage.wx(edge) + side * out + this.vTip.x - this.vNow.x,
      -drop + this.vTip.y - this.vNow.y,
      this.stage.wz(c.y) + this.vTip.z - this.vNow.z,
    );
    this.mFall.compose(this.v, this.qFall, this.vScale.setScalar(1));
    // the flail, over the sprawl the limbs were going limp toward: the
    // arms flung up over the head, the legs kicking, out of step
    const a = d.angles;
    const fl = smoothstep(Math.min(1, t / 0.3));
    const ph = age * AB.flailHz * Math.PI * 2 + r * 6.28;
    const swing = AB.flail;
    a[B.armL * 3] += (2.5 + swing * Math.sin(ph) - a[B.armL * 3]) * fl;
    a[B.armR * 3] += (2.5 + swing * Math.sin(ph + 2.2) - a[B.armR * 3]) * fl;
    a[B.armL * 3 + 2] += (-0.55 - a[B.armL * 3 + 2]) * fl;
    a[B.armR * 3 + 2] += (0.55 - a[B.armR * 3 + 2]) * fl;
    a[B.thighL * 3] += (0.5 + swing * Math.sin(ph * 1.3 + 1) - a[B.thighL * 3]) * fl;
    a[B.thighR * 3] += (0.5 + swing * Math.sin(ph * 1.3 + 2.6) - a[B.thighR * 3]) * fl;
    a[B.shinL * 3] += (-0.9 + 0.4 * Math.sin(ph * 1.3 + 2) - a[B.shinL * 3]) * fl;
    a[B.shinR * 3] += (-0.9 + 0.4 * Math.sin(ph * 1.3 + 3.6) - a[B.shinR * 3]) * fl;
    // …and over the last of it, it comes apart: smaller toward its middle
    const gone = clamp((k - (1 - AB.dim)) / AB.dim, 0, 1);
    this.v.set(0, H + 0.12 * s * e, 0);
    this.vScale.setScalar(d.jitter * (1 - gone * gone));
    this.mRoot.compose(this.v, this.qYaw, this.vScale);
    this.mRoot.premultiply(this.mFall);
    const A = this.arg;
    A.swayX = 0;
    this.compose(sk, a, this.mRoot);
    A.lift = 0;
    this.write(block, this.lost[block]);
    // its middle, for the pixels: the hips, as drawn
    this.abyssPos[j * 3] = this.mRoot.elements[12];
    this.abyssPos[j * 3 + 1] = this.mRoot.elements[13];
    this.abyssPos[j * 3 + 2] = this.mRoot.elements[14];
    this.abyssK[j] = k;
    // the kill's white on the way over, then the flare as it comes apart
    this.tint(charred, 0, Math.max(Math.max(0, 1 - age / KILL_FLASH) * 0.85, gone * 0.9), 0, 0, 0);
    this.paint(block, true);
  }

  /** Throw every part in `fly` (bits into `PARTS`) off the block's CURRENT
   *  composed bones, with the blow. The speed speaks the sim's own shove
   *  language — the body's knock × the ball's — so a runner's arm sails
   *  and a brute's drops at its feet; `(id, key)` seeds each part's own
   *  tumble so a pair never flies in lockstep. */
  private throwParts(
    block: number, fly: number, type: ZombieType, lift: number,
    nx: number, ny: number, bodyKnock: number, ballKnock: number, id: number, key: number,
  ): void {
    const look = this.looks[this.lookOf[block]];
    const sk = look.sk;
    const locals = look.locals;
    const speed = DISMEMBER.launch + bodyKnock * ballKnock * DISMEMBER.launchPerKnock;
    // A PART WEARS THE BODY'S OWN COLOURS, NOT THE FRAME'S (2026-09-20). The
    // pool copies the block's instance colours at detach, and a limb comes
    // off on the frame of the HIT — which is the frame the stagger flashes
    // the whole body toward white. Every arm knocked off a living body was
    // copied at the top of that flash and lay on the road grey. So the block
    // is painted here in the corpse's own tone first — a severed limb is dead
    // flesh, the same tone the body it came off will settle to — and the
    // caller repaints the living body (or the falling corpse's flash) after.
    this.tint(0.85, 0, 0, 0, 0, 0);
    this.paint(block, true);
    for (let p = 0; p < PARTS.length; p++) {
      if (!(fly & (1 << p))) continue;
      const def = PARTS[p];
      // sim direction to world: x is x, up the lane is −z
      this.parts.spawn(
        def, sk, locals, this.world, lift, this.base(block),
        def.key === 'head' ? this.eyeColor[type] : null,
        nx, -ny, speed, breakSigOf(id, key + 89 * (p + 1)),
      );
    }
  }

  /** FK: bone-local = T(pivot + root ride) · R(base · euler); world = parent · local. */
  private compose(sk: Skeleton, a: Pose, root: Matrix4): void {
    const swayX = this.arg.swayX;
    for (let i = 0; i < N; i++) {
      this.q.setFromEuler(this.euler.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2], 'YXZ'));
      if (sk.hasRot[i]) {
        this.qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
        this.q.premultiply(this.qBase);
      }
      const p = sk.parent[i];
      this.v.set(
        sk.pivot[i * 3] + (p < 0 ? swayX * sk.scale : 0),
        sk.pivot[i * 3 + 1],
        sk.pivot[i * 3 + 2],
      );
      this.mLocal.compose(this.v, this.q, this.vScale.set(1, 1, 1));
      this.world[i].multiplyMatrices(p < 0 ? root : this.world[p], this.mLocal);
    }
  }

  /**
   * The lowest point any of this body's boxes reaches, as a positive amount to
   * lift by — 0 if nothing is under the floor.
   *
   * The floor is world y = 0 and NOTHING in the pose path knows that.
   * `corpsePose` is authored in the body's own frame, so once the fall tips the
   * body ~86° onto its side, every X rotation in it (the feet at −0.4, the
   * forearms, the fingers) points partly STRAIGHT DOWN, and how much depends on
   * the angle between the body's facing and the direction it fell — which is
   * why a buried corpse was intermittent rather than constant. Measured over a
   * whole board: every settled corpse had geometry under the floor, a walker by
   * up to 0.59 and a brute by 0.82 — about 40 % of its height.
   */
  private groundLift(block: number, lost = 0): number {
    const locals = this.looks[this.lookOf[block]].locals;
    let min = Infinity;
    for (let i = 0; i < N; i++) {
      // a bone that has come off cannot prop the body — or drag it down
      if (lost & (1 << i)) continue;
      this.mDraw.multiplyMatrices(this.world[i], locals[i]);
      const e = this.mDraw.elements;
      // the geometry is a unit cube, so the box's half-extent along world Y is
      // half the summed |y| of its three already-scaled basis columns
      const half = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
      const lo = e[13] - half;
      if (lo < min) min = lo;
    }
    return min < 0 ? -min : 0;
  }

  /** Write a block's boxes and eyes from the composed world matrices, raised by
   *  `lift` so the body rests ON the floor rather than through it. The lift is
   *  rigid: the sprawl keeps the shape it was authored with. `lost` is the
   *  block's dismemberment mask (a bit per bone): a bone that has come off is
   *  written zero-scale HERE, in the one place, never per pose generator —
   *  the pose path keeps posing the stump it cannot see. */
  private write(block: number, lost: number): void {
    const lift = this.arg.lift;
    const look = this.looks[this.lookOf[block]];
    const locals = look.locals;
    const sk = look.sk;
    const at = this.base(block);
    const eyeAt = this.eyeBase(block);
    let eye = 0;
    // the slung shield's bones are hidden like a lost limb, when there is
    // no shield to sling
    const hide = look.fallen && this.fallenShield === null ? lost | SLUNG : lost;
    for (let i = 0; i < N; i++) {
      const gone = (hide & (1 << i)) !== 0;
      if (gone) {
        if (sk.slot[i] === -2) this.eyes.setMatrixAt(eyeAt + eye++, this.zero.matrix);
        this.boxes.setMatrixAt(at + i, this.zero.matrix);
        continue;
      }
      this.mDraw.multiplyMatrices(this.world[i], locals[i]);
      if (lift !== 0) this.mDraw.elements[13] += lift;
      if (sk.slot[i] === -2) {
        this.eyes.setMatrixAt(eyeAt + eye++, this.mDraw);
        this.boxes.setMatrixAt(at + i, this.zero.matrix);
      } else {
        this.boxes.setMatrixAt(at + i, this.mDraw);
      }
    }
  }

  /** set the tint `paint` reads — for the rare paths (a body walking on, a
   *  corpse's first frame, a throw); a frame's own paints write the fields */
  private tint(dark: number, redden: number, flash: number, fade: number, heat: number, cold: number): void {
    const A = this.arg;
    A.dark = dark; A.redden = redden; A.flash = flash; A.fade = fade; A.heat = heat; A.cold = cold;
  }

  /** Colour a block: its look's slot colours as the hour lights them, a
   *  darkening (hurt / corpse), a reddening (a body that has committed), a
   *  flash (the stagger), for a corpse how far it has sunk toward the floor
   *  — and `heat`, how far it is pulled to ember (alight), `cold` how far
   *  to ice (chilled). */
  private paint(block: number, corpse: boolean): void {
    const { dark, redden, flash, fade, heat, cold } = this.arg;
    const look = this.looks[this.lookOf[block]];
    const sk = look.sk;
    const pal = look.lit;
    const type = look.type;
    const at = this.base(block);
    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot === -2) continue;
      if (slot === -1) this.color.set(sk.fixed[i]);
      else {
        this.color.copy(slot === SLOT.hair && look.natural ? this.hairLit[this.hairOf[block]] : pal[slot]).multiplyScalar(this.tone[block]);
        this.color.r *= 1 + this.warm[block];
        this.color.b *= 1 - this.warm[block];
      }
      // the slung shield in ITS row's colours, raw, as the bearer's own is —
      // the one thing on a body the hour's tint never takes
      if (look.fallen && this.fallenShield !== null && (i === B.back || i === B.strap)) this.color.copy(i === B.back ? this.slungBody : this.slungEdge);
      if (corpse) this.color.lerp(this.corpseTint, 0.35);
      this.color.multiplyScalar(dark);
      if (fade > 0) this.color.lerp(this.groundTint, fade * 0.62);
      if (redden > 0) this.color.lerp(this.red, redden);
      if (cold > 0) this.color.lerp(this.ice, cold);
      if (heat > 0) this.color.lerp(this.ember, heat);
      if (flash > 0) this.color.lerp(this.white, flash);
      this.boxes.setColorAt(at + i, this.color);
    }
    this.color.copy(this.eyeColor[type]);
    // a burning body's eyes go white-hot with it
    if (heat > 0) this.color.lerp(this.white, heat);
    if (corpse) this.color.multiplyScalar(0.25 * (1 - fade));
    this.eyes.setColorAt(this.eyeBase(block), this.color);
    this.eyes.setColorAt(this.eyeBase(block) + 1, this.color);
  }

  /** a body has just died (a kill) or gone over an edge (a fall): stash
   *  what its corpse must wear — the arms it had lost, a throw the hit
   *  queued but the death outran, and who it was — on the EVENT, because
   *  the live block may be a new body by the corpse's first drawn frame */
  private stashDead(id: number): void {
    this.killMask[id] = this.lost[id];
    this.killFly[id] = this.flyLive[id];
    this.flyLive[id] = 0;
    this.killLook[id] = this.lookOf[id];
    this.killHair[id] = this.hairOf[id];
    this.killDressed[id] = this.live[id].active ? 1 : 0;
  }

  /** WHO A BODY WAS: its look — its kind's looks, weighted — and its head
   *  of hair, both rolled off its slot and the tick it entered, and its
   *  shape written. Pure, so a seed's board dresses the same crowd every
   *  run, and a slot reused later in the board is somebody new. A NEGATIVE
   *  tick is the studio asking for the kind's SIGNATURE (`studio/
   *  subjects.ts`), which is its first look and the first head of hair. */
  private dress(block: number, type: ZombieType, id: number, enter: number): void {
    const first = this.lookFirst[type];
    let look = first;
    let hair = 0;
    if (enter >= 0) {
      const n = this.lookCount[type];
      let total = 0;
      for (let i = 0; i < n; i++) total += this.looks[first + i].weight;
      let pick = ((id * 0.618033988749895 + enter * 0.414213562373095 + 0.29) % 1) * total;
      look = first + n - 1;
      for (let i = 0; i < n; i++) {
        pick -= this.looks[first + i].weight;
        if (pick < 0) { look = first + i; break; }
      }
      // off other irrationals than the look's, so the two rolls are apart
      hair = Math.floor(((id * 0.754877666246693 + enter * 0.569840290998053 + 0.61) % 1) * CONFIG.hair.length);
    }
    this.lookOf[block] = look;
    this.hairOf[block] = hair;
    this.setShape(block);
  }

  /** write a block's shape — every bone's taper, bevel and surface — off
   *  the look it wears (`shapebox.ts`) */
  private setShape(block: number): void {
    const look = this.looks[this.lookOf[block]];
    const a = f32(this.shapeAttr);
    const at = this.base(block);
    for (let i = 0; i < N; i++) shapeInto(look.sk, i, look.kind[i], a, at + i);
    this.shapeDirty = true;
  }


  /** SECONDARY MOTION: the strap and the tail on their springs
   *  (`gait.ts` `swingPiece`, `render.cloth`), written straight into the
   *  eased angles. A piece that hangs rests plumb — the fold above it taken
   *  back out, so a tie under a hunched chest hangs down, not along the
   *  belly — and trails the walk, swings on the step (the tail against the
   *  tie), leans out of a turn and is thrown by a hit. A vest's band neither
   *  hangs nor swings (`Outfit.cloth`) and rides the chest like a box of it. */
  private swingCloth(id: number, look: Look, a: Pose): void {
    const { pace, fwd, lat, moving, phase, turn, hitFwd, hitRight, dt } = this.arg;
    const H = CLOTH.horde;
    const T = CLOTH.tail;
    const o = id * CLOTH_STATE;
    const run = Math.min(1.3, pace);
    const drag = -H.drag * run * fwd;
    const step = Math.sin(2 * phase) * H.sway * moving;
    const side = Math.sin(phase) * H.swayZ * moving - lat * run * H.lat + turn * H.turn;
    swingPiece(a, this.cloth, o, B.strap, look.strap.swing, look.strap.hang,
      drag + step + hitFwd * H.hit, side - hitRight * H.hit * H.hitSide, dt);
    swingPiece(a, this.cloth, o + 4, B.tail, look.tail.swing, look.tail.hang,
      drag * T.drag + step * T.step + hitFwd * H.hit * T.hit, side * T.side, dt);
  }

  /** how much of corpse slot `j` is still on the floor: 1 lying there,
   *  falling to 0 as it sinks, 0 gone — the view's blood follows it */
  presence(j: number): number {
    const d = this.downed[j];
    // a body falling into the void is not on any floor at all
    if (d.gone || this.abyssK[j] >= 0) return 0;
    if (d.sinking < 0) return 1;
    return 1 - Math.min(1, d.sinking / d.span);
  }

  /** lower a block's boxes and eyes by `dy`, as written */
  private sink(block: number, dy: number): void {
    const a = f32(this.boxes.instanceMatrix);
    const at = this.base(block);
    for (let i = 0; i < N; i++) a[(at + i) * 16 + 13] += dy;
    const e = f32(this.eyes.instanceMatrix);
    const ea = this.eyeBase(block);
    e[ea * 16 + 13] += dy;
    e[(ea + 1) * 16 + 13] += dy;
  }

  /** the first box instance of a drawn block, and its first eye */
  private base(block: number): number {
    return PARTS_N + this.slotOf[block] * N;
  }

  private eyeBase(block: number): number {
    return PARTS_EYES + this.slotOf[block] * 2;
  }

  /** the first box instance a block is drawn at, or −1 while it is dark —
   *  what a harness reads a body's matrices at (`__zb.bodyAt`) */
  bodyAt(block: number): number {
    return this.slotOf[block] < 0 ? -1 : this.base(block);
  }

  /** a block comes into the light: the next slot is its */
  private claim(block: number): void {
    if (this.slotOf[block] >= 0) return;
    this.slotOf[block] = this.used;
    this.blockAt[this.used] = block;
    this.used++;
  }

  /** …and goes dark: the LAST slot's block moves into its place, whole —
   *  every per-instance number it is drawn with — so the packed run stays
   *  unbroken and the draw count is what is there */
  private release(block: number): void {
    const slot = this.slotOf[block];
    if (slot < 0) return;
    this.slotOf[block] = -1;
    const last = --this.used;
    if (slot === last) return;
    const moved = this.blockAt[last];
    const to = PARTS_N + slot * N;
    const from = PARTS_N + last * N;
    const each = (arr: Float32Array, size: number): void => { arr.copyWithin(to * size, from * size, (from + N) * size); };
    each(f32(this.boxes.instanceMatrix), 16);
    each(f32(this.boxes.instanceColor!), 3);
    each(f32(this.lampAttr.light), 1);
    each(f32(this.lampAttr.dir), 3);
    each(f32(this.glowAttr.light), 3);
    each(f32(this.glowAttr.dir), 3);
    each(f32(this.shapeAttr), 4);
    const et = PARTS_EYES + slot * 2;
    const ef = PARTS_EYES + last * 2;
    f32(this.eyes.instanceMatrix).copyWithin(et * 16, ef * 16, (ef + 2) * 16);
    f32(this.eyes.instanceColor!).copyWithin(et * 3, ef * 3, (ef + 2) * 3);
    this.slotOf[moved] = slot;
    this.blockAt[slot] = moved;
    this.shapeDirty = true;
  }
}
