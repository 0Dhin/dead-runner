// The puppets: every zombie and corpse as a posed prim body in two draws — the
// shaped boxes under the character material and the unlit eyes — plus plain
// boxes that cast the horde's shadow and draw nothing in the main pass. A body
// wears a look (plan, outfit, colourway) rolled as it walks on. A block is logical
// (z.id, or LIVE + corpse j); a drawn one holds a packed slot (`slotOf`). The gait
// rides distance, so feet never slide. See docs/systems/render-bodies.md.

import { approach, clamp, lerp, smoothstep } from '../math.ts';
import {
  BoxGeometry, Color, Euler, Float32BufferAttribute, type InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3,
} from 'three';
import { CONFIG, mergeMorph, type BoneMorph, type ClothPiece, type Look as PersonLook, type Outfit, type PaddleKind, type Paint, type SceneDef, type ZombieDef, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { f32, instanced, uploadFirst } from './instanced.ts';
import type { Stage } from './stage.ts';
import {
  B, BONE_COUNT, FOLLOWS, LIT_GLOW, LIT_N, PARTS, PART_BONES_MAX, SLOT, SLOTS, boxMatrix, clothesOf, kindSkeleton, shapeInto, surfaceOf, weldInto, type Skeleton, type Slot, type Worn,
} from './body.ts';
import { type LightAttributes, glowAttribute, lampAttribute, makeCelMaterial } from './cel.ts';
import { type WeldAttributes, shapeAttribute, shapedBoxGeometry, shapedDepthMaterial, shareWelds, weldAttributes } from './shapebox.ts';
import { bodyLight } from './bodylight.ts';
import { type Glow, type Lamp, type SceneLight, glowAt, lampAt } from './set/light.ts';
import type { SkyState } from './sky.ts';
import {
  CLOTH_STATE, POSTURES, STRIDE_WALK, SWING_MAX, addLean, armDrift, armLag, bracePose, breakSigOf, coilPose, corpsePose, flattenCorpse,
  flinchEnv, flinchPose, gaitPose, gaitSigOf, idlePose, lookPose, lungePose, makePose, mannerPose, posturePose, swingPiece,
  type GaitIn, type GaitSig, type Pose,
} from './gait.ts';
import { Parts } from './parts.ts';

// blocks are sim slots, so these must be the sim's own pool sizes
const LIVE = CONFIG.pools.zombies;
const CORPSES = CONFIG.pools.corpses;
const N = BONE_COUNT;
const DISMEMBER = CONFIG.render.dismember;
/** the share of an arm's turn its shoulder cap takes (`BoneDef.follow`) */
const FOLLOW = CONFIG.render.character.joints.follow;
const FACE = CONFIG.render.character.face;
/** the thrown parts' pool leads the mesh; the packed bodies follow it */
const PARTS_N = DISMEMBER.pool * PART_BONES_MAX;
const PARTS_EYES = DISMEMBER.pool * LIT_N;
const CLOTH = CONFIG.render.cloth;
/** the breach line's light on the bodies near it, its red taken linear once */
const BREACH = CONFIG.render.breachLight.bodies;
const BREACH_RED = new Color(CONFIG.render.colors.breach);
const FALL_SECONDS = 0.5;
const SETTLE_SECONDS = FALL_SECONDS + 0.6;
/** how far a corpse sinks: its lying depth and a little */
const SINK_DEPTH = 0.55;
/** seconds a fresh corpse burns white: a body that folds without a pop reads as fainting */
const KILL_FLASH = 0.22;
/** the corpse's slide at a knock of 1; the row's knock scales it */
const SLIDE = 0.35;
const TYPES: ZombieType[] = ['walker', 'runner', 'brute', 'warden'];
/** how far a head may turn to watch the paddle (rad) */
const LOOK_MAX = 0.85;
/** how far the arms come up: milling, walking in, pressing, committed */
const REACH_HOLD = 0.4;
const REACH_WALK = 0.72;
const REACH_PRESS = 1.0;
const REACH_COMMIT = 1.15;

/** a look: one kind in one outfit and colourway — its skeleton, boxes, slot
 *  colours (as stated and as lit) and surfaces. A kind's first look is its signature. */
interface Look {
  type: ZombieType;
  sk: Skeleton;
  locals: Matrix4[];
  base: Color[];
  lit: Color[];
  /** per bone: 1 cloth, 2 skin (`shapebox.ts`'s fourth number) */
  kind: Float32Array;
  strap: ClothPiece;
  tail: ClothPiece;
  /** a head of hair coloured by the body (`CONFIG.hair`), not by the look */
  natural: boolean;
  /** one of the fallen's: the slung shield's bones are sized on it */
  fallen: boolean;
}

/** a hanging piece that says nothing: it hangs, and swings freely */
const FREE: ClothPiece = { swing: 1, hang: true };
/** …and one that rides its bone like a box of it */
const RIGID: ClothPiece = { swing: 0, hang: false };

/** the fallen's slung shield: a slab in the row's body colour and a strip in its
 *  rim's, rigid on the chest so they never part; one token size, proud of the head
 *  so it reads from above. `write` hides `SLUNG` when no shield was lost. */
const SLUNG_MORPH: Record<string, BoneMorph> = {
  back: { size: [0.74, 0.92, 0.06], offset: [0, 0.19, 0.045] },
  strap: { anchor: [0, 0.35, 0.5], pivot: [0, 0, 0.01], offset: [0, 0.65, 0.045], size: [0.8, 0.07, 0.12], bevel: 0.01 },
};
const SLUNG = (1 << B.back) | (1 << B.strap);
/** the warden's shield, the part that leaves when its guard breaks */
const SHIELD_PART = PARTS.findIndex((p) => p.key === 'shield');
const SHIELD = PARTS[SHIELD_PART];

/** every slot's colour and whether it is bare skin (the character light warms it);
 *  annotated, so a new slot must be answered by every look */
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
    // a 'natural' head of hair is the body's (`hairOf`)
    hair: o.hair === 'natural' ? cloth(CONFIG.hair[0]) : paint(o.hair, skin),
    accent: paint(o.accent, cloth(top)),
    coat: paint(o.coat, cloth(top)),
  };
}

/** a fallen walker's colours: the clothes the bearer wore (`clothesOf`), in the
 *  walker's own grey skin and face — they have turned */
