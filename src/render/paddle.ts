// The paddle is a shield-bearer: the sim's box drawn as a survivor braced behind a
// shield whose face is the box's front edge, posed by `bearer.ts`, in one cel draw
// with the shield and the lit parts (rim, canisters, caps, visor) in an unlit
// second. The survivor is a person's look dressed by `wear` onto a rig built at the
// kit's capacity (`people.gearMax`); the shield is its row's build, laid out each
// frame at the live width; and the rig is the HUD's pips and charges. See
// docs/systems/render-bearer.md.

import {
  BoxGeometry, Color, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { CONFIG, PLAIN_MANNER, type Look, type Manner, type Motion, type PaddleDef, type PaddleKind, type PackKind, type ShieldBuild } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { approach, clamp, lerp, smoothstep } from '../math.ts';
import {
  B, BONES, BONE_COUNT, BONE_NAMES, FOLLOWS, SLOT, SLOTS, bearerSkeleton, bearerSlots, bearerSurface, boxMatrix, gearOn, onBox, shapeInto, weldInto, type Skeleton, type V3,
} from './body.ts';
import { bodyLight } from './bodylight.ts';
import {
  CANISTER, bashPose, bouncePose, bracePose, carriagePose, catchPose, cheerPose, cheerReach, divePose, downPose, easeTurn, glancePose, habitPose, habitReach, hopPose,
  idleReach, joltPose, leanPose, palmAt, POLE_HOLD, POLE_OUT, reachOver, regripPose, shieldReact, shieldShine, showHold, FRONT as POLE_FRONT, type PartReact, restPose, showIdlePose, showPose, sideStep, skidPose, slumpPose, snapPose, solveArm, toesPose,
  weavePose, type Reach,
} from './bearer.ts';
import { glowAttribute, lampAttribute, makeCelMaterial } from './cel.ts';
import { addX, lookPose, makePose, swingPiece, type Pose } from './gait.ts';
import { shapeAttribute, shapedBoxGeometry, shapedDepthMaterial, weldAttributes } from './shapebox.ts';
import { type Glow, type Lamp, type SceneLight, type Shadow, createCasters, createGlows, glowAt, lampAt, shadowAt } from './set/light.ts';
import { studioSky } from './sky.ts';
import { shadowMaterial, shadowSprite } from './shadow.ts';
import { LAYER, type Stage } from './stage.ts';
import { f32 } from './instanced.ts';

const P = CONFIG.render.paddle;
const SH = P.shield;
/** the bearer's own light, its colour linear and its direction unit, once */
const HERO = new Color(P.hero.color);
const HERO_DIR = (() => {
  const [x, y, h] = P.hero.from;
  const n = Math.hypot(x, y, h) || 1;
  return [x / n, y / n, h / n] as const;
})();
const BR = P.bearer;
/** the display pose's numbers, and the light it is drawn in: the studio's,
 *  whatever the hour (`render/hero.ts` lends the stage the same) */
const SHOW = CONFIG.render.hero.show;
const STUDIO_LIGHT: SceneLight = { casters: createCasters(), sky: studioSky(), steady: 0, flicker: 0, glows: createGlows() };
const N = BONE_COUNT;
/** the set's finishes, which a shield's parts take too */
const FINISH = CONFIG.set.finish;
/** a scissor link's thickness across its slope, units (`ShieldPart.cross`) */
const CROSS = 0.026;
/** the share of an arm's turn its shoulder cap takes (`BoneDef.follow`) */
const FOLLOW = CONFIG.render.character.joints.follow;
/** the kit's capacity: every look's gear fits it, the rest zeroed, so the draw
 *  count never changes with who wears it */
const N_GEAR = CONFIG.people.gearMax;
/** the rig as built, before anyone is dressed in it: the table's body, bare */
const PLAIN: Look = { palette: [0x3a4553, 0x262a31, 0x1d2025], build: { height: 1.75, girth: 1 }, eyes: 0x0b0d10, gear: [], motion: CONFIG.roles.sentry.motion };
// the shield's build: its boxes after the body's bones and gear, at the biggest
// build's capacity; a part marked `lit` goes in the lights draw
const SHIELDS = Object.values(CONFIG.paddles);
const N_PART = Math.max(...SHIELDS.map((r) => r.build.parts.filter((p) => !p.lit).length));
const N_LITPART = Math.max(0, ...SHIELDS.map((r) => r.build.parts.filter((p) => p.lit).length));
// the pack: the biggest tier's boxes, laid before the shield's parts so the bare
// bearer's count cut at `I_SHIELD` keeps it
const PK = P.packs;
type PackBuild = (typeof PK.tiers)[PackKind];
const N_PACK = Math.max(...Object.values(PK.tiers).map((t) => t.boxes.length));
/** no pack (`pack(null)`): nothing drawn, and no canisters, which ride a pack */
const NO_PACK: PackBuild = { bone: 'chest', boxes: [], canister: PK.tiers.backpack.canister };
const I_PACK = N + N_GEAR;
const I_SHIELD = I_PACK + N_PACK;
const N_CEL = I_SHIELD + N_PART;
// the lit draw: rim segments, canisters, caps, the rim's bridge, a visor, the build's lit parts
const N_SEG = CONFIG.breach.shieldMax;
const N_NOTCH = CONFIG.drops.blastMax;
const I_CAN = N_SEG;
const I_CAP = N_SEG + N_NOTCH;
const I_BRIDGE = I_CAP + 2;
const I_VISOR = I_BRIDGE + 1;
const I_LITPART = I_VISOR + 2;
/** a look's lights (`Gear.glow`): a machine's core, its status lamps */
const N_GLOW = CONFIG.people.glowMax;
const I_GLOW = I_LITPART + N_LITPART;
const N_LIGHT = I_GLOW + N_GLOW;

/** a face part's role (`Gear.face`), 0 for gear that keeps still */
const FACE = { eye: 1, iris: 2, brow: 3 } as const;
const FC = CONFIG.render.paddle.bearer.face;
/** the lens's yaw off the display pose's facing: the irises make it up, and the
 *  shield stands square to it */
const LENS_YAW = CONFIG.studio.camera.yaw * Math.PI / 180;

/** the bones a look may swing, in the order the rig's springs hold them */
const CLOTH_BONES = ['hair', 'strap', 'tail'] as const;
const CLOTH = CONFIG.render.cloth.bearer;

const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const FWD = new Vector3(0, 0, 1);

export interface PaddleRig {
  /** per frame; `stateColor` is the drop state the ball's glow shows (the rim takes it too) */
  update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void;
  /** once per sim step: catches, bashes, breaches, losses and dives become motion */
  consume(sim: Sim): void;
  /** where a waiting ball is drawn (the bearer's hand) and how far the hand has it,
   *  0 in flight to 1 held: the sim's own spot is behind him from this camera */
  held(out: Vector3): number;
  /** how bright the shield's own lights are this frame, 1 steady: a flicker's
   *  stutter, for the light it throws (`view.ts`) */
  shine(): number;
  reset(): void;
  chrome(on: boolean): void;
  /** dress it; a look is compared by identity, so a caller keeps one per person */
  wear(def: Look): void;
  /** the shield's paint (`CONFIG.wardrobe`), or the row's own; the rim never changes */
  paint(body: number | null): void;
  /** the shield drawn, if not the sim's: the live hero's, at its row's width, no perks */
  shield(kind: PaddleKind | null): void;
  /** who is driving, for a look with a visor: the unit (lit) or the thumb (dim) */
  drive(unit: boolean): void;
  /** whether the board is past midnight, for a person slow in their low hours (`Manner.drowsy`) */
  hour(pastMidnight: boolean): void;
  /** the studio's: the shield without the bearer, turned to face the lens. Never on in the game. */
  alone(on: boolean): void;
  /** the harness's way to see a dive to `side` (±1) without the sim producing one */
  demo(what: 'dive', side: number): void;
  /** the pack on his back; null (the studio's) draws none, and so no canisters */
  pack(kind: PackKind | null): void;
  /** the studio's: the pack alone on the bones a posed rig hangs it from. Never on in the game. */
  packOnly(on: boolean): void;
  /** the display pose (the live hero): turned to face the lens at ease, a
   *  waiting ball in the free hand, lit by the studio. Never on while the
   *  board is seen. */
  showcase(on: boolean): void;
  /** a portrait's sitting (`Hero.still`): the display pose with empty hands,
   *  no shield and open eyes, snapped, for the one frame it is shot in */
  sit(on: boolean): void;
}

/** a sharp attack then a damped ring-down, so a recoil comes back through neutral */
function ring(t: number, attack: number, decay: number, hz: number): number {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  const u = t - attack;
  return Math.exp(-decay * u) * Math.cos(hz * u);
}

/** in over `a`, held, out over `b` — a glance, a slump */
function hold(t: number, a: number, on: number, b: number): number {
  if (t < 0) return 0;
  return smoothstep(t / a) * (1 - smoothstep((t - a - on) / b));
}

/** a spread in [0, 1) off a count, so blinks never fall on a beat and a shot repeats */
const scatter = (n: number): number => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** explosive: fast off the mark, easing into place — a dive's stretch */
const easeOut = (u: number): number => { const k = clamp(u, 0, 1); return 1 - (1 - k) * (1 - k) * (1 - k); };

export function createPaddleRig(stage: Stage): PaddleRig {
  const { scene, wx, wz } = stage;
  const group = new Group();
  scene.add(group);

  // ── the meshes ──
  // The body's bones and gear are shaped boxes under the character light; the
  // shield's parts are shape 0, an object lit like the street.
  const geo = shapedBoxGeometry();
  const lampAttr = lampAttribute(geo, N_CEL);
  const glowAttr = glowAttribute(geo, N_CEL);
  const shapeAttr = shapeAttribute(geo, N_CEL);
  /** the build the shield's parts were last shaped for (`shapeShield`); a dressing clears it */
  let shapedBuild: ShieldBuild | null = null;
  const weldAttr = weldAttributes(geo, N_CEL);
  const boxes = new InstancedMesh(geo, makeCelMaterial({ character: true }), N_CEL);
  boxes.frustumCulled = false;
  boxes.castShadow = boxes.receiveShadow = true;
  boxes.customDepthMaterial = shapedDepthMaterial();
  boxes.name = 'paddle';
  group.add(boxes);
  const lights = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff }), N_LIGHT);
  lights.frustumCulled = false;
  // named: the hero's pass and the studio find it by name (a shield's rim, a visor)
  lights.name = 'paddleLights';
  group.add(lights);
  const color = new Color();
  const tmp = new Color();
  const litRim = new Color();
  /** each rim segment's x on the shield, as last laid out, for the struck point */
  const segX = new Float32Array(N_SEG);
  boxes.setColorAt(0, color.set(0xffffff));
  lights.setColorAt(0, color.set(0xffffff));
  // the lamps' shadow under the bearer's feet, the horde's own sprite
  const shadowGeo = new PlaneGeometry(2, 2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = shadowMaterial(shadowSprite(), null, 1) as MeshBasicMaterial;
  const shadow = new Mesh(shadowGeo, shadowMat);
  shadow.renderOrder = LAYER.shadow;
  group.add(shadow);

  // ── the body: the table's, bare (`PLAIN`), until `wear` dresses it ──
  let row: Look = PLAIN;
  let M: Motion = row.motion;
  let MN: Manner = row.manner ?? PLAIN_MANNER;
  let sk: Skeleton = bearerSkeleton(row);
  let s = sk.scale;
  let g = s * row.build.girth;
  const boxLocal: Matrix4[] = [];
  for (let i = 0; i < N; i++) boxLocal.push(new Matrix4());
  const gearLocal: Matrix4[] = [];
  const gearBone: number[] = [];
  for (let j = 0; j < N_GEAR; j++) { gearLocal.push(new Matrix4()); gearBone.push(0); }
  // a face part is recomposed every frame from its rest: where, how big, how turned,
  // its role (`FACE`), and for an iris how far it may travel across its eye
  const gearPos: Vector3[] = [];
  const gearSize: Vector3[] = [];
  const gearRot: Quaternion[] = [];
  for (let j = 0; j < N_GEAR; j++) { gearPos.push(new Vector3()); gearSize.push(new Vector3()); gearRot.push(new Quaternion()); }
  const gearRole = new Uint8Array(N_GEAR);
  const gearAt: V3 = [0, 0, 0];
  const gearBox: V3 = [0, 0, 0];
  const gearSide = new Int8Array(N_GEAR);
  const gearTravel = new Float32Array(N_GEAR);
  /** a gear's slot among the lights (`Gear.glow`), −1 if it is not one; and how many are */
  const glowSlot = new Int8Array(N_GEAR).fill(-1);
  let glowUsed = 0;
  const world: Matrix4[] = [];
  for (let i = 0; i < N; i++) world.push(new Matrix4());
  /** each bone's local rotation as `compose` left it, for the welds */
  const localQ = new Float32Array(N * 4);
  const base = SLOTS.map(() => new Color());
  const palette = base.map((c) => c.clone());
  /** the cloth springs, four numbers a bone, and how the look swings and hangs each */
  const cloth = new Float32Array(CLOTH_BONES.length * 4);
  const clothOn = new Uint8Array(CLOTH_BONES.length);
  const clothSwing = new Float32Array(CLOTH_BONES.length);
  const clothHang = new Uint8Array(CLOTH_BONES.length);
  /** a bone with a colour of its own (`morph.color`), relit with the palette */
  const boneBase: (Color | null)[] = [];
  const boneLit: Color[] = [];
  for (let i = 0; i < N; i++) { boneBase.push(null); boneLit.push(new Color()); }
  let litTint = -1;
  let litGain = -1;
  const lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  const ballGlow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  const cast: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };

  function dress(def: Look): void {
    row = def;
    M = def.motion;
    MN = def.manner ?? PLAIN_MANNER;
    sk = bearerSkeleton(def);
    s = sk.scale;
    g = s * def.build.girth;
    for (let i = 0; i < N; i++) {
      boxMatrix(sk, i, boxLocal[i]);
    }
    let lit = 0;
    glowUsed = 0;
    for (let j = 0; j < N_GEAR; j++) {
      const d = def.gear[j];
      gearRole[j] = 0;
      glowSlot[j] = -1;
      // a look's own box on the chest's back is left out: the pack stands there
      if (!d || B[d.bone] === undefined || (d.bone === 'chest' && d.offset[2] >= PK.back)) { gearLocal[j].makeScale(0, 0, 0); gearBone[j] = 0; continue; }
      // a light is drawn in the unlit mesh, as many as it holds
      if (d.glow !== undefined && lit < N_GLOW) {
        glowSlot[j] = lit;
        lights.setColorAt(I_GLOW + lit, color.set(d.glow));
        lit++;
      }
      glowUsed = lit;
      gearBone[j] = B[d.bone];
      // laid onto the wearer's own box: a garment cut for another body, a build's frame
      gearOn(sk, def, d, gearAt, gearBox);
      gearPos[j].fromArray(gearAt);
      gearSize[j].fromArray(gearBox);
      if (d.rot) gearRot[j].setFromEuler(ePack.set(d.rot[0], d.rot[1], d.rot[2]));
      else gearRot[j].identity();
      gearLocal[j].compose(gearPos[j], gearRot[j], gearSize[j]);
      gearRole[j] = d.face ? FACE[d.face] : 0;
      gearSide[j] = d.offset[0] < 0 ? -1 : 1;
    }
    // an iris travels across the eye it sits on: its side's, on its bone, nearest in
    // height (a lash line shuts with the eye but is not what the iris crosses)
    for (let j = 0; j < N_GEAR; j++) {
      gearTravel[j] = 0;
      if (gearRole[j] !== FACE.iris) continue;
      let near = Infinity;
      for (let k = 0; k < N_GEAR; k++) {
        if (gearRole[k] !== FACE.eye || gearSide[k] !== gearSide[j] || gearBone[k] !== gearBone[j]) continue;
        const dy = Math.abs(gearPos[k].y - gearPos[j].y);
        if (dy >= near) continue;
        near = dy;
        gearTravel[j] = Math.max(0, (gearSize[k].x - gearSize[j].x) / 2);
      }
    }
    // the horde's slot names on a jacket, trousers and gloves, as the fallen wears them
    const slots = bearerSlots(def);
    SLOTS.forEach((slot, i) => base[i].set(slots[slot].c));
    for (let i = 0; i < N; i++) {
      const c = def.morph?.[BONE_NAMES[i]]?.color;
      boneBase[i] = c === undefined ? null : new Color(c);
    }
    // the shape: the bones off the skeleton, the gear soft-edged, the shield's parts an object
    const bevelK = def.build.bevel ?? 1;
    const sa = f32(shapeAttr);
    sa.fill(0);
    shapedBuild = null;
    // skin where the colour is the skin's: the face, bare arms, the nape
    for (let i = 0; i < N; i++) shapeInto(sk, i, bearerSurface(def, sk, slots, i), sa, i);
    for (let j = 0; j < N_GEAR; j++) {
      const d = def.gear[j];
      const k = (N + j) * 4;
      if (!d) continue;
      sa[k] = d.taper?.[0] ?? 0;
      sa[k + 1] = d.taper?.[1] ?? 0;
      sa[k + 2] = (d.bevel ?? CONFIG.render.character.gearBevel) * s * bevelK;
      sa[k + 3] = d.color === 'skin' && def.skin !== undefined ? 2 : 1;
    }
    shapeAttr.needsUpdate = true;
    fitPack();
    CLOTH_BONES.forEach((name, k) => {
      const piece = def.cloth?.[name];
      clothOn[k] = piece ? 1 : 0;
      clothSwing[k] = piece?.swing ?? 0;
      clothHang[k] = piece?.hang ? 1 : 0;
    });
    cloth.fill(0);
    litTint = -1; // relit from the new base on the next frame
  }
  // ── the pack: one build a tier, its boxes in their bones' frames at the wearer's
  //    scale; a box may name its own bone (a strap, a belt) ──
  let pack: PackBuild = PK.tiers.backpack;
  let packBone = B.chest;
  const packBoneOf: number[] = new Array<number>(N_PACK).fill(B.chest);
  const packLocal: Matrix4[] = [];
  for (let k = 0; k < N_PACK; k++) packLocal.push(new Matrix4());
  const ePack = new Euler();
  const qPack = new Quaternion();
  const vPack = new Vector3();
  const sPack = new Vector3();
  /** the canisters' row on the wearer, and its pitch stretched with his width */
  const canAt = new Vector3();
  let canPitch = 0;
  const fit: V3 = [0, 0, 0];
  /** a point on the table's torso, on the wearer's (`onBox`) */
  const onWearer = (bone: number, at: readonly number[], out: Vector3): Vector3 => out.fromArray(onBox(sk, bone, at, fit));
  function fitPack(): void {
    packBone = B[pack.bone] ?? B.chest;
    onWearer(packBone, pack.canister.at, canAt);
    canPitch = pack.canister.pitch * sk.size[packBone * 3] / BONES[pack.bone].geom[0];
    const bevelK = row.build.bevel ?? 1;
    const sa = f32(shapeAttr);
    for (let k = 0; k < N_PACK; k++) {
      const b = pack.boxes[k];
      const at = (I_PACK + k) * 4;
      packBoneOf[k] = b?.bone !== undefined ? (B[b.bone] ?? packBone) : packBone;
      if (!b) { packLocal[k].makeScale(0, 0, 0); sa[at] = sa[at + 1] = sa[at + 2] = sa[at + 3] = 0; continue; }
      onWearer(packBoneOf[k], b.offset, vPack);
      sPack.set(b.size[0] * g, b.size[1] * s, b.size[2] * g);
      if (b.rot) packLocal[k].compose(vPack, qPack.setFromEuler(ePack.set(b.rot[0], b.rot[1], b.rot[2])), sPack);
      else { packLocal[k].makeScale(sPack.x, sPack.y, sPack.z); packLocal[k].setPosition(vPack); }
      sa[at] = b.taper?.[0] ?? 0;
      sa[at + 1] = b.taper?.[1] ?? 0;
      sa[at + 2] = (b.bevel ?? CONFIG.render.character.gearBevel) * s * bevelK;
      sa[at + 3] = 1;
    }
    shapeAttr.needsUpdate = true;
  }
  dress(row);

  const pA = makePose();
  const pB = makePose();
  const pC = makePose();
  const angles: Pose = makePose();
  const mRoot = new Matrix4();
  const mLocal = new Matrix4();
  const mDraw = new Matrix4();
  const mShield = new Matrix4();
  const mInv = new Matrix4();
  const q = new Quaternion();
  const qBase = new Quaternion();
  const q2 = new Quaternion();
  const qTurn = new Quaternion();
  const v = new Vector3();
  const vScale = new Vector3(1, 1, 1);
  const euler = new Euler();
  const handL = new Vector3();
  const handR = new Vector3();
  /** a free hand's reach to a place on the body's own boxes (`reach`), set
   *  each frame and read as the arm is solved, when that box has been placed */
  const reachL: Reach = { bone: -1, x: 0, y: 0, z: 0, out: 0, pole: POLE_HOLD, palm: false, w: 0 };
  const reachR: Reach = { bone: -1, x: 0, y: 0, z: 0, out: 0, pole: POLE_HOLD, palm: false, w: 0 };
  /** the elbow's pole as a reach turns it, and a palm's turn to what it holds */
  const pole = [0, 0, 0];
  const qAim = new Quaternion();
  const aimReachL = new Vector3();
  const aimReachR = new Vector3();
  const rest = new Vector3();
  const reachPt = new Vector3();
  const pushPt = new Vector3();

  // ── state ──
  let time = 0;
  let lastX = NaN;
  let vx = 0;
  let lean = 0;
  let leanVel = 0;
  let phase = 0;
  let moving = 0;
  let set = 1;
  let down = 0;
  let worn = 0;
  let look = 0;
  let pitch = 0;
  let flash = 0;
  let breachFlash = 0;
  let catchT = 99;
  let catchMag = 0;
  let catchU = 0;
  /** the object's own answer (`ShieldBuild.react`): seconds since, how hard,
   *  and where across the bar — a catch's, or a hurt body's on a bar that
   *  hurts, which must not move the bearer as a catch does */
  let reactT = 99;
  let reactMag = 0;
  let reactU = 0;
  /** the last catch's cut: the side it went, and how hard it was swung */
  let cutSide = 0;
  let cutShare = 0;
  /** how much of the ball's light the rim holds where the last catch struck
   *  (at `catchU`), 0..1, and that light */
  let hit = 0;
  const struckBy = new Color();
  /** `color` toward the ball's light for a stretch of rim `dx` from the struck point */
  function struck(dx: number): void {
    if (hit > 0.004) color.lerp(struckBy, hit * P.hit.take * Math.exp(-((dx / P.hit.spread) ** 2)));
  }
  let bashT = 99;
  let glanceT = 99;
  let glanceSide = 1;
  let glanceMag = 0;
  let slumpT = 99;
  let serveT = 99;
  let shoveT = 99;
  let restBlend = 0;
  /** 1 while a ball waits: the free hand holds it up, on the side a sticky catch
   *  landed, the right for a serve */
  let held = 0;
  let heldSide = 1;
  /** the recall: a cleared board calls the ball home to the free hand; it carries
   *  its own gate, since rest gates the hold off (`held * set`) */
  let recall = 0;
  /** the ready bounce on the toes (`Motion.bounce`), and the stepped scan (`Motion.idle`) */
  let bouncePhase = 0;
  let scanT = 0;
  /** a machine's stop-motion clock (`Motion.step` 'tick'), and the cheer's since the board cleared */
  let tickT = 0;
  let cheerT = 99;
  let wasCleared = false;
  let pastMidnight = false;
  let scanIdx = 0;
  /** the dive: seconds since the save, its side, and where the glove met the ball */
  let diveT = 99;
  let diveSide = 1;
  let diveX = 0;
  let driving = false;
  let painted: number | null = null;
  let shieldOverride: PaddleKind | null = null;
  let alone = false;
  let packOnly = false;
  let showcase = false;
  let sitting = false;
  /** last frame's showcase and sitting: the pose is snapped, not eased, across a change */
  let wasShow = false;
  let wasSit = false;
  const zeroM = new Matrix4().makeScale(0, 0, 0);
  const mSwing = new Matrix4();
  const mTmp = new Matrix4();
  const mTmp2 = new Matrix4();
  const qPart = new Quaternion();
  const vPart = new Vector3();
  const sPart = new Vector3();
  const ePart = new Euler();
  let blinkT = 99;
  /** the face: the next blink's countdown, how many there have been (the spread's
   *  seed), and seconds since the last began */
  let blinkIn: number = FC.blink.every[0];
  let blinks = 0;
  let blinkAge = 99;
  const vFace = new Vector3();
  const sFace = new Vector3();
  const qFace = new Quaternion();
  /** the ball the display pose's hands hold, for their palms */
  const ballAt = new Vector3();
  const heldLocal = new Vector3();
  const heldHand = new Vector3();
  const heldWorld = new Vector3();

  function relight(light: SceneLight): void {
    const sky = light.sky;
    if (sky.bodyTint === litTint && sky.bodyGain === litGain) return;
    litTint = sky.bodyTint;
    litGain = sky.bodyGain;
    const c = bodyLight(sky, color);
    for (let i = 0; i < palette.length; i++) palette[i].copy(base[i]).multiply(c);
    for (let i = 0; i < N; i++) { const b = boneBase[i]; if (b) boneLit[i].copy(b).multiply(c); }
  }

  /** FK, with the arms solved onto their targets on the way past the chest,
   *  each elbow toward its pole (`POLE_OUT`, `POLE_HOLD`), and a hand given an
   *  `aim` turned to face it palm first (a ball it holds); each bone's turn off
   *  its rest kept for the welds, and then each shoulder cap given its share of
   *  its arm's turn, since the arms are solved after the caps are passed */
  function compose(
    root: Matrix4, wL: number, wR: number, poleL: readonly number[] = POLE_OUT, poleR: readonly number[] = POLE_OUT,
    aimL: Vector3 | null = null, aimR: Vector3 | null = null,
  ): void {
    let palmL = wL;
    let palmR = wR;
    for (let i = 0; i < N; i++) {
      if (i === B.armL || i === B.armR) {
        mInv.copy(world[B.chest]).invert();
        // a reach overrides what the hand was given, as much as it weighs
        const left = i === B.armL;
        const r = left ? reachL : reachR;
        const hand = left ? handL : handR;
        const base = left ? poleL : poleR;
        for (let a = 0; a < 3; a++) pole[a] = base[a];
        const w = reachOver(sk, world, r, i, hand, left ? wL : wR, pole);
        if (left) palmL = w;
        else palmR = w;
        if (r.w > 0 && r.palm) {
          const at = left ? aimReachL : aimReachR;
          at.set(sk.offset[r.bone * 3], sk.offset[r.bone * 3 + 1], sk.offset[r.bone * 3 + 2]).applyMatrix4(world[r.bone]);
          if (left) aimL = at;
          else aimR = at;
        }
        v.copy(hand).applyMatrix4(mInv);
        if (left) solveArm(angles, sk, B.armL, B.foreArmL, B.handL, v.x, v.y, v.z, -pole[0], pole[1], pole[2], w);
        else solveArm(angles, sk, B.armR, B.foreArmR, B.handR, v.x, v.y, v.z, pole[0], pole[1], pole[2], w);
      }
      q.setFromEuler(euler.set(angles[i * 3], angles[i * 3 + 1], angles[i * 3 + 2], 'YXZ'));
      if (sk.hasRot[i]) {
        qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
        q.premultiply(qBase);
      }
      const p = sk.parent[i];
      v.set(sk.pivot[i * 3], sk.pivot[i * 3 + 1], sk.pivot[i * 3 + 2]);
      // a palm turned to what it holds as far as its arm is solved, so a hold
      // taken up or let go turns the hand and never snaps it
      const aim = i === B.handL ? aimL : i === B.handR ? aimR : null;
      if (aim && p >= 0) {
        palmAt(world[p], v, aim, qAim);
        q.slerp(qAim, i === B.handL ? palmL : palmR);
      }
      if (sk.hasRot[i]) qTurn.copy(qBase).invert().premultiply(q).toArray(localQ, i * 4);
      else q.toArray(localQ, i * 4);
      mLocal.compose(v, q, vScale.set(1, 1, 1));
      world[i].multiplyMatrices(p < 0 ? root : world[p], mLocal);
    }
    for (let k = 0; k < FOLLOWS.length; k++) {
      const i = FOLLOWS[k].bone;
      qTurn.fromArray(localQ, FOLLOWS[k].of * 4);
      q.fromArray(localQ, i * 4).premultiply(qBase.identity().slerp(qTurn, FOLLOW));
      q.toArray(localQ, i * 4);
      v.set(sk.pivot[i * 3], sk.pivot[i * 3 + 1], sk.pivot[i * 3 + 2]);
      mLocal.compose(v, q, vScale.set(1, 1, 1));
      world[i].multiplyMatrices(world[sk.parent[i]], mLocal);
    }
  }

  /** the shield's parts shaped by their finish, written when the row changes:
   *  its edges and surface, never a clump's `grow`, which is the set's
   *  footprint's (a part is drawn the size it is written) */
  function shapeShield(build: ShieldBuild, row: PaddleDef): void {
    const sa = f32(shapeAttr);
    let ci = 0;
    for (const part of build.parts) {
      if (part.lit) continue;
      const k = (I_SHIELD + ci++) * 4;
      const F = FINISH[part.finish ?? build.finish];
      const across = part.cross ? CROSS : part.span !== undefined ? row.w - part.span : part.size[0];
      const thin = Math.min(across, part.cross ? CROSS : part.size[1], part.size[2]);
      sa[k] = part.taper?.[0] ?? 0;
      sa[k + 1] = part.taper?.[1] ?? 0;
      sa[k + 2] = Math.min(F.max, F.rel * thin);
      // an object shades round as cloth or skin and takes none of the character light
      sa[k + 3] = F.surface === 0 ? 0 : F.surface + 2;
    }
    for (; ci < N_PART; ci++) {
      const k = (I_SHIELD + ci) * 4;
      sa[k] = sa[k + 1] = sa[k + 2] = sa[k + 3] = 0;
    }
    shapeAttr.needsUpdate = true;
    shapedBuild = build;
  }

  /** what a catch does to each part, and the flicker on the lit ones (`shieldReact`) */
  const react: PartReact = { dx: 0, dy: 0, dz: 0, ry: 0, rz: 0, sy: 1, sz: 1 };
  const partRot: [number, number, number] = [0, 0, 0];
  let shine = 1;

  /** a box in the shield's frame, turned about its own centre if `rot` says */
  function shieldPart(index: number, mesh: InstancedMesh, at: Vector3, size: Vector3, rot?: readonly [number, number, number]): void {
    if (rot) {
      mDraw.compose(at, qPart.setFromEuler(ePart.set(rot[0], rot[1], rot[2])), size);
    } else {
      mDraw.makeScale(size.x, size.y, size.z);
      mDraw.setPosition(at.x, at.y, at.z);
    }
    mDraw.premultiply(mShield);
    mesh.setMatrixAt(index, mDraw);
  }

  /** secondary motion: a ponytail, a radio, a baton on springs that trail a
   *  side-step, whip past a stop, jump on a catch; a hanging piece rests plumb */
  let clothVx = 0;
  function swingCloth(dt: number, kick: number, bob: number): void {
    if (dt <= 0) return;
    const accel = (vx - clothVx) / Math.max(dt, 1e-3);
    clothVx = vx;
    // his right is the world's +x, so a piece trailing a move right swings to his left: −z
    const side = clamp(-vx * CLOTH.speed - accel * CLOTH.accel, -CLOTH.side, CLOTH.side);
    const fore = clamp(-Math.max(0, kick) * CLOTH.kick + bob * CLOTH.bob, -CLOTH.fore, CLOTH.fore);
    for (let k = 0; k < CLOTH_BONES.length; k++) {
      if (!clothOn[k]) continue;
      swingPiece(angles, cloth, k * 4, B[CLOTH_BONES[k]], clothSwing[k], clothHang[k] === 1, fore, side, dt);
    }
  }

  function update(sim: Sim, alpha: number, dt: number, sceneLight: SceneLight, stateColor: number | null): void {
    time += dt;
    const show = (showcase || sitting) && !alone && !packOnly;
    const snap = show !== wasShow || sitting !== wasSit;
    wasShow = show;
    wasSit = sitting;
    const light = show ? STUDIO_LIGHT : sceneLight;
    relight(light);
    const shieldRow = CONFIG.paddles[shieldOverride ?? sim.paddleKind];
    const p = sim.paddle;
    const w = shieldOverride ? shieldRow.w : p.w;
    const h = p.h;
    // every x in the build rides the live width over the row's own (a perk, a gate opening)
    const build = shieldRow.build;
    const H = build.height;
    const kw = w / shieldRow.w;
    // bare hands: no object, the arms solved to the box's ends, the kit's accent in the jacket
    const hands = build.parts.length === 0;
    const px = lerp(p.px, p.x, alpha);
    group.position.set(wx(px), 0, wz(p.y));
    // turned about the paddle's centre: the face that met the horde meets the lens
    const turned = show || alone;
    group.rotation.y = turned ? Math.PI : 0;

    // the lamps', the balls' and his own light on the whole rig
    lampAt(light.casters, px, p.y, lamp);
    f32(lampAttr.light).fill(lamp.steady * light.steady + lamp.flicker * light.flicker);
    glowAt(light.glows, px, p.y, 0.7, ballGlow);
    // …his own (`render.paddle.hero`), from behind and above as far as it is night,
    // joined to the balls' term
    const heroK = P.hero.gain * light.sky.night;
    const ballK = ballGlow.r + ballGlow.g + ballGlow.b;
    const heroW = (HERO.r + HERO.g + HERO.b) * heroK;
    let hx = ballGlow.dx * ballK + HERO_DIR[0] * heroW;
    let hy = ballGlow.dy * ballK + HERO_DIR[1] * heroW;
    let hh = ballGlow.dh * ballK + HERO_DIR[2] * heroW;
    const hn = Math.sqrt(hx * hx + hy * hy + hh * hh) || 1;
    hx /= hn; hy /= hn; hh /= hn;
    const gr = ballGlow.r + HERO.r * heroK;
    const gg = ballGlow.g + HERO.g * heroK;
    const gb = ballGlow.b + HERO.b * heroK;
    const ld = f32(lampAttr.dir);
    const ga = f32(glowAttr.light);
    const gd = f32(glowAttr.dir);
    for (let i = 0; i < N_CEL; i++) {
      const j = i * 3;
      ld[j] = lamp.dx; ld[j + 1] = lamp.dh; ld[j + 2] = -lamp.dy;
      ga[j] = gr; ga[j + 1] = gg; ga[j + 2] = gb;
      gd[j] = hx; gd[j + 1] = hh; gd[j + 2] = -hy;
    }
    lampAttr.light.needsUpdate = lampAttr.dir.needsUpdate = true;
    glowAttr.light.needsUpdate = glowAttr.dir.needsUpdate = true;

    // ── how it is moving: velocity off the drawn motion, a sprung lean ──
    if (Number.isNaN(lastX)) lastX = px;
    if (dt > 0) vx += ((px - lastX) / dt - vx) * approach(14, dt);
    lastX = px;
    const speed = Math.abs(vx);
    // harder on a heavy row, so a beat of lag reads as the object and not the app
    const leanTarget = clamp(vx * BR.leanPerSpeed * shieldRow.weight, -BR.leanMax, BR.leanMax);
    // under-damped on purpose: a stop rocks back through neutral
    leanVel += (BR.leanOmega * BR.leanOmega * (leanTarget - lean) - 2 * BR.leanZeta * BR.leanOmega * leanVel) * dt;
    lean += leanVel * dt;
    const leanN = lean / BR.leanMax;
    moving += (smoothstep(Math.min(1, speed / 0.35)) - moving) * approach(10, dt);
    // the phase rides distance, capped where feet give out (past that he skids)
    const amp = M.stride.step + M.stride.gain * Math.min(1, speed / 2.5);
    phase += Math.min((speed / (2 * amp * s)) * Math.PI * 2, M.stride.cadenceMax * Math.PI * 2) * dt;

    // ── the board's state decides the stance ──
    const playing = sim.phase === 'ready' || sim.phase === 'playing';
    set += ((playing ? 1 : 0) - set) * approach(3, dt);
    down += ((sim.phase === 'over' ? 1 : 0) - down) * approach(2.5, dt);
    // on show he stands at ease whatever the board is doing
    if (show) set = down = 0;
    restBlend = (1 - set) * (1 - down);
    // a row with no pips has nothing to wear down
    worn += ((sim.maxShield > 0 ? 1 - sim.shield / sim.maxShield : 0) - worn) * approach(2, dt);
    // a waiting ball is held up beside the head, and the serve throws it from there
    const waiting = sim.attachedBall();
    if (waiting) heldSide = waiting.hold < 0 ? -1 : 1;
    recall += ((sim.phase === 'cleared' ? 1 : 0) - recall) * approach(8, dt);
    held += ((waiting || sim.phase === 'cleared' ? 1 : 0) - held) * approach(12, dt);
    if (show) held = waiting && !sitting ? 1 : 0;

    // ── the events' envelopes, each the role's (`Look.motion`) ──
    catchT += dt; reactT += dt; bashT += dt; glanceT += dt; slumpT += dt; serveT += dt; shoveT += dt; diveT += dt; blinkT += dt;
    const kick = ring(catchT, M.ring[0], M.ring[1], M.ring[2]) * catchMag * M.absorb;
    const bash = bashT < 0.12 ? smoothstep(bashT / 0.12) : 1 - smoothstep((bashT - 0.12) / 0.45);
    // a glance comes round and goes; a snap arrives in 40 ms and holds its fix
    const glance = (M.breach === 'snap' ? hold(glanceT, 0.04, 0.7, 0.15) : hold(glanceT, 0.14, 0.45, 0.45)) * glanceMag;
    const slump = M.loss === 'slump' && !MN.stoic ? hold(slumpT, 0.2, 0.5, 0.6) : 0;
    const jolt = M.loss === 'jolt' ? hold(slumpT, 0.03, 0.35, 0.2) : 0;
    // their low hours (`Manner.drowsy`): slower, the head a little down, in play
    const drowsy = MN.drowsy !== null && !show && (MN.drowsy === 'after') === pastMidnight ? 1 : 0;
    // a cleared board: the cheer, from the moment it clears
    const cleared = sim.phase === 'cleared';
    if (cleared && !wasCleared) cheerT = 0;
    wasCleared = cleared;
    cheerT += dt;
    const CH = BR.cheer;
    const cheer = cleared && !show ? hold(cheerT, CH.in, CH.on, CH.out) : 0;
    // on show, between tosses, the role's idle or the person's habit
    const SI = SHOW.idle;
    const idleU = ((time % SHOW.toss.every) - SI.at) / SI.time;
    const idleOn = show && !sitting && idleU > 0 && idleU < 1;
    const idleK = idleOn ? smoothstep(idleU / 0.2) * (1 - smoothstep((idleU - 0.8) / 0.2)) : 0;
    const roleIdle = Math.floor(time / SHOW.toss.every) % 2 === 0;
    const patK = roleIdle && M.show === 'pat' ? idleK : 0;
    const serve = ring(serveT, 0.05, 9, 14) * 0.35;
    const shove = ring(shoveT, 0.06, 8, 12) * 0.5;
    flash *= 1 - approach(P.flashEase, dt);
    hit *= 1 - approach(P.hit.ease, dt);
    breachFlash *= 1 - approach(5, dt);
    const bt = time % BR.regripEvery;
    const regrip = M.idle === 'grip' && bt < 0.7 ? Math.sin((bt / 0.7) * Math.PI) * set * (1 - moving) : 0;

    // ── the dive's clock: `kOut` the stretch, `kDown` to the ground, `kArm` the
    //    glove at the ball, `kPush` the hand pushing up ──
    const D = BR.dive;
    let kOut = 0; let kDown = 0; let kArm = 0; let kPush = 0;
    if (diveT < D.up) {
      const t = diveT;
      const stretch = easeOut(t / D.stretch);
      const landed = smoothstep((t - D.stretch) / (D.land - D.stretch));
      const rising = smoothstep((t - D.hold) / (D.up - D.hold));
      kOut = stretch * (1 - rising);
      kDown = (0.35 * stretch + 0.65 * landed) * (1 - rising);
      const toGround = smoothstep((t - D.land) / 0.1);
      kArm = stretch * (1 - toGround);
      kPush = toGround * (1 - smoothstep((t - (D.up - 0.15)) / 0.15));
    }
    const dive = Math.max(kOut, kDown);

    // ── the pose ──
    const dropA = bracePose(pA, worn, time, M);
    const dropB = show ? showPose(pB, time, M) : restPose(pB, time, M);
    const dropC = downPose(pC, time, M);
    const t = pA;
    for (let k = 0; k < t.length; k++) {
      const m = pB[k] + (pA[k] - pB[k]) * set;
      t[k] = m + (pC[k] - m) * down;
    }
    let drop = (dropB + (dropA - dropB) * set);
    drop += (dropC - drop) * down;
    // the feet in the role's style (`Motion.step`): how high each foot lifts, a
    // keeper's hop on a quick move, a boxer's weave, a scout up on the toes;
    // a heavy body dips deeper (`Manner.weight`)
    const ST = BR.steps;
    const [liftLead, liftTrail] = ST.lift[M.step];
    const stepW = moving * set * (1 - dive);
    let bob = sideStep(t, phase, amp, vx < 0 ? -1 : 1, stepW, liftLead, liftTrail) * MN.weight;
    if (M.step === 'hop') bob += hopPose(t, phase, ST.hop.h, ST.hop.tuck, stepW * smoothstep((speed - ST.hop.from) / (ST.hop.full - ST.hop.from)));
    if (M.step === 'weave') weavePose(t, time, ST.weave.hz, ST.weave.roll, ST.weave.duck, set * (1 - dive) * (0.5 + 0.5 * moving));
    if (M.step === 'cross') bob += toesPose(t, ST.toes * set * (1 - dive));
    drop += skidPose(t, leanN * (1 - dive)) * set;
    if (M.bounce > 0) {
      bouncePhase += Math.PI * 2 * D.bounceHz * dt;
      drop += bouncePose(t, bouncePhase, M.bounce / MN.weight, set * (1 - moving) * (1 - dive) * (1 - restBlend));
    }
    leanPose(t, lean * (0.4 + 0.6 * set) * (1 - dive));
    catchPose(t, Math.max(0, kick) * set, catchU < 0 ? -1 : 1);
    bashPose(t, (bash + shove + serve * 0.4) * set);
    if (M.breach === 'snap') snapPose(t, glanceSide, glance);
    else glancePose(t, glanceSide, glance);
    slumpPose(t, slump);
    joltPose(t, jolt, time);
    carriagePose(t, MN, set);
    if (drowsy) { addX(t, B.head, -0.1 * set); addX(t, B.chest, -0.04 * set); }
    cheerPose(t, M.cheer, Math.min(1, cheerT / (CH.in + CH.on + CH.out)), cheer);
    cheerReach(reachL, M.cheer, cheer, time);
    if (roleIdle) { showIdlePose(t, M.show, idleU, idleK, time); idleReach(reachR, M.show, idleU, idleK); }
    else if (MN.habit) { habitPose(t, MN.habit, idleU, idleK); habitReach(reachR, MN.habit, idleU, idleK); }
    else reachR.w = 0;
    regripPose(t, regrip);
    divePose(t, diveSide, kOut, kDown);

    // the head watches the nearest ball in flight, a held one, else the nearest body;
    // with nothing, a drift or a sensor's scan
    const by = p.y - BR.standOff;
    // with nothing to watch, a drift as wide as they are restless, and a restless
    // one's glance away now and then, held (`Manner.restless`)
    const gk = Math.floor(time * 0.55);
    const glanceAway = MN.restless > 1 && scatter(gk + 17) > 0.55 ? (scatter(gk + 29) * 2 - 1) * 0.6 * (MN.restless - 1) : 0;
    let wantLook = 0.3 * MN.restless * Math.sin(time * 0.4) + glanceAway;
    let wantPitch = 0;
    let best = Infinity;
    let inFlight = false;
    for (const b of sim.balls) {
      if (!b.alive) continue;
      const dx = b.x - px;
      const dy = b.y - by;
      const d2 = dx * dx + dy * dy;
      if (!b.attached) inFlight = true;
      if (d2 >= best) continue;
      best = d2;
      wantLook = -Math.atan2(dx, Math.max(0.05, dy));
      wantPitch = b.attached ? -0.55 : -Math.atan2(1.1, Math.sqrt(d2));
      if (b.attached) { wantLook = hands ? 0 : -0.5 * heldSide; wantPitch = hands ? -0.7 : -0.2; }
    }
    if (M.idle === 'scan' && !inFlight) {
      // the scan steps across the street and back every `scan.every` s
      const SC = BR.scan;
      scanT += dt;
      if (scanT >= SC.every) { scanT -= SC.every; scanIdx = (scanIdx + 1) % (2 * SC.steps - 2); }
      const k = scanIdx < SC.steps ? scanIdx / (SC.steps - 1) : (2 * SC.steps - 2 - scanIdx) / (SC.steps - 1);
      wantLook = SC.arc * (2 * k - 1);
      wantPitch = -0.12;
      best = 0; // nothing else steers the head
    }
    if (best === Infinity) {
      for (let i = 0; i < sim.zombieCount; i++) {
        const z = sim.zombies[i];
        if (!z.alive) continue;
        const dx = z.x - px;
        const dy = z.y - by;
        const d2 = dx * dx + dy * dy;
        if (d2 >= best) continue;
        best = d2;
        wantLook = -Math.atan2(dx, Math.max(0.05, dy));
        wantPitch = -0.35 * Math.atan2(1.1, Math.sqrt(d2));
      }
    }
    const lookTo = clamp(wantLook, -0.9, 0.9) * (1 - glance);
    look += (lookTo - look) * approach(M.look, dt);
    pitch += (clamp(wantPitch, -0.75, 0.1) * (1 - down) - pitch) * approach(M.look, dt);
    // on show the ball goes up now and then from the free hand, and the head follows
    // it; a sitting's hands are empty, so nothing goes up
    const tossU = (time % SHOW.toss.every) / SHOW.toss.time;
    const tossK = show && !sitting && tossU < 1 ? 4 * tossU * (1 - tossU) : 0;
    // on show the head is the lens's: turned, the camera is on his left
    if (show) { look = SHOW.look.yaw; pitch = SHOW.look.pitch + SHOW.look.toss * tossK; }
    lookPose(t, look * (1 - kDown), pitch * (1 - kDown));

    // ── the face: a blink now and then, the irises ahead of the head (on show, on
    //    the lens), the brows up at a ball going up or a breach, knit while braced ──
    blinkIn -= dt;
    blinkAge += dt;
    if (blinkIn <= 0) {
      blinks++;
      blinkAge = 0;
      blinkIn = scatter(blinks) < FC.blink.double ? FC.blink.time * 1.8 : lerp(FC.blink.every[0], FC.blink.every[1], scatter(blinks + 101));
    }
    const shut = !sitting && blinkAge < FC.blink.time ? Math.sin((blinkAge / FC.blink.time) * Math.PI) * FC.blink.shut : 0;
    const gaze = clamp((show ? LENS_YAW - look : FC.lead * (lookTo - look)) / FC.range, -1, 1);
    const brow = show ? tossK : clamp(glance - 0.5 * set * (1 - moving), -1, 1);

    // a heavy body and a drowsy one settle slower; a machine's stop-motion holds
    // the pose and snaps to it `steps.tick` times a second
    let ease = snap ? 1 : approach(M.ease / Math.sqrt(MN.weight) * (1 - 0.25 * drowsy), dt);
    if (M.step === 'tick' && !snap) {
      tickT += dt;
      if (tickT >= 1 / ST.tick) { tickT %= 1 / ST.tick; ease = 1; } else ease = 0;
    }
    // the upper arms eased as turns (`easeTurn`), since the solve writes into
    // `angles`; everything else angle by angle
    for (let k = 0; k < t.length; k++) {
      const b = (k / 3) | 0;
      if (b !== B.armL && b !== B.armR) angles[k] += (t[k] - angles[k]) * ease;
    }
    easeTurn(angles, t, B.armL, ease);
    easeTurn(angles, t, B.armR, ease);
    if (snap) { cloth.fill(0); clothVx = vx; }
    swingCloth(dt, kick, bob);

    // ── the root: behind the shield, turned into a fast strafe, dipping with the
    //    absorb and bash, and thrown down and over by the dive ──
    const standOff = BR.standOff + (SH.rest.standOff - BR.standOff) * restBlend;
    const rootYUp = sk.root + (bob - drop) * s - Math.max(0, kick) * 0.05 - bash * 0.04;
    const rootY = lerp(rootYUp, 0.24 * s, kDown);
    const rootZ = standOff + Math.max(0, kick) * 0.03 - bash * 0.14 - shove * 0.05 + 0.08 * kDown;
    const rootX = diveSide * D.shift * s * kOut;
    q.setFromAxisAngle(UP, -0.5 * lean * set * (1 - dive));
    if (dive > 0) {
      q.multiply(q2.setFromAxisAngle(FWD, -diveSide * 1.15 * kDown));
      q.multiply(q2.setFromAxisAngle(UP, diveSide * 0.45 * kDown));
    }
    mRoot.compose(v.set(rootX, rootY, rootZ), q, vScale.set(1, 1, 1));

    // ── the shield: base at the box's front edge, top leaning back; kicked by a
    //    catch, driven by a bash, dipped by the lean, sagging through a dive ──
    const tilt = (SH.tilt + kick * 0.2 - bash * 0.12) * set + SH.rest.tilt * restBlend + SH.down.tilt * down;
    // a cut follows through: the face turns after the ball, the way it was swung
    const follow = hold(catchT, SH.follow.in, SH.follow.on, SH.follow.out) * cutShare;
    const yawS = -0.15 * catchU * kick * set - cutSide * SH.follow.yaw * follow * set - diveSide * 0.1 * kOut;
    const roll = -0.1 * leanN * set - diveSide * 0.18 * kOut;
    const lift = (regrip * 0.03 - worn * 0.04 + bob * 0.5 + 0.005 * Math.sin(time * 1.35) * M.breathe - 0.06 * kOut) * set;
    const posZ = -h / 2 + (Math.max(-0.35, kick) * SH.kick - (bash + shove * 0.4 + serve * 0.3) * SH.bash) * set;
    q.setFromAxisAngle(UP, yawS).multiply(q2.setFromAxisAngle(RIGHT, tilt)).multiply(q2.setFromAxisAngle(FWD, roll));
    mShield.compose(v.set(0, lift, posZ), q, vScale.set(1, 1, 1));
    if (show) {
      // on show it is planted on its base behind him, as it stands against the horde:
      // square to the lens and back down the lens's line (his left is the lens's
      // side, so behind is his right and back), centred on him from the lens
      const back = SHOW.shield.back;
      q.setFromAxisAngle(UP, LENS_YAW);
      mShield.compose(v.set(rootX + back * Math.sin(LENS_YAW), 0, rootZ + back * Math.cos(LENS_YAW)), q, vScale.set(1, 1, 1));
    }
    // a door swings about its hinge on the sprung lean; the sim's box does not turn,
    // and `max` keeps the free end from drifting a ball off the face
    if (build.swing) {
      const hx = build.swing.hinge * kw;
      mSwing.makeTranslation(hx, 0, 0)
        .multiply(mTmp.makeRotationY(-leanN * build.swing.max * set))
        .multiply(mTmp2.makeTranslation(-hx, 0, 0));
      mShield.multiply(mSwing);
    }

    // the hands: the build's handles on the shield's back; at rest the right on its top
    const hb = SH.thick + 0.06;
    if (hands) {
      // …or, bare, the box's ends, gathered toward the ball by the absorb, in the shield's frame
      const HN = SH.hands;
      const spread = w / 2 - HN.inset;
      const gather = clamp(kick, 0, 1) * HN.gather;
      const cx = catchU * w / 2;
      const apart = CONFIG.ball.r + 0.05;
      handL.set(lerp(-spread, cx - apart, gather), HN.height, HN.z).applyMatrix4(mShield);
      handR.set(lerp(spread, cx + apart, gather), HN.height, HN.z).applyMatrix4(mShield);
    } else {
      handL.set(-build.handles.spread, build.handles.height, hb).applyMatrix4(mShield);
      handR.set(build.handles.spread, build.handles.height, hb).applyMatrix4(mShield);
      rest.set(build.handles.spread * 0.8, H + 0.02, SH.thick / 2 + 0.02).applyMatrix4(mShield);
      handR.lerp(rest, restBlend);
    }
    if (show) {
      // on show the ball rides the free hand, the left (the lens's side), or both
      // bare hands at the chest; every so often it is tossed, the hand following
      const toss = tossK * SHOW.toss.h;
      const follow = toss * SHOW.toss.follow;
      // off his own trunk; a keeper's pat brings it in, the other hand on top
      // (the right is left where it was but for those)
      showHold(sk, hands, patK, follow, Math.abs(Math.sin(time * 13)), heldLocal, handL, handR);
      heldLocal.applyMatrix4(mRoot);
      handL.applyMatrix4(mRoot);
      if (hands || patK > 0) handR.applyMatrix4(mRoot);
      heldLocal.y += toss;
    } else if (hands) {
      // bare hands hold what they catch up over the head in both, clear of it
      const k = held * Math.max(set, recall);
      heldLocal.set(0, SH.hands.hold.y, SH.hands.hold.z).applyMatrix4(mRoot);
      heldHand.copy(heldLocal).add(v.set(-(CONFIG.ball.r + 0.03), -0.06, 0.03));
      handL.lerp(heldHand, k);
      heldHand.copy(heldLocal).add(v.set(CONFIG.ball.r + 0.03, -0.06, 0.03));
      handR.lerp(heldHand, k);
    } else {
      heldLocal.set(SH.hold.x * heldSide, SH.hold.y, SH.hold.z).applyMatrix4(mRoot);
      heldHand.copy(heldLocal).add(v.set(0, -(CONFIG.ball.r + 0.04), 0.02));
      (heldSide > 0 ? handR : handL).lerp(heldHand, held * Math.max(set, recall));
    }
    // the group turns, and the held point with it
    if (turned) heldWorld.set(-heldLocal.x, heldLocal.y, -heldLocal.z).add(group.position);
    else heldWorld.copy(heldLocal).add(group.position);
    // …and through a dive the near hand goes for the ball, then the ground
    if (kArm > 0 || kPush > 0) {
      const near = diveSide > 0 ? handR : handL;
      reachPt.set(diveX, CONFIG.ball.r + 0.05, -h / 2 - 0.02);
      pushPt.set(rootX + diveSide * 0.42 * s, 0.03, rootZ - 0.08);
      near.lerp(reachPt, kArm);
      near.lerp(pushPt, kPush);
    }
    // at rest the right arm keeps its solve for the shield's top; bare, only for the recall
    if (!show) compose(mRoot, set * (1 - down) * (1 - cheer), (hands ? Math.max(set, recall) : 1) * (1 - down));
    // on show the hands carry the ball, palm to it, and a free arm hangs: the
    // shield stands behind him
    else {
      const aim = held > 0 ? ballAt.copy(heldLocal) : null;
      // a bare-handed idle or habit lets go with the right; a keeper's pat
      // takes it over the ball, the elbow out before him and the palm down on it
      const lets = roleIdle ? M.show !== 'pat' : MN.habit !== null;
      const wR = hands ? held * (1 - idleK * (lets ? 1 : 0)) : patK;
      compose(mRoot, held, wR, POLE_HOLD, patK > 0 ? POLE_FRONT : POLE_HOLD, aim, hands || patK > 0 ? aim : null);
    }

    // ── the cel draw: the body, its gear, the pack, the shield's parts ──
    for (let i = 0; i < N; i++) {
      mDraw.multiplyMatrices(world[i], boxLocal[i]);
      boxes.setMatrixAt(i, mDraw);
    }
    weldInto(localQ, f32(weldAttr.up), f32(weldAttr.down), 0);
    weldAttr.up.needsUpdate = true;
    weldAttr.down.needsUpdate = true;
    for (let j = 0; j < N_GEAR; j++) {
      const role = gearRole[j];
      if (role === 0) {
        mDraw.multiplyMatrices(world[gearBone[j]], gearLocal[j]);
      } else {
        // a face part off its rest: shut by the blink, an iris across its eye, a brow
        // raised or knit with its inner end down
        vFace.copy(gearPos[j]);
        sFace.copy(gearSize[j]);
        qFace.copy(gearRot[j]);
        if (role !== FACE.brow) sFace.y *= 1 - shut;
        // the lens's side is his −x, the way a positive look turns
        if (role === FACE.iris) vFace.x -= gaze * gearTravel[j];
        if (role === FACE.brow) {
          vFace.y += brow * FC.brow.lift * s;
          qFace.premultiply(q2.setFromAxisAngle(FWD, gearSide[j] * FC.brow.knit * Math.max(0, -brow)));
        }
        mTmp.compose(vFace, qFace, sFace);
        mDraw.multiplyMatrices(world[gearBone[j]], mTmp);
      }
      if (glowSlot[j] >= 0) {
        lights.setMatrixAt(I_GLOW + glowSlot[j], alone || packOnly ? zeroM : mDraw);
        boxes.setMatrixAt(N + j, zeroM);
      } else boxes.setMatrixAt(N + j, mDraw);
    }
    for (let i = glowUsed; i < N_GLOW; i++) lights.setMatrixAt(I_GLOW + i, zeroM);
    for (let k = 0; k < N_PACK; k++) {
      mDraw.multiplyMatrices(world[packBoneOf[k]], packLocal[k]);
      boxes.setMatrixAt(I_PACK + k, mDraw);
    }
    // a spanning part is the live width less its margin; each part answers the
    // catch as its object would, and wears as the pips go
    const capW = SH.cap.w;
    if (build !== shapedBuild) shapeShield(build, shieldRow);
    const lost = show || alone || sim.maxShield <= 0 ? 0 : 1 - sim.shield / sim.maxShield;
    const cx = reactU * w / 2;
    shine = shieldShine(build.react, reactMag, reactT);
    let ci = 0;
    let li = 0;
    let pi = 0;
    for (const part of build.parts) {
      const slot = part.lit ? I_LITPART + li++ : I_SHIELD + ci++;
      const mesh = part.lit ? lights : boxes;
      if ((part.whole !== undefined && lost >= part.whole) || (part.worn !== undefined && lost < part.worn)) {
        mesh.setMatrixAt(slot, zeroM);
        pi++;
        continue;
      }
      let pw = part.span !== undefined ? Math.max(0.05, w - part.span) : part.tile ? part.size[0] * kw : part.size[0];
      let ph = part.size[1];
      let rz = part.rot?.[2] ?? 0;
      if (part.cross) {
        // a scissor link: its bay rides the live width, so the lattice flattens as it opens
        const bay = part.size[0] * kw;
        pw = Math.hypot(bay, part.size[1]);
        ph = CROSS;
        rz = part.cross * Math.atan2(part.size[1], bay);
      }
      const x = part.at[0] * kw;
      shieldReact(build.react, (part.flex ?? 1) * reactMag, reactT, pi++, x - pw / 2, x + pw / 2, cx, react);
      const sy = ph * react.sy;
      const rx = part.rot?.[0] ?? 0;
      const ry = (part.rot?.[1] ?? 0) + react.ry;
      rz += react.rz;
      partRot[0] = rx; partRot[1] = ry; partRot[2] = rz;
      shieldPart(
        slot, mesh,
        vPart.set(x + react.dx, part.at[1] + react.dy - (ph - sy) / 2, part.at[2] + react.dz),
        sPart.set(pw, sy, part.size[2] * react.sz),
        rx || ry || rz ? partRot : undefined,
      );
    }
    for (; ci < N_PART; ci++) boxes.setMatrixAt(I_SHIELD + ci, zeroM);
    for (; li < N_LITPART; li++) lights.setMatrixAt(I_LITPART + li, zeroM);
    // the shield alone: body, gear, canisters and visor off
    if (alone) {
      for (let i = 0; i < I_SHIELD; i++) boxes.setMatrixAt(i, zeroM);
    }
    // the pack alone: body, gear and the shield's parts off, and what lies on his
    // front with them (the harness down his chest), or it hangs in the air
    if (packOnly) {
      for (let i = 0; i < I_PACK; i++) boxes.setMatrixAt(i, zeroM);
      for (let i = I_SHIELD; i < N_CEL; i++) boxes.setMatrixAt(i, zeroM);
      for (let k = 0; k < pack.boxes.length; k++) if (pack.boxes[k].offset[2] < 0) boxes.setMatrixAt(I_PACK + k, zeroM);
    }
    boxes.instanceMatrix.needsUpdate = true;

    // ── the lit draw ──
    // The rim in as many segments as the run may hold pips, in two spans either side
    // of what the head covers from this camera (`rim.headGap`), odd left and even
    // right from the outside in, so every loss is on show.
    const n = hands ? 0 : Math.max(1, sim.maxShield);
    const usable = w - 2 * capW - 2 * SH.rim.gap;
    const span = Math.max(0.1, (usable - SH.rim.headGap) / 2);
    const rimY = H + SH.rim.height / 2 - 0.005;
    const lamps = build.rim === 'lamps';
    for (let i = 0; i < N_SEG; i++) {
      if (i >= n) { lights.setMatrixAt(i, zeroM); continue; }
      const left = i % 2 === 0;
      const k = left ? i / 2 : (i - 1) / 2;
      const count = left ? Math.ceil(n / 2) : Math.floor(n / 2);
      const segW = (span - (count - 1) * SH.rim.gap) / count;
      const x = usable / 2 - segW / 2 - k * (segW + SH.rim.gap);
      segX[i] = left ? -x : x;
      if (lamps) shieldPart(i, lights, vPart.set(left ? -x : x, H + SH.lamp.h / 2, SH.thick / 2), sPart.set(SH.lamp.w, SH.lamp.h, SH.lamp.d));
      else shieldPart(i, lights, vPart.set(left ? -x : x, rimY, SH.thick / 2), sPart.set(segW, SH.rim.height, SH.rim.depth));
    }
    if (lamps || hands) lights.setMatrixAt(I_BRIDGE, zeroM);
    else shieldPart(I_BRIDGE, lights, vPart.set(0, rimY, SH.thick / 2), sPart.set(SH.rim.headGap - SH.rim.gap, SH.rim.height, SH.rim.depth));
    // the canisters ride the pack's outward face, and need a pack
    for (let i = 0; i < N_NOTCH; i++) {
      if (alone || packOnly || pack === NO_PACK) { lights.setMatrixAt(I_CAN + i, zeroM); continue; }
      mDraw.makeScale(CANISTER.size[0] * g, CANISTER.size[1] * s, CANISTER.size[2] * g);
      mDraw.setPosition(canAt.x + (i - (N_NOTCH - 1) / 2) * canPitch, canAt.y, canAt.z);
      mDraw.premultiply(world[packBone]);
      lights.setMatrixAt(I_CAN + i, mDraw);
    }
    // the caps stand the object's full height, and light for an active's charges
    if (build.caps) {
      shieldPart(I_CAP, lights, vPart.set(-(w / 2 - capW / 2), H / 2, SH.thick / 2), sPart.set(capW, H + 0.01, SH.thick + 0.01));
      shieldPart(I_CAP + 1, lights, vPart.set(w / 2 - capW / 2, H / 2, SH.thick / 2), sPart.set(capW, H + 0.01, SH.thick + 0.01));
    } else {
      lights.setMatrixAt(I_CAP, zeroM);
      lights.setMatrixAt(I_CAP + 1, zeroM);
    }
    for (let i = 0; i < 2; i++) {
      const eye = i === 0 ? B.eyeL : B.eyeR;
      if (row.visor && !alone && !packOnly) {
        mDraw.copy(boxLocal[eye]);
        mDraw.elements[0] *= 1.06; mDraw.elements[5] *= 1.12; mDraw.elements[10] *= 1.6;
        mDraw.multiplyMatrices(world[eye], mDraw);
        lights.setMatrixAt(I_VISOR + i, mDraw);
      } else {
        lights.setMatrixAt(I_VISOR + i, mDraw.makeScale(0, 0, 0));
      }
    }
    // no shield (a sitting, the pack alone): the cel boxes are the last block, so the
    // count drops it; the lit parts are not contiguous (canisters, visor stay): rim,
    // bridge and caps are zeroed
    boxes.count = sitting || packOnly ? I_SHIELD : N_CEL;
    if (sitting || packOnly) {
      for (let i = 0; i < N_SEG; i++) lights.setMatrixAt(i, zeroM);
      lights.setMatrixAt(I_BRIDGE, zeroM);
      lights.setMatrixAt(I_CAP, zeroM);
      lights.setMatrixAt(I_CAP + 1, zeroM);
      for (let i = 0; i < N_LITPART; i++) lights.setMatrixAt(I_LITPART + i, zeroM);
    }
    lights.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot <= -2) color.set(row.eyes);
      else if (boneBase[i]) color.copy(boneLit[i]);
      else if (slot === -1) color.set(sk.fixed[i]);
      else color.copy(palette[slot] ?? palette[0]);
      boxes.setColorAt(i, color);
    }
    for (let j = 0; j < N_GEAR; j++) {
      const c = row.gear[j]?.color ?? 0;
      if (c === 'row') {
        // the kit's one accent is the shield's; bare-handed, the jacket's
        if (hands) color.copy(palette[SLOT.top]);
        else color.set(painted ?? shieldRow.body);
      } else if (c === 'skin') color.copy(palette[SLOT.skin]);
      else if (c === 'eyes') color.set(row.eyes);
      else color.set(c);
      boxes.setColorAt(N + j, color);
    }
    for (let k = 0; k < N_PACK; k++) {
      const c = pack.boxes[k]?.color;
      boxes.setColorAt(I_PACK + k, color.set(c === undefined ? PK.cloth : c === 'trim' ? PK.trim : c));
    }
    // the build's parts: body, rim, the dark structure, or a paint of their own
    const frameC = build.frame ?? SH.frame;
    ci = 0;
    li = 0;
    for (const part of build.parts) {
      const c = part.colour === 'body' ? painted ?? shieldRow.body : part.colour === 'edge' ? shieldRow.edge : part.colour === 'frame' ? frameC : part.colour;
      if (part.lit) lights.setColorAt(I_LITPART + li++, color.set(c).multiplyScalar((part.colour === 'edge' ? SH.rim.glow : 1) * shine));
      else boxes.setColorAt(I_SHIELD + ci++, color.set(c));
    }
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;

    // the rim: toward the drop state, flared by a catch, breathing while a ball
    // waits; a spent pip dark, a breach flashing them all
    color.set(shieldRow.edge);
    if (stateColor !== null) color.lerp(tmp.set(stateColor), P.stateMix);
    let glow = SH.rim.glow * (1 + P.flash * flash);
    if (sim.attachedBall()) glow *= 1 + 0.12 * Math.sin(time * 3);
    const lit = litRim.copy(color).multiplyScalar(glow);
    // lit by the ball where it struck (the segments' own x, as laid out above)
    const at = catchU * w / 2;
    for (let i = 0; i < N_SEG; i++) {
      color.copy(i < sim.shield ? lit : tmp.set(SH.rim.off));
      if (breachFlash > 0) color.lerp(tmp.set(0xffffff), breachFlash * 0.8);
      if (i < n) struck(segX[i] - at);
      lights.setColorAt(i, color);
    }
    // …and the bridge, the same strip, dimmer, while any pip stands
    color.copy(sim.shield > 0 ? tmp.copy(lit).multiplyScalar(0.45) : tmp.set(SH.rim.off));
    struck(-at);
    lights.setColorAt(I_BRIDGE, color);
    for (let i = 0; i < N_NOTCH; i++) lights.setColorAt(I_CAN + i, color.set(i < sim.mods.blast ? BR.canister.lit : BR.canister.dark));
    for (let i = 0; i < 2; i++) {
      if (shieldRow.active) color.set(i < sim.active.charges ? shieldRow.edge : SH.cap.dark).multiplyScalar(i < sim.active.charges ? SH.rim.glow : 1);
      else color.set(frameC);
      lights.setColorAt(I_CAP + i, color);
    }
    // the visor: lit for the unit, dim for the thumb, dark on an overrun, a blink on a
    // lost ball; on show (the hero, a sitting) whatever the board under the screen did
    if (row.visor) {
      const blink = blinkT < 0.14 ? 1 : 0;
      // a machine's self-test on show flickers it
      const selfTest = roleIdle && M.show === 'diagnose' && idleK > 0.3 && Math.floor(time * 12) % 3 === 0;
      if (!show && (sim.phase === 'over' || blink)) color.set(0x000000);
      else color.set(driving && !selfTest ? row.visor.lit : row.visor.dim);
      lights.setColorAt(I_VISOR, color);
      lights.setColorAt(I_VISOR + 1, color);
    }
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;

    shadowAt(light.casters, px, by, row.build.height, light.sky.lamps, cast);
    const r = 0.36;
    const half = (cast.len + r) / 2;
    shadow.position.set(cast.dx * half + rootX, 0.008, rootZ - cast.dy * half);
    shadow.rotation.set(0, Math.atan2(cast.dy, cast.dx), 0);
    shadow.scale.set(half + r * 0.5, 1, r * 0.85);
    shadowMat.opacity = cast.alpha;
    shadow.visible = cast.alpha > 0.005 && !alone && !packOnly;
  }

  function consume(sim: Sim): void {
    const p = sim.paddle;
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'paddle': {
          // the absorb scales with the ball's pace; a dive's own catch is the dive's
          if (diveT < 0.05) break;
          const v = Math.hypot(e.nx, e.ny);
          // …scaled by how much the object gives (`ShieldBuild.give`)
          catchMag = (v > 0 ? 0.55 + 0.45 * Math.min(1, v / sim.ball.cap) : 0.8) * (CONFIG.paddles[sim.paddleKind].build.give ?? 1);
          catchU = e.value;
          catchT = 0;
          reactT = 0;
          reactMag = catchMag;
          reactU = catchU;
          cutShare = 0;
          flash = 1;
          hit = v > 0 ? 0.6 + 0.4 * Math.min(1, v / sim.ball.cap) : 0.6;
          struckBy.set(CONFIG.balls[sim.balls[e.id].kind].glow);
          break;
        }
        case 'cut':
          cutSide = e.nx;
          cutShare = e.value;
          break;
        case 'dive':
          diveT = 0;
          diveSide = e.nx < 0 ? -1 : 1;
          diveX = e.x - p.x;
          catchT = 99;
          flash = 1;
          break;
        case 'catch': flash = 1; break;
        case 'pulse': case 'bash': bashT = 0; break;
        case 'launch': serveT = 0; break;
        case 'breach':
          glanceSide = e.x < p.x ? -1 : 1;
          glanceMag = e.value > 0 ? 1 : 1.35;
          glanceT = 0;
          breachFlash = 1;
          if (e.value === 0) slumpT = 0;
          break;
        case 'lifeLost': slumpT = 0; blinkT = 0; break;
        case 'hit':
          // a body hurt leaning on the bar is the only damage sent straight up the lane from it;
          // a bar that hurts it judders there and flashes its lamps
          if (e.nx === 0 && e.ny === 1 && Math.abs(e.x - p.x) < p.w / 2 + 0.7 && e.y < p.y + 1.2) {
            shoveT = 0;
            if (p.contact > 0 && reactT > 0.15) {
              reactT = 0;
              reactMag = 0.5;
              reactU = clamp((e.x - p.x) / (p.w / 2), -1, 1);
              flash = Math.max(flash, 0.7);
            }
          }
          break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    shine: () => shine,
    held(out) {
      out.copy(heldWorld);
      return held;
    },
    /** a board opens on a bearer standing neutral: the smoothed state goes with the
     *  timers, or the last board's ending (a sag, the Keeper's bounce) carries over */
    reset() {
      flash = breachFlash = 0;
      catchT = reactT = bashT = glanceT = slumpT = serveT = shoveT = diveT = blinkT = 99;
      // the first blink is a spread away, never on the board's first frame
      blinkIn = FC.blink.every[0];
      blinks = 0;
      blinkAge = 99;
      catchMag = catchU = reactMag = reactU = glanceMag = cutShare = hit = 0;
      lean = leanVel = vx = 0;
      held = 0;
      recall = 0;
      lastX = NaN;
      scanT = 0;
      scanIdx = 0;
      time = 0;
      phase = bouncePhase = 0;
      moving = down = worn = look = pitch = restBlend = 0;
      // the cloth hangs still and forgets the last board's pace, or the first frame whips
      cloth.fill(0);
      clothVx = 0;
      set = 1;
    },
    chrome(on) { group.visible = on; },
    wear(def) { if (def !== row) dress(def); },
    paint(body) { painted = body; },
    shield(kind) { shieldOverride = kind; },
    drive(unit) { driving = unit; },
    hour(after) { pastMidnight = after; },
    // turned in `update`, about the paddle's centre: the face that met the horde meets the lens
    alone(on) { alone = on; },
    showcase(on) { showcase = on; },
    sit(on) { sitting = on; },
    pack(kind) {
      const next = kind === null ? NO_PACK : PK.tiers[kind];
      if (next === pack) return;
      pack = next;
      fitPack();
    },
    packOnly(on) { packOnly = on; },
    demo(what, side) {
      if (what !== 'dive') return;
      diveT = 0;
      diveSide = side < 0 ? -1 : 1;
      diveX = diveSide * (CONFIG.paddles.cordon.w / 2 + 0.35);
      catchT = 99;
    },
  };
}