function fallenSlots(who: Pick<PersonLook, 'palette' | 'bareArms' | 'gauntlets'>): Record<Slot, Worn> {
  const walker = CONFIG.zombies.walker;
  return {
    ...lookSlots(walker, walker.outfits[0], who.palette[0]),
    ...clothesOf(who, { c: walker.skin, skin: true }, { c: walker.hands, skin: true }),
  };
}

function buildLooks(): { looks: Look[]; first: Record<ZombieType, number>; fallen: number } {
  const looks: Look[] = [];
  const first = {} as Record<ZombieType, number>;
  for (const t of TYPES) {
    const def = CONFIG.zombies[t];
    first[t] = looks.length;
    for (const o of def.outfits) {
      const sk = kindSkeleton(def, o);
      const locals: Matrix4[] = [];
      for (let i = 0; i < N; i++) locals.push(boxMatrix(sk, i, new Matrix4()));
      for (const top of o.top) {
        const slots = lookSlots(def, o, top);
        const kind = new Float32Array(N);
        for (let i = 0; i < N; i++) kind[i] = surfaceOf(sk, i, slots);
        const base = SLOTS.map((slot) => new Color(slots[slot].c));
        looks.push({
          type: t, sk, locals, base, lit: base.map((c) => c.clone()), kind,
          strap: o.cloth?.strap ?? FREE, tail: o.cloth?.tail ?? FREE,
          natural: o.hair === 'natural', fallen: false,
        });
      }
    }
  }
  // the fallen: a walker in the person's own colours, so the one walking at you
  // is the bearer you lost; worn by the one marked body (`Zombie.fallen`), and
  // recoloured whenever someone else is on the road (`Puppets.fallen`)
  const walker = CONFIG.zombies.walker;
  const cut = walker.outfits[0];
  // …with the slung shield's bones sized; `write` hides them when none was lost
  const sk = kindSkeleton(walker, { ...cut, morph: mergeMorph(cut.morph, SLUNG_MORPH) });
  const locals: Matrix4[] = [];
  for (let i = 0; i < N; i++) locals.push(boxMatrix(sk, i, new Matrix4()));
  // …in a Sentry's first kit until someone falls (`Puppets.fallen` writes over it)
  const [j0, t0, g0] = CONFIG.roles.sentry.palettes[0];
  const slots = fallenSlots({ palette: [j0, t0, g0] });
  const kind = new Float32Array(N);
  for (let i = 0; i < N; i++) kind[i] = surfaceOf(sk, i, slots);
  const base = SLOTS.map((slot) => new Color(slots[slot].c));
  const fallen = looks.length;
  looks.push({
    type: 'walker', sk, locals, base, lit: base.map((c) => c.clone()), kind,
    strap: RIGID, tail: cut.cloth?.tail ?? FREE, natural: false, fallen: true,
  });
  // `lookOf` is a byte a block, so the table has to fit one
  if (looks.length > 255) throw new Error(`${looks.length} looks do not fit a byte`);
  return { looks, first, fallen };
}

/** each kind's looks' weights, in the table's order (`buildLooks`): an
 *  outfit's weight shared by its colourways */
const LOOK_WEIGHTS: Record<ZombieType, number[]> = {} as Record<ZombieType, number[]>;
for (const t of TYPES) LOOK_WEIGHTS[t] = CONFIG.zombies[t].outfits.flatMap((o) => o.top.map(() => o.weight / o.top.length));

/** every look a kind can roll, in the table's order: an outfit (by its
 *  notes' name) in one of its colourways */
export const looksOf = (type: ZombieType): { outfit: string; colour: number }[] =>
  CONFIG.zombies[type].outfits.flatMap((o) => o.top.map((_, colour) => ({ outfit: o.name, colour })));

/** The look a body rolls as it walks on, an index into its kind's: off its
 *  slot and entry tick, weighted; a negative tick is the kind's first, its
 *  signature. Pure and allocation-free: `dress` rolls with it mid-play */
export function rolledLook(type: ZombieType, id: number, enter: number): number {
  if (enter < 0) return 0;
  const w = LOOK_WEIGHTS[type];
  let total = 0;
  for (let i = 0; i < w.length; i++) total += w[i];
  let pick = ((id * 0.618033988749895 + enter * 0.414213562373095 + 0.29) % 1) * total;
  for (let i = 0; i < w.length; i++) {
    pick -= w[i];
    if (pick < 0) return i;
  }
  return w.length - 1;
}

/** …and what it has been through (`ZombieDef.wear`), off irrationals of its own:
 *  a code, bit 0 a sleeve torn on the side bit 1 names (set its right), bit 2 to
 *  the shoulder; bit 3 a trouser leg torn on bit 4's side; bit 5 a hand wrapped on
 *  bit 6's. The signature walks on whole. */
export function rolledWear(type: ZombieType, id: number, enter: number): number {
  if (enter < 0) return 0;
  const W = CONFIG.zombies[type].wear;
  const r = (a: number, b: number): number => (id * a + enter * b) % 1;
  let code = 0;
  if (r(0.3819660113, 0.7071067812) < W.sleeve) code |= 1 | (r(0.5772156649, 0.1415926535) < 0.5 ? 2 : 0) | (r(0.9189385332, 0.3183098862) < 1 / 3 ? 4 : 0);
  if (r(0.6931471806, 0.2360679775) < W.shin) code |= 8 | (r(0.4426950409, 0.8414709848) < 0.5 ? 16 : 0);
  if (r(0.1234567891, 0.5403023059) < W.wrap) code |= 32 | (r(0.8660254038, 0.2718281828) < 0.5 ? 64 : 0);
  return code;
}

const bit = (bone: number): number => 1 << bone;
/** the bones a wear code shows bare, in the kind's skin… */
export function wornSkin(code: number): number {
  let m = 0;
  if (code & 1) {
    m |= code & 2 ? bit(B.foreArmR) : bit(B.foreArmL);
    if (code & 4) m |= code & 2 ? bit(B.armR) | bit(B.shoulderR) : bit(B.armL) | bit(B.shoulderL);
  }
  if (code & 8) m |= code & 16 ? bit(B.shinR) : bit(B.shinL);
  return m;
}
/** …and wraps */
export function wornWrap(code: number): number {
  if (!(code & 32)) return 0;
  return code & 64 ? bit(B.handR) | bit(B.fingersR) | bit(B.thumbR) : bit(B.handL) | bit(B.fingersL) | bit(B.thumbL);
}

/** …and its hair's colour (`CONFIG.hair`), off other irrationals than the
 *  look's, so the two rolls are apart */
export const rolledHair = (id: number, enter: number): number =>
  (enter < 0 ? 0 : Math.floor(((id * 0.754877666246693 + enter * 0.569840290998053 + 0.61) % 1) * CONFIG.hair.length));

/** a frame's per-body numbers as fields: a number passed to a function V8 does
 *  not inline is boxed, and `update` is too long to inline its helpers */
interface Args {
  x: number; y: number; burn: number; shock: number;
  swayX: number;
  lift: number;
  dark: number; redden: number; flash: number; fade: number; heat: number; cold: number;
  pace: number; fwd: number; lat: number; moving: number; phase: number; turn: number;
  hitFwd: number; hitRight: number; dt: number;
  /** each eye's scale as `write` draws it */
  eyeL: number; eyeR: number;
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
  /** smoothed |v| and its rate; the arms lag on these */
  speed: number;
  accel: number;
  turn: number;
  idle: number;
  look: number;
  /** eased 0..1: how far this body is reaching */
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
  roll: number;
  settled: boolean;
  faded: boolean;
  /** the floor's budget: drawn seconds sinking (−1 not yet), how far, and gone */
  sinking: number;
  sunk: number;
  gone: boolean;
  /** the sink's length: `corpseSink`, or the Void's `well.take` */
  span: number;
  type: ZombieType;
  /** parts the kill throws, on the first drawn frame (it needs that frame's bones) */
  fly: number;
  /** drawn seconds since it appeared: the fall runs on whichever clock is further
   *  along, since the sim's tick stops at resolve and the last kill would freeze standing */
  wall: number;
}

export class Puppets {
  private readonly boxes: InstancedMesh;
  private readonly eyes: InstancedMesh;
  private readonly looks: Look[];
  private readonly lookFirst: Record<ZombieType, number>;
  private readonly fallenLook: number;
  /** someone on the road tonight, in their colours */
  private fallenOn = false;
  private fallenShield: PaddleKind | null = null;
  private readonly slungBody = new Color();
  private readonly slungEdge = new Color();
  private readonly lookOf = new Uint8Array(LIVE + CORPSES);
  /** …and its hair where the look says 'natural' (an index into `CONFIG.hair`) */
  private readonly hairOf = new Uint8Array(LIVE + CORPSES);
  /** …and its wear (`rolledWear`) */
  private readonly wearOf = new Uint8Array(LIVE + CORPSES);
  private readonly bandage = new Color(CONFIG.render.character.bandage);
  private readonly bandageLit = new Color(CONFIG.render.character.bandage);
  private readonly hairLit: Color[] = CONFIG.hair.map((c) => new Color(c));
  private readonly shapeAttr: InstancedBufferAttribute;
  private readonly weldAttr: WeldAttributes;
  /** each bone's local rotation as `compose` left it, for `write`'s welds */
  private readonly localQ = new Float32Array(N * 4);
  /** each live slot's cloth springs, `CLOTH_STATE` numbers a body */
  private readonly cloth = new Float32Array(LIVE * CLOTH_STATE);
  private readonly live: Live[] = [];
  private readonly downed: Downed[] = [];
  /** each drawn block's packed slot (−1 dark), after the parts' pool, so the mesh
   *  draws and uploads only what is there; a freed slot takes the last one's block */
  private readonly slotOf = new Int16Array(LIVE + CORPSES).fill(-1);
  private readonly blockAt = new Int16Array(LIVE + CORPSES);
  private used = 0;
  private shapeDirty = false;
  /** per block, which bones are gone (a bit each): hidden in `write` alone, never per
   *  pose generator, and carried onto the corpse */
  private readonly lost = new Uint32Array(LIVE + CORPSES);
  /** parts a living body throws this frame, and the blow's sim direction */
  private readonly flyLive = new Uint32Array(LIVE);
  private readonly flyDir = new Float32Array(LIVE * 2);
  /** killed by a blast this batch, which takes everything left on the body; the
   *  blast event precedes its kills in the batch, which is the whole mechanism */
  private readonly blastKill = new Uint8Array(LIVE);
  /** the wear as of the kill, stashed on the event: the sim reuses slots, so by the
   *  corpse's first frame the live mask may be a new body's. `killFly` likewise. */
  private readonly killMask = new Uint32Array(LIVE);
  private readonly killFly = new Uint32Array(LIVE);
  /** …and who it was; `killDressed` says the body was drawn, so dressed */
  private readonly killLook = new Uint8Array(LIVE);
  private readonly killHair = new Uint8Array(LIVE);
  private readonly killWear = new Uint8Array(LIVE);
  private readonly killDressed = new Uint8Array(LIVE);
  private readonly parts: Parts;
  private readonly ticks = new Float64Array(CORPSES);

  // scratch — the pose path allocates nothing
  private readonly world: Matrix4[] = [];
  private readonly mRoot = new Matrix4();
  private readonly mLocal = new Matrix4();
  private readonly mDraw = new Matrix4();
  private readonly mFall = new Matrix4();
  private readonly q = new Quaternion();
  private readonly qBase = new Quaternion();
  private readonly qTurn = new Quaternion();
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
  /** the ember a burning body goes toward and the ice a chilled one takes */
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
    eyeL: 0.5, eyeR: 0.5,
  };
  private readonly gaitIn: GaitIn = { phase: 0.5, swing: 0.5, swingN: 0.5, fwdFrac: 0.5, latFrac: 0.5, kneeBase: 0.5, thighBias: 0.5, lean: 0.5, limp: 0.5 };
  private readonly pA = makePose();
  private readonly pB = makePose();
  private readonly zero = new Object3D();
  private readonly eyeColor: Record<ZombieType, Color>;
  /** each block's own lighter or darker, warmer or cooler, so a crowd is not clones */
  private readonly tone = new Float32Array(LIVE + CORPSES).fill(1);
  private readonly warm = new Float32Array(LIVE + CORPSES);
  private readonly lampAttr: LightAttributes;
  private readonly lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  private readonly glowAttr: LightAttributes;
  private readonly glow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  private breach = 0;
  /** the hour the palettes were last lit for, so a still sky costs nothing */
  private litTint = -1;
  private litGain = -1;
  private time = 0;

  constructor(private readonly stage: Stage) {
    // the parts' pool first, then every block, in the same two meshes
    const cap = PARTS_N + (LIVE + CORPSES) * N;
    const geo = shapedBoxGeometry();
    this.lampAttr = lampAttribute(geo, cap);
    this.glowAttr = glowAttribute(geo, cap);
    this.shapeAttr = shapeAttribute(geo, cap);
    this.weldAttr = weldAttributes(geo, cap);
    this.boxes = instanced(stage.scene, geo, makeCelMaterial({ character: true }), cap);
    this.boxes.receiveShadow = true;
    // The shadow's own boxes: plain (a bevel is invisible at a shadow texel), sharing
    // the bodies' matrices and shapes. three has no shadow-only flag and its shadow
    // pass tests the main camera's layers, so the count is zero for the main pass
    // (`onBeforeRender`) and full for the shadow pass (`onBeforeShadow`).
    const casterGeo = new BoxGeometry(1, 1, 1);
    casterGeo.setAttribute('inset', new Float32BufferAttribute(new Float32Array(casterGeo.attributes.position.count * 3), 3));
    casterGeo.setAttribute('shape', this.shapeAttr);
    shareWelds(casterGeo, this.weldAttr);
    // on the bodies' own buffers; the colours are shared only so three builds this
    // and the bearer's depth pass as one program, at boot
    const caster = new InstancedMesh(casterGeo, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0);
    caster.instanceMatrix = this.boxes.instanceMatrix;
    caster.instanceColor = this.boxes.instanceColor;
    caster.frustumCulled = false;
    caster.castShadow = true;
    caster.customDepthMaterial = shapedDepthMaterial();
    caster.onBeforeShadow = () => { caster.count = this.boxes.count; };
    caster.onBeforeRender = () => { caster.count = 0; };
    // named: a body's portrait wants its own shadow across it
    caster.name = 'bodyCasters';
    stage.scene.add(caster);
    // named: harnesses find the mesh by name and read blocks through `__zb.bodyAt`
    this.boxes.name = 'bodies';
    this.eyes = instanced(stage.scene, new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), (LIVE + CORPSES + DISMEMBER.pool) * LIT_N);
    this.eyes.name = 'bodyEyes';

    const built = buildLooks();
    this.looks = built.looks;
    this.lookFirst = built.first;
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
    this.parts = new Parts(this.boxes, this.eyes, 0, 0, this.lampAttr, this.glowAttr, this.shapeAttr, this.weldAttr, this.zero.matrix, () => { this.shapeDirty = true; });
    this.reset();
  }

  /** how far below the road a body over the edge lands (`ground.drop`) */
  private dropDepth = 0;
  /** nothing under the edges (`ground.drop.void`): a body over one FALLS */
  private abyss = false;
  /** per corpse slot, its fall into the void (0..1, −1 if not) and its middle */
  private readonly abyssK = new Float32Array(CONFIG.pools.corpses).fill(-1);
  private readonly abyssPos = new Float32Array(CONFIG.pools.corpses * 3);

  show(scene: SceneDef): void {
    this.groundTint.set(scene.ground.road);
    this.parts.show(scene.ground.road);
    this.dropDepth = scene.ground.drop?.depth ?? 0;
    this.abyss = scene.ground.drop?.void === true;
  }

  /** corpse `j`'s fall into the void (−1 if not), its middle written into `out` */
  abyssAt(j: number, out: { x: number; y: number; z: number }): number {
    const k = this.abyssK[j];
    if (k < 0) return k;
    out.x = this.abyssPos[j * 3];
    out.y = this.abyssPos[j * 3 + 1];
    out.z = this.abyssPos[j * 3 + 2];
    return k;
  }

  /** light the horde for the hour: the looks never change; the sky's `bodies` row is the light */
  private light(sky: SkyState): void {
    if (sky.bodyTint === this.litTint && sky.bodyGain === this.litGain) return;
    this.litTint = sky.bodyTint;
    this.litGain = sky.bodyGain;
    const c = bodyLight(sky, this.color);
    for (const look of this.looks) {
      for (let i = 0; i < look.base.length; i++) look.lit[i].copy(look.base[i]).multiply(c);
    }
    for (let i = 0; i < this.hairLit.length; i++) this.hairLit[i].set(CONFIG.hair[i]).multiply(c);
    this.bandageLit.copy(this.bandage).multiply(c);
  }

  /** the lamp light a body at sim (x, y) stands in, onto all its bones; a burning
   *  body lights itself from within through the balls' term */
  private lampOn(block: number, light: SceneLight): void {
    const { x, y, burn, shock } = this.arg;
    lampAt(light.casters, x, y, this.lamp);
    const k = this.lamp.steady * light.steady + this.lamp.flicker * light.flicker;
    const arr = f32(this.lampAttr.light);
    const ld = f32(this.lampAttr.dir);
    // and the balls': a body a ball passes lights up in its colour, on the ball's side
    glowAt(light.glows, x, y, 0.7, this.glow);
    const g = f32(this.glowAttr.light);
    const gd = f32(this.glowAttr.dir);
    let gr = this.glow.r;
    let gg = this.glow.g;
    let gb = this.glow.b;
    let gdx = this.glow.dx;
    let gdy = this.glow.dy;
    let gdh = this.glow.dh;
    // …and the breach line's red within reach, from the line's side and a little
    // below; the bearer takes none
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
    // …and a shocked body lights itself while the charge is in it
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
      // a light on the body comes from above and all round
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

  private readonly shocked = new Float32Array(LIVE);

  /** who fell, for the marked body to wear (their look's colours), and the
   *  shield slung on their back */
  fallen(who: PersonLook | null, shield: PaddleKind | null = null): void {
    this.fallenOn = who !== null;
    if (who) {
      // written over the look built once, the colours and where the skin shows
      // (bare arms); a block takes the surfaces when it takes the look (`setShape`)
      const look = this.looks[this.fallenLook];
      const slots = fallenSlots(who);
      for (let i = 0; i < SLOTS.length; i++) look.base[i].set(slots[SLOTS[i]].c);
      for (let i = 0; i < N; i++) look.kind[i] = surfaceOf(look.sk, i, slots);
      // relit on the next frame, whatever the hour
      this.litTint = -1;
    }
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

  /** hits become flinches, near misses smaller ones (never over a real hit's
   *  envelope), and a kill hands the live pose to a corpse */
  consume(sim: Sim): void {
    let blastSeen = false;
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      if (e.kind === 'blast') { blastSeen = true; continue; }
      // a body over the edge is a corpse too, carrying its wear
      if (e.kind === 'fall') { this.stashDead(e.id); continue; }
      // a blow on the shield rocks the body as a hit does
      const hit = e.kind === 'hit' || e.kind === 'kill' || e.kind === 'guard';
      if (!hit && e.kind !== 'near') continue;
      // a kill after a blast in the batch is the blast's, drawn or not; the wear
      // crosses on the event (`killMask`)
      if (e.kind === 'kill') {
        if (blastSeen) this.blastKill[e.id] = 1;
        this.stashDead(e.id);
      }
      const l = this.live[e.id];
      if (!l || !l.active) continue;
      if (!hit && l.flinch.t < l.flinch.span * 0.7) continue; // a real one is still playing
      // where it came from, in the body frame: both events point away from the threat,
      // so both are negated; the body's right is (−fz, fx)
      const dx = -e.nx;
      const dz = e.ny;
      l.flinch.fwd = dx * l.fx + dz * l.fz;
      l.flinch.right = dx * -l.fz + dz * l.fx;
      l.flinch.t = 0;
      l.flinch.mag = hit ? 1 : 0.34;
      l.flinch.span = hit ? Math.max(0.2, sim.zombies[e.id].def.stagger + 0.1) : 0.34;

      // wear: a hit that costs hp costs a whole arm (the head is a kill's). Derived
      // from `def.hp − hp`, so a hit the renderer missed self-heals.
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
      // the last chip (`value` 0) is the shield gone: it leaves the body with
      // the blow, a slab that lands flat, and the guard the sim keeps is
      // what says so — a chip the renderer missed self-heals the same way
      if (e.kind === 'guard' && e.value === 0 && !(this.lost[e.id] & SHIELD.mask)) {
        this.lost[e.id] |= SHIELD.mask;
        this.flyLive[e.id] |= 1 << SHIELD_PART;
        this.flyDir[e.id * 2] = e.nx;
        this.flyDir[e.id * 2 + 1] = e.ny;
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
        if (z.fallen && this.fallenOn) {
          this.lookOf[z.id] = this.fallenLook;
          this.hairOf[z.id] = 0;
          this.wearOf[z.id] = 0;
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
        // the kill stashes are not cleared: this may be the slot reuse they survive
        this.tint(1, 0, 0, 0, 0, 0);
        this.paint(z.id, false);
      }
      if (dt > 0) {
        l.vx += ((x - l.lastX) / dt - l.vx) * kVel;
        l.vz += ((zz - l.lastZ) / dt - l.vz) * kVel;
      }
      l.lastX = x;
      l.lastZ = zz;
      const speed = Math.sqrt(l.vx * l.vx + l.vz * l.vz);
      l.accel += ((speed - l.speed) / Math.max(dt, 1e-4) - l.accel) * kSlow;
      l.speed += (speed - l.speed) * kSlow;

      // facing: mostly down the arena at the player, leaning into where it is going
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
      // the stride scales with the leg, or a short-legged brute's feet slide
      l.phase += (speed * dt * Math.PI * 2) / (STRIDE_WALK * l.sig.stride * sk.scale * sk.leg);
      l.idle += dt;

      const g = this.gaitIn;
      g.phase = l.phase; g.swing = SWING_MAX * 0.82 * swingN; g.swingN = swingN; g.fwdFrac = fwdFrac; g.latFrac = latFrac;
      g.kneeBase = po.kneeBase; g.thighBias = po.thighBias; g.lean = po.lean; g.limp = l.sig.limp;
      const bob = gaitPose(this.pA, g);
      const ride = idlePose(this.pB, l.idle, l.sig.breakOff, po.kneeBase);
      const t = this.pA;
      for (let k = 0; k < t.length; k++) t[k] = this.pB[k] + (t[k] - this.pB[k]) * moving;

      const stunned = z.staggerUntil > tick;
      const committed = z.commitAt >= 0;
      const coil = committed ? 1 - smoothstep((tick - z.commitAt) / commitTicks) : 0;
      const lunge = committed ? smoothstep((tick - z.commitAt - commitTicks) / (commitTicks * 1.6)) : 0;
      // the arms come up when it means it, eased, so you can see one decide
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
      mannerPose(t, po, l.sig, l.idle, l.phase, moving, l.reach, lunge);

      const dxp = paddleX - x;
      const dzp = paddleZ - zz;
      // the minus: a positive yaw turns the face to the rig's left (face on −z), and
      // this angle is positive for a target on the body's right
      const wantLook = -Math.atan2(dxp * rx + dzp * rz, dxp * l.fx + dzp * l.fz);
      // …and a body still in the crowd only half-tracks you
      const focus = stunned ? 0 : holding ? 0.45 : 1;
      const target = clamp(wantLook, -LOOK_MAX, LOOK_MAX) * focus;
      l.look += (target - l.look) * kLook;
      // only the gaze; the posture already holds the head level
      lookPose(t, l.look, -0.12 * (1 - coil));

      l.flinch.t += dt;
      const fk = flinchEnv(l.flinch.t / l.flinch.span) * l.flinch.mag;
      flinchPose(t, l.flinch.fwd, l.flinch.right, fk);
      // a shield-bearer's hands stay on the shield through all of the above
      bracePose(t, po.brace, l.phase, moving);

      const a = l.angles;
      for (let k = 0; k < a.length; k++) a[k] += (t[k] - a[k]) * kEase;
      // the cloth on its springs, after the ease, so the spring is the only lag it has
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

      // root: facing (fx, fz), bobbing with the stride, shaking when stunned, coiling as it commits
      const s = sk.scale * l.jitter;
      const shake = stunned ? Math.sin(this.time * 70) * 0.03 * fk : 0;
      const yaw = Math.atan2(-l.fx, -l.fz);
      this.qYaw.setFromAxisAngle(this.axis.set(0, 1, 0), yaw);
      this.v.set(x + shake, sk.root * l.jitter + (bob * moving - coil * 0.13) * s, zz);
      this.vScale.setScalar(l.jitter);
      this.mRoot.compose(this.v, this.qYaw, this.vScale);
      A.swayX = ride * (1 - moving);
      this.compose(sk, a, this.mRoot, this.lost[z.id]);
      A.lift = 0;
      this.eyesOf(l.sig, 1 + FACE.pop * lunge);
      this.write(z.id, this.lost[z.id]);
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

      // a thrown part detaches at the bone's drawn transform; before the tint, since
      // `throwParts` repaints the block to copy its colours from
      if (this.flyLive[z.id]) {
        this.throwParts(z.id, this.flyLive[z.id], z.type, 0, this.flyDir[z.id * 2], this.flyDir[z.id * 2 + 1], def.knock, sim.ball.knock, z.id, z.hp);
        this.flyLive[z.id] = 0;
      }

      // tint: hurt darkens, committed reddens, a stagger flashes, fire chars, frost ices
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

    // ── the fallen ──
    // The floor's budget: past `corpseKeep` drawn, the oldest begin sinking early.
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
      // claim a slot first: its light is written before the rest of it
      if (d.gen !== c.gen) this.claim(block);
      const corpseAge = (tick - c.tick) * sim.dt;
      const ember = c.burned ? Math.max(0, 1 - corpseAge / CONFIG.vfx.fire.body.corpse) * this.flick(block) : 0;
      const charred = c.burned ? 0.42 : 0.85;
      A.x = c.x;
      A.y = c.y;
      A.burn = ember;
      A.shock = 0;
      this.lampOn(block, light);
      if (d.gen !== c.gen) {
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
        // who it was, off its death's stash; one never drawn wears its kind's signature
        if (this.killDressed[c.id]) {
          this.lookOf[block] = this.killLook[c.id];
          this.hairOf[block] = this.killHair[c.id];
          this.wearOf[block] = this.killWear[c.id];
          this.setShape(block);
        } else {
          this.dress(block, c.type, c.id, -1);
        }
        this.killDressed[c.id] = 0;
        d.roll = corpsePose(d.target, d.sig);
        // a face-down landing mirrors the sprawl, whose +X would point limbs into the floor
        flattenCorpse(d.target, c.dx * d.fx - c.dy * d.fz > 0 ? -1 : 1);
        // the kill's own parts: the head under its roll (or with no arm left), else an
        // arm, sometimes two; thrown on the corpse's first composed frame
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
        // a hit and the kill in one frame: the hit's unspent throw flies from the corpse
        fly |= this.killFly[c.id];
        this.killFly[c.id] = 0;
        // into the void it goes whole
        if (c.fell && this.abyss) fly = 0;
        for (let p = 0; p < PARTS.length; p++) if (fly & (1 << p)) mask |= PARTS[p].mask;
        this.lost[block] = mask;
        d.fly = fly;
        this.tint(charred, 0, 0, 0, ember * 0.5, 0);
        this.paint(block, true);
      }
      if (d.settled) {
        // settled: it fades toward the floor over `corpseFade`, then (or past the budget)
        // sinks over `corpseSink` and is drawn no more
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
        // straight down, eased in: the road covers it — no shrink, no fade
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
      let dx = c.dx;
      let dz = -c.dy;
      const dl = Math.sqrt(dx * dx + dz * dz);
      if (dl < 1e-4) { dx = 0; dz = 1; } else { dx /= dl; dz /= dl; }
      // it falls backwards, away from the blow, so it always lands on its back and the
      // splay lies in the ground plane (a side hit buried an arm)
      const yaw = Math.atan2(dx, dz);
      this.qYaw.setFromAxisAngle(this.axis.set(0, 1, 0), yaw);
      this.qFall.setFromAxisAngle(this.axis.set(dz, 0, -dx), (Math.PI / 2) * 0.96 * e);
      // …then rolls off its back as its sprawl allows; `groundLift` catches the rest
      if (d.roll !== 0) {
        this.q.setFromAxisAngle(this.axis.set(dx, 0, dz), d.roll * e);
        this.qFall.premultiply(this.q);
      }
      if (this.abyssK[j] >= 0) {
        this.intoTheVoid(j, block, c, d, sk, s, age, e, dx, dz, charred);
        continue;
      }
      // the slide rides the row's knock, clamped inside the arena
      const slide = SLIDE * Math.min(2, sim.ball.knock);
      const cy = Math.min(c.y + dz * -slide * e, CONFIG.arena.h - 0.35);
      this.v.set(wx(c.x) + dx * slide * e, 0, wz(cy));
      this.mFall.compose(this.v, this.qFall, this.vScale.setScalar(1));
      this.v.set(0, sk.root * d.jitter + 0.12 * s * e, 0);
      this.vScale.setScalar(d.jitter);
      this.mRoot.compose(this.v, this.qYaw, this.vScale);
      this.mRoot.premultiply(this.mFall);
      A.swayX = 0;
      this.compose(sk, a, this.mRoot, this.lost[block]);
      // a body over the edge drops the terrace's depth, after the ground lift
      const lift = this.groundLift(block, this.lost[block]) - (c.fell ? this.dropDepth * e : 0);
      A.lift = lift;
      this.eyesOf(d.sig, 1);
      this.write(block, this.lost[block]);
      if (d.fly) {
        this.throwParts(block, d.fly, c.type, lift, c.dx, c.dy, CONFIG.zombies[c.type].knock, sim.ball.knock, c.id, c.gen);
        d.fly = 0;
      }
      // the kill's white flash, repainted every fall frame so the last restores its colours
      A.dark = charred; A.redden = 0; A.flash = c.taken ? 0 : Math.max(0, 1 - age / KILL_FLASH) * 0.85;
      A.fade = 0; A.heat = ember * 0.5; A.cold = 0;
      this.paint(block, true);
      // unmade (the Void): the road takes it as it falls; `sinking` feeds `presence`
      if (c.taken) {
        const k = Math.min(1, age / d.span);
        if (k >= 1) { d.gone = true; this.release(block); continue; }
        d.sinking = age;
        this.sink(block, -SINK_DEPTH * k * k);
        continue;
      }
      if (age > SETTLE_SECONDS) d.settled = true;
    }

    // ── the detached ──
    // After both loops, so a part thrown this frame integrates from its capture.
    this.parts.update(dt, light);

    // draw and upload only the parts' pool and the packed bodies
    const boxes = PARTS_N + this.used * N;
    const eyes = PARTS_EYES + this.used * LIT_N;
    this.boxes.count = boxes;
    this.eyes.count = eyes;
    uploadFirst(this.boxes.instanceMatrix, boxes);
    uploadFirst(this.boxes.instanceColor!, boxes);
    uploadFirst(this.lampAttr.light, boxes);
    uploadFirst(this.lampAttr.dir, boxes);
    uploadFirst(this.glowAttr.light, boxes);
    uploadFirst(this.glowAttr.dir, boxes);
    uploadFirst(this.weldAttr.up, boxes);
    uploadFirst(this.weldAttr.down, boxes);
    uploadFirst(this.eyes.instanceMatrix, eyes);
    uploadFirst(this.eyes.instanceColor!, eyes);
    if (this.shapeDirty) {
      uploadFirst(this.shapeAttr, boxes);
      this.shapeDirty = false;
    }
  }

  /** Into the void: over an edge with nothing under it a body is never caught — over
   *  the rail like any fall, shoved clear (`abyss.kick`), then falling under gravity,
   *  drifting and tumbling about its middle, and at the end shrinking and flaring
   *  while the view sheds it as pixels. No stain, no floor budget. */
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
    // over the rail and clear of the walk: a dying shove plus a steady drift
    const out = AB.drift * age + AB.kick * AB.ease * (1 - Math.exp(-age / AB.ease));
    const t = Math.max(0, age - AB.hold);
    const drop = 0.5 * AB.gravity * t * t;
    // end over end at a rate of its own, reached over `spinUp` so the tip runs into it
    const r = ((c.id * 73 + c.gen * 151) % 97) / 97;
    const w = AB.spin[0] + (AB.spin[1] - AB.spin[0]) * r;
    const spin = w * (t - AB.spinUp * (1 - Math.exp(-t / AB.spinUp)));
    // about its middle: the hips stay where the tip put them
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
    const gone = clamp((k - (1 - AB.dim)) / AB.dim, 0, 1);
    this.v.set(0, H + 0.12 * s * e, 0);
    this.vScale.setScalar(d.jitter * (1 - gone * gone));
    this.mRoot.compose(this.v, this.qYaw, this.vScale);
    this.mRoot.premultiply(this.mFall);
    const A = this.arg;
    A.swayX = 0;
    this.compose(sk, a, this.mRoot, this.lost[block]);
    A.lift = 0;
    this.eyesOf(d.sig, 1);
    this.write(block, this.lost[block]);
    this.abyssPos[j * 3] = this.mRoot.elements[12];
    this.abyssPos[j * 3 + 1] = this.mRoot.elements[13];
    this.abyssPos[j * 3 + 2] = this.mRoot.elements[14];
    this.abyssK[j] = k;
    // the kill's white on the way over, then the flare as it comes apart
    this.tint(charred, 0, Math.max(Math.max(0, 1 - age / KILL_FLASH) * 0.85, gone * 0.9), 0, 0, 0);
    this.paint(block, true);
  }

  /** throw every part in `fly` off the block's current bones, at the body's knock ×
   *  the ball's; `(id, key)` seeds each part's tumble */
  private throwParts(
    block: number, fly: number, type: ZombieType, lift: number,
    nx: number, ny: number, bodyKnock: number, ballKnock: number, id: number, key: number,
  ): void {
    const look = this.looks[this.lookOf[block]];
    const sk = look.sk;
    const locals = look.locals;
    const speed = DISMEMBER.launch + bodyKnock * ballKnock * DISMEMBER.launchPerKnock;
    // paint the block in the corpse's tone first: the pool copies colours at detach,
    // on the hit's frame, when the stagger has flashed the body white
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

  /** FK: bone-local = T(pivot + root ride) · R(base · euler); world = parent · local.
   *  Each bone's turn off its rest (base⁻¹ out) is kept for the welds; then a cap
   *  takes its share of its arm's turn, unless the arm is `lost`. */
  private compose(sk: Skeleton, a: Pose, root: Matrix4, lost: number): void {
    const swayX = this.arg.swayX;
    for (let i = 0; i < N; i++) {
      this.q.setFromEuler(this.euler.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2], 'YXZ'));
      if (sk.hasRot[i]) {
        this.qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
        this.q.premultiply(this.qBase);
        this.qTurn.copy(this.qBase).invert().premultiply(this.q).toArray(this.localQ, i * 4);
      } else {
        this.q.toArray(this.localQ, i * 4);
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
    for (let k = 0; k < FOLLOWS.length; k++) {
      const f = FOLLOWS[k];
      if (lost & (1 << f.of)) continue;
      const i = f.bone;
      this.qTurn.fromArray(this.localQ, f.of * 4);
      this.q.fromArray(this.localQ, i * 4).premultiply(this.qBase.identity().slerp(this.qTurn, FOLLOW));
      this.q.toArray(this.localQ, i * 4);
      this.v.set(sk.pivot[i * 3], sk.pivot[i * 3 + 1], sk.pivot[i * 3 + 2]);
      this.mLocal.compose(this.v, this.q, this.vScale.set(1, 1, 1));
      this.world[i].multiplyMatrices(this.world[sk.parent[i]], this.mLocal);
    }
  }

  /** The lowest point of this body's boxes, as a positive lift (0 if none is under
   *  the floor): a sprawl tipped flat points its X rotations partly straight down. */
  private groundLift(block: number, lost = 0): number {
    const locals = this.looks[this.lookOf[block]].locals;
    let min = Infinity;
    for (let i = 0; i < N; i++) {
      // a bone that has come off cannot prop the body — or drag it down
      if (lost & (1 << i)) continue;
      this.mDraw.multiplyMatrices(this.world[i], locals[i]);
      const e = this.mDraw.elements;
      // a unit cube: its half-extent along world Y is half the summed |y| of its basis
      const half = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
      const lo = e[13] - half;
      if (lo < min) min = lo;
    }
    return min < 0 ? -min : 0;
  }

  /** write a block's boxes, welds and eyes, raised rigidly by `lift`, off the bones
   *  `compose` just left; a bone in `lost` is zeroed here, in the one place */
  private write(block: number, lost: number): void {
    const lift = this.arg.lift;
    const look = this.looks[this.lookOf[block]];
    const locals = look.locals;
    const sk = look.sk;
    const at = this.base(block);
    const eyeAt = this.eyeBase(block);
    let eye = 0;
    // the slung shield's bones hide like a lost limb when there is none to sling
    const hide = look.fallen && this.fallenShield === null ? lost | SLUNG : lost;
    for (let i = 0; i < N; i++) {
      const gone = (hide & (1 << i)) !== 0;
      if (gone) {
        if (sk.slot[i] <= -2) this.eyes.setMatrixAt(eyeAt + eye++, this.zero.matrix);
        this.boxes.setMatrixAt(at + i, this.zero.matrix);
        continue;
      }
      this.mDraw.multiplyMatrices(this.world[i], locals[i]);
      if (lift !== 0) this.mDraw.elements[13] += lift;
      if (sk.slot[i] <= -2) {
        // an eye mismatched with its pair, both popping as it lunges
        if (i === B.eyeL) this.mDraw.scale(this.v.set(this.arg.eyeL, this.arg.eyeL, 1));
        else if (i === B.eyeR) this.mDraw.scale(this.v.set(this.arg.eyeR, this.arg.eyeR, 1));
        this.eyes.setMatrixAt(eyeAt + eye++, this.mDraw);
        this.boxes.setMatrixAt(at + i, this.zero.matrix);
      } else {
        this.boxes.setMatrixAt(at + i, this.mDraw);
      }
    }
    weldInto(this.localQ, f32(this.weldAttr.up), f32(this.weldAttr.down), at);
  }

  /** a body's eyes as `write` draws them: mismatched by its signature, × `pop` */
  private eyesOf(sig: GaitSig, pop: number): void {
    const m = FACE.mismatch * sig.eyes;
    this.arg.eyeL = (1 + m) * pop;
    this.arg.eyeR = (1 - m * 0.8) * pop;
  }

  /** set the tint `paint` reads, for the rare paths */
  private tint(dark: number, redden: number, flash: number, fade: number, heat: number, cold: number): void {
    const A = this.arg;
    A.dark = dark; A.redden = redden; A.flash = flash; A.fade = fade; A.heat = heat; A.cold = cold;
  }

  /** colour a block: its lit look, darkened, reddened, flashed, faded, to ember or ice */
  private paint(block: number, corpse: boolean): void {
    const { dark, redden, flash, fade, heat, cold } = this.arg;
    const look = this.looks[this.lookOf[block]];
    const sk = look.sk;
    const pal = look.lit;
    const type = look.type;
    const at = this.base(block);
    const bare = wornSkin(this.wearOf[block]);
    const wrap = wornWrap(this.wearOf[block]);
    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot <= -2) continue;
      if (bare & bit(i)) this.color.copy(pal[SLOT.skin]).multiplyScalar(this.tone[block]);
      else if (wrap & bit(i)) this.color.copy(this.bandageLit);
      else if (slot === -1) this.color.set(sk.fixed[i]);
      else {
        this.color.copy(slot === SLOT.hair && look.natural ? this.hairLit[this.hairOf[block]] : pal[slot]).multiplyScalar(this.tone[block]);
        this.color.r *= 1 + this.warm[block];
        this.color.b *= 1 - this.warm[block];
      }
      // the slung shield in its row's raw colours, the one thing the hour never tints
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
    const eyeAt = this.eyeBase(block);
    for (let k = 0; k < LIT_N; k++) {
      this.color.copy(this.eyeColor[type]).multiplyScalar(LIT_GLOW[k]);
      if (heat > 0) this.color.lerp(this.white, heat);
      if (corpse) this.color.multiplyScalar(0.25 * (1 - fade));
      this.eyes.setColorAt(eyeAt + k, this.color);
    }
  }

  /** a body has died or gone over an edge: stash its wear, unspent throw and look on
   *  the event, before the slot is reused */
  private stashDead(id: number): void {
    this.killMask[id] = this.lost[id];
    this.killFly[id] = this.flyLive[id];
    this.flyLive[id] = 0;
    this.killLook[id] = this.lookOf[id];
    this.killHair[id] = this.hairOf[id];
    this.killWear[id] = this.wearOf[id];
    this.killDressed[id] = this.live[id].active ? 1 : 0;
  }

  /** who a body was: its look and hair, rolled off its slot and entry tick (pure, so a
   *  seed dresses the same crowd); a negative tick is the studio asking for the signature */
  private dress(block: number, type: ZombieType, id: number, enter: number): void {
    this.lookOf[block] = this.lookFirst[type] + rolledLook(type, id, enter);
    this.hairOf[block] = rolledHair(id, enter);
    this.wearOf[block] = rolledWear(type, id, enter);
    this.setShape(block);
  }

  private setShape(block: number): void {
    const look = this.looks[this.lookOf[block]];
    const a = f32(this.shapeAttr);
    const at = this.base(block);
    const bare = wornSkin(this.wearOf[block]);
    const wrap = wornWrap(this.wearOf[block]);
    for (let i = 0; i < N; i++) shapeInto(look.sk, i, bare & bit(i) ? 2 : wrap & bit(i) ? 1 : look.kind[i], a, at + i);
    this.shapeDirty = true;
  }


  /** the strap and tail springs, into the eased angles: a hanging piece rests plumb,
   *  trails, swings, leans and is thrown; a vest's band rides the chest like a box */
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

  /** how much of corpse `j` is still on the floor (1 lying, 0 gone); the stain follows it */
  presence(j: number): number {
    const d = this.downed[j];
    // a body falling into the void is not on any floor at all
    if (d.gone || this.abyssK[j] >= 0) return 0;
    if (d.sinking < 0) return 1;
    return 1 - Math.min(1, d.sinking / d.span);
  }

  private sink(block: number, dy: number): void {
    const a = f32(this.boxes.instanceMatrix);
    const at = this.base(block);
    for (let i = 0; i < N; i++) a[(at + i) * 16 + 13] += dy;
    const e = f32(this.eyes.instanceMatrix);
    const ea = this.eyeBase(block);
    for (let k = 0; k < LIT_N; k++) e[(ea + k) * 16 + 13] += dy;
  }

  private base(block: number): number {
    return PARTS_N + this.slotOf[block] * N;
  }

  private eyeBase(block: number): number {
    return PARTS_EYES + this.slotOf[block] * LIT_N;
  }

  /** a block's first box instance, or −1 while it is dark (`__zb.bodyAt`) */
  bodyAt(block: number): number {
    return this.slotOf[block] < 0 ? -1 : this.base(block);
  }

  private claim(block: number): void {
    if (this.slotOf[block] >= 0) return;
    this.slotOf[block] = this.used;
    this.blockAt[this.used] = block;
    this.used++;
  }

  /** …and goes dark: the last slot's block moves into its place, whole */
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
    each(f32(this.weldAttr.up), 4);
    each(f32(this.weldAttr.down), 4);
    const et = PARTS_EYES + slot * LIT_N;
    const ef = PARTS_EYES + last * LIT_N;
    f32(this.eyes.instanceMatrix).copyWithin(et * 16, ef * 16, (ef + LIT_N) * 16);
    f32(this.eyes.instanceColor!).copyWithin(et * 3, ef * 3, (ef + LIT_N) * 3);
    this.slotOf[moved] = slot;
    this.blockAt[slot] = moved;
    this.shapeDirty = true;
  }
}
