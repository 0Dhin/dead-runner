// THE PADDLE IS A SHIELD-BEARER. What the sim calls a paddle — a box `w` wide
// at `paddle.y` that the ball rebounds off and the horde leans on — is drawn
// as a survivor braced behind a riot shield that IS that box's front face.
// The bearer is a prim body on the horde's own bone table (`body.ts`), posed
// by `bearer.ts` and drawn in one cel draw call with the shield; the lit
// parts (the rim, the canisters, the caps, a machine's visor) are a second,
// unlit one.
//
// WHO THE BEARER IS is a row (`CONFIG.survivors`, 2026-09-18): the rig is
// built at the widest row's capacity and DRESSED by `wear` — the row's
// build compiles the skeleton, its morph reshapes bones (the Keeper's
// gloves, the Relief's piston legs), its gear hangs boxes on named bones
// (a helmet, a cap, a crest, rams and plates), its palette and its own bone
// colours are relit by the hour, and its motion table picks every envelope
// below: a keeper bounces on her toes and dives; a machine shuffles on a
// short quick stride, does not breathe, snaps its head at a breach and
// scans the street between serves. THE DIVE is
// the one event with a choreography of its own (`bearer.dive`): the root
// thrown toward the ball and rolled to the ground, the near arm solved to
// the catch point, the shield sagging one-handed, then the push-up and the
// scramble back. THE VISOR (`SurvivorDef.visor`) is the Relief's one
// readout: lit while the unit drives, dim while the thumb does, dark on an
// overrun, a blink on a lost ball.
//
// THE PADDLE IS STILL THE HUD (docs/screens/hud.md), and the readouts moved with it:
//
//   · the SHIELD PIPS are the shield's own top rim, split into as many lit
//     segments as the run may hold — a breach puts one out. The name was
//     always going to land here: the thing that soaks a breach is the shield.
//   · the BLAST CHARGES are canisters on the worn pack (`PackBuild.canister`),
//     which the camera looks straight down onto, cream while held.
//   · an ACTIVE's charges are the shield's two side frames, lit in the row's
//     edge colour while a charge is held (the bar's end caps, as before).
//   · a DROP STATE is the hue the lit rim takes — the same colour the ball's
//     glow takes, so the two readouts agree.
//   · and the BODY carries the shield's state too: a bearer with no pips
//     left sags behind a shield held low (`bracePose`'s `worn`).
//
// A row (`CONFIG.paddles`) brings the shield's colour, the rim's, the box's
// proportions — and, since 2026-09-22, its BUILD: the object it is, as a kit
// of boxes in the shield's own frame (`PaddleDef.build`, laid out every
// frame below at the live width), with the pips as a strip or a row of
// lamps, the caps the object's full height or none at all, and a part that
// is lit going into the lights draw. Never a different kind of effect, the
// rule the balls keep. The shield's body is the cel material under the
// hour's light, never emissive; the bearer's palette is lit by the hour the
// way the horde's is. The BALL TEST (`npm run shots`) reads the brightest
// pixel of the whole rig, to the tallest build's height, against the
// ball's, at 22:00 and at noon, for every shield row and every survivor.
//
// Nothing here writes to the sim. The bearer's feet are wherever the
// paddle is: at a walking pace it side-steps on a distance-driven phase, and
// past what feet can do it skids, and the lean says so.

import {
  BoxGeometry, Color, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { CONFIG, type PaddleKind, type PackKind, type SurvivorDef, type SurvivorMotion } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { approach, clamp, lerp, smoothstep } from '../math.ts';
import { B, BONE_COUNT, BONE_NAMES, SLOT, SLOTS, boxMatrix, compileSkeleton, shapeInto, type Skeleton, type Slot } from './body.ts';
import { bodyLight } from './bodylight.ts';
import {
  CANISTER, bashPose, bouncePose, bracePose, catchPose, divePose, downPose, glancePose, leanPose, regripPose,
  restPose, sideStep, skidPose, slumpPose, snapPose, solveArm,
} from './bearer.ts';
import { glowAttribute, lampAttribute, makeCelMaterial } from './cel.ts';
import { lookPose, makePose, swingPiece, type Pose } from './gait.ts';
import { shapeAttribute, shapedBoxGeometry, shapedDepthMaterial } from './shapebox.ts';
import { type Glow, type Lamp, type SceneLight, type Shadow, glowAt, lampAt, shadowAt } from './set/light.ts';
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
const N = BONE_COUNT;
const ROWS = Object.values(CONFIG.survivors);
/** the kit's capacity: the widest row's gear — a row with less leaves the
 *  rest zeroed, so the draw count never changes with who is wearing it */
const N_GEAR = Math.max(...ROWS.map((r) => r.gear.length));
// THE SHIELD IS A BUILD (`PaddleDef.build`, 2026-09-22): a kit of boxes in
// the shield's own frame, the gear rule on the object — so the cel draw is
// the body's bones, its gear, then the biggest build's worth of parts, and
// a row with fewer leaves the rest zeroed. A part marked `lit` goes in the
// lights draw instead, after everything the rig already lights.
const SHIELDS = Object.values(CONFIG.paddles);
const N_PART = Math.max(...SHIELDS.map((r) => r.build.parts.filter((p) => !p.lit).length));
const N_LITPART = Math.max(0, ...SHIELDS.map((r) => r.build.parts.filter((p) => p.lit).length));
// THE PACK (`render.paddle.packs`, 2026-09-24): the biggest tier's worth of
// boxes, hung on a bone the way the gear is, BEFORE the shield's parts —
// the bare bearer (`bare`, the studio's) keeps his pack the way he keeps
// his kit, and the count cut at `I_SHIELD` says so
const PK = P.packs;
type PackBuild = (typeof PK.tiers)[PackKind];
const N_PACK = Math.max(...Object.values(PK.tiers).map((t) => t.boxes.length));
/** no pack at all (`pack(null)`): nothing to draw, and the canisters, which
 *  ride a pack, are not drawn either */
const NO_PACK: PackBuild = { bone: 'chest', boxes: [], canister: PK.tiers.backpack.canister };
const I_PACK = N + N_GEAR;
const I_SHIELD = I_PACK + N_PACK;
const N_CEL = I_SHIELD + N_PART;
// the lit draw: the rim's segments, the canisters, the caps, the rim's
// bridge behind the head, a machine's visor over its two eye boxes, and
// the build's own lit parts
const N_SEG = CONFIG.breach.shieldMax;
const N_NOTCH = CONFIG.drops.blastMax;
const I_CAN = N_SEG;
const I_CAP = N_SEG + N_NOTCH;
const I_BRIDGE = I_CAP + 2;
const I_VISOR = I_BRIDGE + 1;
const I_LITPART = I_VISOR + 2;
const N_LIGHT = I_LITPART + N_LITPART;

/** the bones a row may swing, in the order the rig's springs hold them */
const CLOTH_BONES = ['hair', 'strap', 'tail'] as const;
const CLOTH = CONFIG.render.cloth.bearer;
/** a survivor's boots: the table's old boot colour, which no row restates */
const BOOTS = 0x3a4046;

const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const FWD = new Vector3(0, 0, 1);

export interface PaddleRig {
  /** per frame. `stateColor` is the drop state the ball's glow is showing,
   *  or null — the rim takes the same one */
  update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void;
  /** once per sim step: catches, bashes, breaches, losses and dives become motion */
  consume(sim: Sim): void;
  /** WHERE A WAITING BALL IS DRAWN: the world point in the bearer's hand,
   *  and how far the hand has it (0 in flight, 1 held). The ball rig blends
   *  its drawn position to this, because the sim's own spot is behind the
   *  bearer from this camera (`render.paddle.shield.hold`). */
  held(out: Vector3): number;
  reset(): void;
  chrome(on: boolean): void;
  /** WHO STANDS HERE: the survivor row (`CONFIG.survivors`) — its build,
   *  kit, cloth and motion. The hour relights the cloth on the next frame. */
  wear(def: SurvivorDef): void;
  /** THE SHIELD'S PAINT (2026-09-24, `CONFIG.wardrobe`): its body in the
   *  colour the player chose, or the row's own; the rim never moves */
  paint(body: number | null): void;
  /** THE SHIELD DRAWN, if not the sim's (2026-09-24): the live hero shows a
   *  survivor's OWN shield, which is not the board's while another row is
   *  out — the row's own width, no perks; null draws the sim's */
  shield(kind: PaddleKind | null): void;
  /** WHO IS DRIVING, for a row with a visor: the unit (lit) or the thumb
   *  (dim). Rows without one ignore it. */
  drive(unit: boolean): void;
  /** THE STUDIO'S, and nothing in the game turns it on: draw the bearer
   *  WITHOUT the shield — the person a survivor row is, rather than the
   *  same Cordon three times. See `update` for why a portrait needs it. */
  bare(on: boolean): void;
  /** THE STUDIO'S OTHER HALF (2026-09-22): the shield WITHOUT the bearer,
   *  and turned to face the lens — a shield row is the object, and the
   *  lens stands where the horde does, so the portrait is the face the
   *  horde sees. Never on in the game. */
  alone(on: boolean): void;
  /** the harness's way to see an event without the sim producing one: a
   *  dive to `side` (±1), from a standing brace */
  demo(what: 'dive', side: number): void;
  /** THE PACK ON HIS BACK (2026-09-24, `render.paddle.packs`): which tier
   *  of `CONFIG.stash.packs` is drawn, the canisters riding it — or NONE,
   *  which is the studio's (a survivor's portrait is the person; the pack
   *  has a portrait of its own), and takes the canisters with it, since
   *  they ride the pack */
  pack(kind: PackKind | null): void;
  /** THE STUDIO'S THIRD MODE (2026-09-24): the PACK without the bearer —
   *  its boxes alone, on the bones the posed rig would hang them from, no
   *  body, no gear, no shield, no canisters, no shadow. Unturned: the lens
   *  stands where the game's camera does and already sees a pack's back.
   *  Never on in the game. */
  packOnly(on: boolean): void;
}

/** a sharp attack then a damped ring-down, so a recoil comes back through
 *  neutral and settles — the shield bounces off the body it hit */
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

/** explosive: fast off the mark, easing into place — a dive's stretch */
const easeOut = (u: number): number => { const k = clamp(u, 0, 1); return 1 - (1 - k) * (1 - k) * (1 - k); };

export function createPaddleRig(stage: Stage): PaddleRig {
  const { scene, wx, wz } = stage;
  const group = new Group();
  scene.add(group);

  // ── the meshes ──
  // THE SHAPED BOX (`shapebox.ts`, 2026-09-23): the body's bones and its gear
  // taper and bevel per instance and take the character light; the shield's
  // own parts are shape 0 — an object, square-edged and lit like the street
  const geo = shapedBoxGeometry();
  const lampAttr = lampAttribute(geo, N_CEL);
  const glowAttr = glowAttribute(geo, N_CEL);
  const shapeAttr = shapeAttribute(geo, N_CEL);
  const boxes = new InstancedMesh(geo, makeCelMaterial({ character: true }), N_CEL);
  boxes.frustumCulled = false;
  boxes.castShadow = boxes.receiveShadow = true;
  boxes.customDepthMaterial = shapedDepthMaterial();
  boxes.name = 'paddle';
  group.add(boxes);
  const lights = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff }), N_LIGHT);
  lights.frustumCulled = false;
  // NAMED because the studio states a shot BY MESH NAME (`studio/studio.ts`),
  // and a survivor's portrait needs both of this rig's meshes: the body and
  // the shield are `paddle`, but the lit rim, the canisters, the caps and a
  // machine's VISOR are here — and the visor is the Relief's whole tell
  lights.name = 'paddleLights';
  group.add(lights);
  const color = new Color();
  const tmp = new Color();
  boxes.setColorAt(0, color.set(0xffffff));
  lights.setColorAt(0, color.set(0xffffff));
  // the lamps' shadow under the bearer's feet, the horde's own sprite
  const shadowGeo = new PlaneGeometry(2, 2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = shadowMaterial(shadowSprite(), null, 1) as MeshBasicMaterial;
  const shadow = new Mesh(shadowGeo, shadowMat);
  shadow.renderOrder = LAYER.shadow;
  group.add(shadow);

  // ── the body: WHOEVER IS WEARING IT. The first row dresses the rig until
  //    `wear` says otherwise, so a harness with no night still has a bearer ──
  let row: SurvivorDef = ROWS[0];
  let M: SurvivorMotion = row.motion;
  let sk: Skeleton = compileSkeleton(row.build.height, row.build.girth, row.morph, row.build.bevel ?? 1);
  let s = sk.scale;
  let g = s * row.build.girth;
  const boxLocal: Matrix4[] = [];
  for (let i = 0; i < N; i++) boxLocal.push(new Matrix4());
  const gearLocal: Matrix4[] = [];
  const gearBone: number[] = [];
  for (let j = 0; j < N_GEAR; j++) { gearLocal.push(new Matrix4()); gearBone.push(0); }
  const world: Matrix4[] = [];
  for (let i = 0; i < N; i++) world.push(new Matrix4());
  /** the slot colours (`body.ts` `SLOTS`) as the row states them, and as
   *  the hour lights them: jacket, trousers and gloves mapped onto the
   *  horde's names, the skin the row's own */
  const base = SLOTS.map(() => new Color());
  const palette = base.map((c) => c.clone());
  /** the cloth springs (`gait.ts` `swingPiece`), four numbers a bone, and
   *  each bone's whether the row swings it, how freely and whether it hangs */
  const cloth = new Float32Array(CLOTH_BONES.length * 4);
  const clothOn = new Uint8Array(CLOTH_BONES.length);
  const clothSwing = new Float32Array(CLOTH_BONES.length);
  const clothHang = new Uint8Array(CLOTH_BONES.length);
  /** a bone with a colour of its own (`morph.color`): a face, a sock —
   *  relit with the palette, never a raw paint */
  const boneBase: (Color | null)[] = [];
  const boneLit: Color[] = [];
  for (let i = 0; i < N; i++) { boneBase.push(null); boneLit.push(new Color()); }
  let litTint = -1;
  let litGain = -1;
  const lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  const ballGlow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  const cast: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };

  /** dress the rig in a row: skeleton, kit, cloth, motion */
  function dress(def: SurvivorDef): void {
    row = def;
    M = def.motion;
    sk = compileSkeleton(def.build.height, def.build.girth, def.morph, def.build.bevel ?? 1);
    s = sk.scale;
    g = s * def.build.girth;
    for (let i = 0; i < N; i++) {
      boxMatrix(sk, i, boxLocal[i]);
    }
    for (let j = 0; j < N_GEAR; j++) {
      const d = def.gear[j];
      // THE PACK'S PLACE: a row's own box on the chest's back (the Sentry's
      // pack and bedroll, the Keeper's pack, the Relief's rack) is left
      // out, because the pack is the rig's now (`packs`) and stands there
      if (!d || B[d.bone] === undefined || (d.bone === 'chest' && d.offset[2] >= PK.back)) { gearLocal[j].makeScale(0, 0, 0); gearBone[j] = 0; continue; }
      gearBone[j] = B[d.bone];
      gearLocal[j].makeScale(d.size[0] * g, d.size[1] * s, d.size[2] * g);
      gearLocal[j].setPosition(d.offset[0] * g, d.offset[1] * s, d.offset[2] * g);
    }
    // the horde's slot names on a survivor's jacket, trousers and gloves —
    // annotated, so a slot added to `SLOTS` is a slot a survivor has to say
    const [jacket, trousers, gloves] = def.palette;
    const slots: Record<Slot, number> = {
      skin: def.skin ?? jacket, top: jacket, arm: jacket, bottom: trousers, shin: trousers,
      sleeve: gloves, hand: gloves, shoes: BOOTS, hair: jacket, accent: jacket, coat: jacket,
    };
    SLOTS.forEach((slot, i) => base[i].set(slots[slot]));
    for (let i = 0; i < N; i++) {
      const c = def.morph?.[BONE_NAMES[i]]?.color;
      boneBase[i] = c === undefined ? null : new Color(c);
    }
    // THE SHAPE: the bones off the compiled skeleton (skin where the row has
    // a skin and the bone shows it), the gear soft-edged, the shield's parts
    // an object
    const bevelK = def.build.bevel ?? 1;
    const sa = f32(shapeAttr);
    sa.fill(0);
    for (let i = 0; i < N; i++) shapeInto(sk, i, def.skin !== undefined && sk.slot[i] === SLOT.skin ? 2 : 1, sa, i);
    for (let j = 0; j < N_GEAR; j++) {
      const d = def.gear[j];
      const k = (N + j) * 4;
      if (!d) continue;
      sa[k] = d.taper?.[0] ?? 0;
      sa[k + 1] = d.taper?.[1] ?? 0;
      sa[k + 2] = (d.bevel ?? CONFIG.render.character.gearBevel) * s * bevelK;
      sa[k + 3] = 1;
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
  // ── THE PACK: one build a tier (`render.paddle.packs`), its boxes laid
  //    out in their bones' frames at the row's scale, soft-edged like the
  //    gear. A box may name a bone of its own (a strap over the shoulders,
  //    a belt round the waist); the rest hang on the build's, and so do the
  //    canisters ──
  let pack: PackBuild = PK.tiers.backpack;
  let packBone = B.chest;
  const packBoneOf: number[] = new Array<number>(N_PACK).fill(B.chest);
  const packLocal: Matrix4[] = [];
  for (let k = 0; k < N_PACK; k++) packLocal.push(new Matrix4());
  const ePack = new Euler();
  const qPack = new Quaternion();
  const vPack = new Vector3();
  const sPack = new Vector3();
  function fitPack(): void {
    packBone = B[pack.bone] ?? B.chest;
    const bevelK = row.build.bevel ?? 1;
    const sa = f32(shapeAttr);
    for (let k = 0; k < N_PACK; k++) {
      const b = pack.boxes[k];
      const at = (I_PACK + k) * 4;
      packBoneOf[k] = b?.bone !== undefined ? (B[b.bone] ?? packBone) : packBone;
      if (!b) { packLocal[k].makeScale(0, 0, 0); sa[at] = sa[at + 1] = sa[at + 2] = sa[at + 3] = 0; continue; }
      vPack.set(b.offset[0] * g, b.offset[1] * s, b.offset[2] * g);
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

  // scratch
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
  const v = new Vector3();
  const vScale = new Vector3(1, 1, 1);
  const euler = new Euler();
  const handL = new Vector3();
  const handR = new Vector3();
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
  let bashT = 99;
  let glanceT = 99;
  let glanceSide = 1;
  let glanceMag = 0;
  let slumpT = 99;
  let serveT = 99;
  let shoveT = 99;
  let restBlend = 0;
  /** 1 while a ball waits on the box: the free hand holds it up (`SH.hold`),
   *  on the side a Net catch landed on, the right for a serve */
  let held = 0;
  let heldSide = 1;
  /** THE RECALL (`render.ceremony`): a cleared board calls the ball home —
   *  the free hand comes up to take it while the bearer stands down, and
   *  the ball rig glides the ball onto it (`ball.ts`). Rest normally gates
   *  the hold pose off (`held * set`), so the recall carries its own gate. */
  let recall = 0;
  /** the keeper's bob on her toes, and the machine's stepped scan */
  let bouncePhase = 0;
  let scanT = 0;
  let scanIdx = 0;
  /** THE DIVE: seconds since the save, which end it went past, and where
   *  the glove met the ball, in the group's frame */
  let diveT = 99;
  let diveSide = 1;
  let diveX = 0;
  /** the visor: whether the unit is driving, and a blink on a lost ball */
  let driving = false;
  /** THE STUDIO'S: draw the bearer without the shield (`bare`, below), or
   *  the shield without the bearer (`alone`) */
  let bare = false;
  /** the shield's body in the colour the player chose (`paint`), or the row's */
  let painted: number | null = null;
  let shieldOverride: PaddleKind | null = null;
  let alone = false;
  /** …or the pack without either (`packOnly`) */
  let packOnly = false;
  const zeroM = new Matrix4().makeScale(0, 0, 0);
  const mSwing = new Matrix4();
  const mTmp = new Matrix4();
  const mTmp2 = new Matrix4();
  const qPart = new Quaternion();
  const vPart = new Vector3();
  const sPart = new Vector3();
  const ePart = new Euler();
  let blinkT = 99;
  const heldLocal = new Vector3();
  const heldHand = new Vector3();
  const heldWorld = new Vector3();

  /** the bearer's palette in the hour's light — the horde's rule, so the
   *  two are the same world (`Puppets.light`) */
  function relight(light: SceneLight): void {
    const sky = light.sky;
    if (sky.bodyTint === litTint && sky.bodyGain === litGain) return;
    litTint = sky.bodyTint;
    litGain = sky.bodyGain;
    // the horde's own light (`bodylight.ts`) — the bearer is in the same world
    const c = bodyLight(sky, color);
    for (let i = 0; i < palette.length; i++) palette[i].copy(base[i]).multiply(c);
    for (let i = 0; i < N; i++) { const b = boneBase[i]; if (b) boneLit[i].copy(b).multiply(c); }
  }

  /** FK, with the arms solved onto their targets on the way past the chest */
  function compose(root: Matrix4, wL: number, wR: number): void {
    for (let i = 0; i < N; i++) {
      if (i === B.armL || i === B.armR) {
        // the target, in the chest's frame — where the shoulder pivot lives
        mInv.copy(world[B.chest]).invert();
        if (i === B.armL) {
          v.copy(handL).applyMatrix4(mInv);
          solveArm(angles, sk, B.armL, B.foreArmL, B.handL, v.x, v.y, v.z, -1, -0.45, -0.1, wL);
        } else {
          v.copy(handR).applyMatrix4(mInv);
          solveArm(angles, sk, B.armR, B.foreArmR, B.handR, v.x, v.y, v.z, 1, -0.45, -0.1, wR);
        }
      }
      q.setFromEuler(euler.set(angles[i * 3], angles[i * 3 + 1], angles[i * 3 + 2], 'YXZ'));
      if (sk.hasRot[i]) {
        qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
        q.premultiply(qBase);
      }
      const p = sk.parent[i];
      v.set(sk.pivot[i * 3], sk.pivot[i * 3 + 1], sk.pivot[i * 3 + 2]);
      mLocal.compose(v, q, vScale.set(1, 1, 1));
      world[i].multiplyMatrices(p < 0 ? root : world[p], mLocal);
    }
  }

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

  /** SECONDARY MOTION (`gait.ts` `swingPiece`): a ponytail, a radio, a
   *  baton, an antenna on springs driven by how the bearer moves — they
   *  trail a side-step and whip past when it stops (the drawn velocity,
   *  `vx`, and its change), jump on a catch and ride the step's bob. A
   *  piece that hangs rests plumb; one that stands on its base only whips. */
  let clothVx = 0;
  function swingCloth(dt: number, kick: number, bob: number): void {
    if (dt <= 0) return;
    // the side-to-side drive: trailing the motion, harder on a change of it
    const accel = (vx - clothVx) / Math.max(dt, 1e-3);
    clothVx = vx;
    // the bearer faces up the lane, so his right is the world's +x, and a
    // piece trailing a move to the right swings to his LEFT: −z
    const side = clamp(-vx * CLOTH.speed - accel * CLOTH.accel, -CLOTH.side, CLOTH.side);
    const fore = clamp(-Math.max(0, kick) * CLOTH.kick + bob * CLOTH.bob, -CLOTH.fore, CLOTH.fore);
    for (let k = 0; k < CLOTH_BONES.length; k++) {
      if (!clothOn[k]) continue;
      swingPiece(angles, cloth, k * 4, B[CLOTH_BONES[k]], clothSwing[k], clothHang[k] === 1, fore, side, dt);
    }
  }

  function update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void {
    time += dt;
    relight(light);
    const shieldRow = CONFIG.paddles[shieldOverride ?? sim.paddleKind];
    const p = sim.paddle;
    const w = shieldOverride ? shieldRow.w : p.w;
    const h = p.h;
    // the row's build, its height, and the live width over the row's own
    // (a perk, a gate opening): every x in the build rides it
    const build = shieldRow.build;
    const H = build.height;
    const kw = w / shieldRow.w;
    // BARE HANDS (2026-09-24): a row with no object in its build is caught
    // by the hands — nothing drawn on the box, no rim, no bridge, no caps,
    // the arms solved to its ends (`SH.hands`), the helmet in the row's own
    // jacket rather than a shield's colour
    const hands = build.parts.length === 0;
    const px = lerp(p.px, p.x, alpha);
    group.position.set(wx(px), 0, wz(p.y));

    // the lamps' light on the whole rig, sampled where it stands
    lampAt(light.casters, px, p.y, lamp);
    f32(lampAttr.light).fill(lamp.steady * light.steady + lamp.flicker * light.flicker);
    // …and a ball's, when one is passing or waiting on the box
    glowAt(light.glows, px, p.y, 0.7, ballGlow);
    // …and HIS OWN (`render.paddle.hero`), from behind and above, as far as
    // it is night — joined to the balls' term, the direction weighted by
    // how much of each there is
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
    // …harder on a heavy row (`PaddleDef.weight`): it moves slower and
    // leans more for it, which is what makes a beat of lag read as the
    // object and not the app
    const leanTarget = clamp(vx * BR.leanPerSpeed * shieldRow.weight, -BR.leanMax, BR.leanMax);
    // under-damped on purpose: a stop rocks back through neutral, which is
    // what a body does when its feet catch up with it — and what a heavy
    // base does on its tracks
    leanVel += (BR.leanOmega * BR.leanOmega * (leanTarget - lean) - 2 * BR.leanZeta * BR.leanOmega * leanVel) * dt;
    lean += leanVel * dt;
    const leanN = lean / BR.leanMax;
    moving += (smoothstep(Math.min(1, speed / 0.35)) - moving) * approach(10, dt);
    // the step widens with pace; the phase rides distance, capped where
    // feet give out — past that the bearer skids and the lean is the read.
    // The stride is the row's: a servo's is short and quick
    const amp = M.stride.step + M.stride.gain * Math.min(1, speed / 2.5);
    phase += Math.min((speed / (2 * amp * s)) * Math.PI * 2, M.stride.cadenceMax * Math.PI * 2) * dt;

    // ── what state the board is in decides the stance ──
    const playing = sim.phase === 'ready' || sim.phase === 'playing';
    set += ((playing ? 1 : 0) - set) * approach(3, dt);
    down += ((sim.phase === 'over' ? 1 : 0) - down) * approach(2.5, dt);
    restBlend = (1 - set) * (1 - down);
    // (a row with no pips has nothing to wear down — he never sags for it)
    worn += ((sim.maxShield > 0 ? 1 - sim.shield / sim.maxShield : 0) - worn) * approach(2, dt);
    // A BALL WAITING: the free hand holds it up beside the helmet (`SH.hold`
    // has the geometry), and the serve throws it from there
    const waiting = sim.attachedBall();
    if (waiting) heldSide = waiting.hold < 0 ? -1 : 1;
    recall += ((sim.phase === 'cleared' ? 1 : 0) - recall) * approach(8, dt);
    held += ((waiting || sim.phase === 'cleared' ? 1 : 0) - held) * approach(12, dt);

    // ── the events' envelopes, each the row's ──
    catchT += dt; bashT += dt; glanceT += dt; slumpT += dt; serveT += dt; shoveT += dt; diveT += dt; blinkT += dt;
    const kick = ring(catchT, M.ring[0], M.ring[1], M.ring[2]) * catchMag * M.absorb;
    const bash = bashT < 0.12 ? smoothstep(bashT / 0.12) : 1 - smoothstep((bashT - 0.12) / 0.45);
    // a glance comes round and goes; a snap is there in forty milliseconds
    // and holds its fix
    const glance = (M.breach === 'snap' ? hold(glanceT, 0.04, 0.7, 0.15) : hold(glanceT, 0.14, 0.45, 0.45)) * glanceMag;
    const slump = M.loss === 'slump' ? hold(slumpT, 0.2, 0.5, 0.6) : 0;
    const serve = ring(serveT, 0.05, 9, 14) * 0.35;
    const shove = ring(shoveT, 0.06, 8, 12) * 0.5;
    flash *= 1 - approach(P.flashEase, dt);
    breachFlash *= 1 - approach(5, dt);
    // the idle break: a re-grip every so often, only while braced and still
    const bt = time % BR.regripEvery;
    const regrip = M.idle === 'grip' && bt < 0.7 ? Math.sin((bt / 0.7) * Math.PI) * set * (1 - moving) : 0;

    // ── THE DIVE's clock (`bearer.dive`): the stretch to the ball, the
    //    landing, the lie, the push-up and the scramble back. `kOut` is the
    //    stretch, `kDown` the body to the ground, `kArm` the glove at the
    //    ball, `kPush` the hand on the ground under the shoulder ──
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
    const dropB = restPose(pB, time, M);
    const dropC = downPose(pC, time, M);
    const t = pA;
    for (let k = 0; k < t.length; k++) {
      const m = pB[k] + (pA[k] - pB[k]) * set;
      t[k] = m + (pC[k] - m) * down;
    }
    let drop = (dropB + (dropA - dropB) * set);
    drop += (dropC - drop) * down;
    const bob = sideStep(t, phase, amp, vx < 0 ? -1 : 1, moving * set * (1 - dive));
    drop += skidPose(t, leanN * (1 - dive)) * set;
    // the ready bounce: on the toes while set and still, never mid-dive
    if (M.bounce > 0) {
      bouncePhase += Math.PI * 2 * D.bounceHz * dt;
      drop += bouncePose(t, bouncePhase, M.bounce, set * (1 - moving) * (1 - dive) * (1 - restBlend));
    }
    leanPose(t, lean * (0.4 + 0.6 * set) * (1 - dive));
    catchPose(t, Math.max(0, kick) * set, catchU < 0 ? -1 : 1);
    bashPose(t, (bash + shove + serve * 0.4) * set);
    if (M.breach === 'snap') snapPose(t, glanceSide, glance);
    else glancePose(t, glanceSide, glance);
    slumpPose(t, slump);
    regripPose(t, regrip);
    divePose(t, diveSide, kOut, kDown);

    // THE HEAD WATCHES THE BALL. The nearest one in flight; a held one on the
    // shield; with none, the nearest body — and with nothing at all, a scan:
    // a person's slow drift, or a sensor's stepped sweep of the street
    const by = p.y - BR.standOff;
    let wantLook = 0.3 * Math.sin(time * 0.4);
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
      // a held ball is beside the helmet, in the hand: glance at it there
      if (b.attached) { wantLook = hands ? 0 : -0.5 * heldSide; wantPitch = hands ? -0.7 : -0.2; }
    }
    if (M.idle === 'scan' && !inFlight) {
      // THE SCAN: the mast steps through fixes across the street and back,
      // one every `scan.every` seconds — a sensor sweeping, not a head
      // wandering. It holds a served ball the moment there is one.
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
    look += (clamp(wantLook, -0.9, 0.9) * (1 - glance) - look) * approach(M.look, dt);
    pitch += (clamp(wantPitch, -0.75, 0.1) * (1 - down) - pitch) * approach(M.look, dt);
    lookPose(t, look * (1 - kDown), pitch * (1 - kDown));

    for (let k = 0; k < t.length; k++) angles[k] += (t[k] - angles[k]) * approach(M.ease, dt);
    swingCloth(dt, kick, bob);

    // ── the root: on the road behind the shield, turned a little into a
    //    fast strafe, dipping with the absorb and the bash — and THROWN by
    //    the dive: toward the ball by `shift`, down to the ground, rolled
    //    onto its side and twisted a little chest-down ──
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

    // ── the shield: its base at the box's front edge, its top leaning back
    //    toward the bearer; kicked back by a catch (the hit end most),
    //    driven forward by a bash, dipped at the leading end by the lean —
    //    and SAGGING one-handed through a dive: the released end dips and
    //    swings back toward the body ──
    const tilt = (SH.tilt + kick * 0.2 - bash * 0.12) * set + SH.rest.tilt * restBlend + SH.down.tilt * down;
    const yawS = -0.15 * catchU * kick * set - diveSide * 0.1 * kOut;
    const roll = -0.1 * leanN * set - diveSide * 0.18 * kOut;
    const lift = (regrip * 0.03 - worn * 0.04 + bob * 0.5 + 0.005 * Math.sin(time * 1.35) * M.breathe - 0.06 * kOut) * set;
    const posZ = -h / 2 + (Math.max(-0.35, kick) * SH.kick - (bash + shove * 0.4 + serve * 0.3) * SH.bash) * set;
    q.setFromAxisAngle(UP, yawS).multiply(q2.setFromAxisAngle(RIGHT, tilt)).multiply(q2.setFromAxisAngle(FWD, roll));
    mShield.compose(v.set(0, lift, posZ), q, vScale.set(1, 1, 1));
    // A DOOR SWINGS (`ShieldBuild.swing`): about its hinge, the free edge
    // trailing the move on the bearer's own sprung lean, so it rocks back
    // through neutral as he stops. The sim's box does not turn; `max` is
    // small enough that the free end never drifts a ball off the face
    if (build.swing) {
      const hx = build.swing.hinge * kw;
      mSwing.makeTranslation(hx, 0, 0)
        .multiply(mTmp.makeRotationY(-leanN * build.swing.max * set))
        .multiply(mTmp2.makeTranslation(-hx, 0, 0));
      mShield.multiply(mSwing);
    }

    // where the hands go: the handles on the shield's back — the BUILD's
    // (a door is held lower than a riot shield) — and at rest, the right
    // hand on its top
    const hb = SH.thick + 0.06;
    if (hands) {
      // …OR THE BOX'S ENDS, palms out, a little in from them and riding the
      // live width; a catch gathers both toward where the ball struck, a
      // ball's width apart, by the absorb — the two-handed catch. The frame
      // is still the shield's, so the kick and the bash move the hands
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
    // …and while a ball waits, the near hand comes off its handle and cups
    // the ball from below, beside the helmet — the ball rig draws the ball
    // where `held` says
    if (hands) {
      // BOTH HANDS ON IT (2026-09-24): bare hands HOLD what they catch (the
      // row is sticky, the Net's rule) and bring it up over the head in both
      // — the throw-in — where this camera sees it clear of the helmet
      const k = held * Math.max(set, recall);
      heldLocal.set(0, SH.hands.hold.y, SH.hands.hold.z).applyMatrix4(mRoot);
      heldWorld.copy(heldLocal).add(group.position);
      heldHand.copy(heldLocal).add(v.set(-(CONFIG.ball.r + 0.03), -0.06, 0.03));
      handL.lerp(heldHand, k);
      heldHand.copy(heldLocal).add(v.set(CONFIG.ball.r + 0.03, -0.06, 0.03));
      handR.lerp(heldHand, k);
    } else {
      heldLocal.set(SH.hold.x * heldSide, SH.hold.y, SH.hold.z).applyMatrix4(mRoot);
      heldWorld.copy(heldLocal).add(group.position);
      heldHand.copy(heldLocal).add(v.set(0, -(CONFIG.ball.r + 0.04), 0.02));
      (heldSide > 0 ? handR : handL).lerp(heldHand, held * Math.max(set, recall));
    }
    // …and through a dive the NEAR hand leaves its handle for the ball —
    // the glove where the glove met it, at the shield's front plane — then
    // for the ground under the shoulder, to push up on
    if (kArm > 0 || kPush > 0) {
      const near = diveSide > 0 ? handR : handL;
      reachPt.set(diveX, CONFIG.ball.r + 0.05, -h / 2 - 0.02);
      pushPt.set(rootX + diveSide * 0.42 * s, 0.03, rootZ - 0.08);
      near.lerp(reachPt, kArm);
      near.lerp(pushPt, kPush);
    }
    // the right arm keeps its solve at rest for the hand on the shield's
    // top; with no shield both arms take the rest pose, and the right
    // comes up for the recall alone
    compose(mRoot, set * (1 - down), (hands ? Math.max(set, recall) : 1) * (1 - down));

    // ── write the cel draw: the body, its gear, the shield's parts ──
    for (let i = 0; i < N; i++) {
      mDraw.multiplyMatrices(world[i], boxLocal[i]);
      boxes.setMatrixAt(i, mDraw);
    }
    for (let j = 0; j < N_GEAR; j++) {
      mDraw.multiplyMatrices(world[gearBone[j]], gearLocal[j]);
      boxes.setMatrixAt(N + j, mDraw);
    }
    for (let k = 0; k < N_PACK; k++) {
      mDraw.multiplyMatrices(world[packBoneOf[k]], packLocal[k]);
      boxes.setMatrixAt(I_PACK + k, mDraw);
    }
    // THE BUILD'S PARTS, each stated at the row's own width: every x rides
    // the live width over the row's (a perk widens the whole object, and
    // keeps its proportions), and a part that spans is drawn as the live
    // width less its margin. The rest of the capacity is zeroed.
    const capW = SH.cap.w;
    let ci = 0;
    let li = 0;
    for (const part of build.parts) {
      const pw = part.span !== undefined ? Math.max(0.05, w - part.span) : part.size[0];
      if (part.lit) shieldPart(I_LITPART + li++, lights, vPart.set(part.at[0] * kw, part.at[1], part.at[2]), sPart.set(pw, part.size[1], part.size[2]), part.rot);
      else shieldPart(I_SHIELD + ci++, boxes, vPart.set(part.at[0] * kw, part.at[1], part.at[2]), sPart.set(pw, part.size[1], part.size[2]), part.rot);
    }
    for (; ci < N_PART; ci++) boxes.setMatrixAt(I_SHIELD + ci, zeroM);
    for (; li < N_LITPART; li++) lights.setMatrixAt(I_LITPART + li, zeroM);
    // THE SHIELD ALONE (the studio's): the body, its gear, its canisters
    // and its visor off; the shield's own parts and lights stay
    if (alone) {
      for (let i = 0; i < I_SHIELD; i++) boxes.setMatrixAt(i, zeroM);
    }
    // THE PACK ALONE (the studio's): the body and its gear off, the pack's
    // boxes kept where the posed bones hang them, the shield's parts off
    if (packOnly) {
      for (let i = 0; i < I_PACK; i++) boxes.setMatrixAt(i, zeroM);
      for (let i = I_SHIELD; i < N_CEL; i++) boxes.setMatrixAt(i, zeroM);
    }
    boxes.instanceMatrix.needsUpdate = true;

    // ── and the lit draw ──
    // the rim, in as many segments as the run may hold pips — IN TWO SPANS,
    // either side of the stretch the bearer's own head and shoulders cover
    // from this camera (`rim.headGap`), because a pip behind the helmet is a
    // pip nobody can count. Odd pips go left, even go right, filled from the
    // outside in, so every loss is on show. Laid out every frame because the
    // width is the board's and the count the run's.
    // …AND THE PIPS ARE THE BUILD'S: a strip along the top, or a row of
    // LAMPS, one a segment, sitting on it (`ShieldBuild.rim`)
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
      if (lamps) shieldPart(i, lights, vPart.set(left ? -x : x, H + SH.lamp.h / 2, SH.thick / 2), sPart.set(SH.lamp.w, SH.lamp.h, SH.lamp.d));
      else shieldPart(i, lights, vPart.set(left ? -x : x, rimY, SH.thick / 2), sPart.set(segW, SH.rim.height, SH.rim.depth));
    }
    if (lamps || hands) lights.setMatrixAt(I_BRIDGE, zeroM);
    else shieldPart(I_BRIDGE, lights, vPart.set(0, rimY, SH.thick / 2), sPart.set(SH.rim.headGap - SH.rim.gap, SH.rim.height, SH.rim.depth));
    // the canisters ride the PACK's outward face, at its pitch — and with
    // no pack there is nothing for them to ride
    const can = pack.canister;
    for (let i = 0; i < N_NOTCH; i++) {
      if (alone || packOnly || pack === NO_PACK) { lights.setMatrixAt(I_CAN + i, zeroM); continue; }
      mDraw.makeScale(CANISTER.size[0] * g, CANISTER.size[1] * s, CANISTER.size[2] * g);
      mDraw.setPosition((can.at[0] + (i - (N_NOTCH - 1) / 2) * can.pitch) * g, can.at[1] * s, can.at[2] * g);
      mDraw.premultiply(world[packBone]);
      lights.setMatrixAt(I_CAN + i, mDraw);
    }
    // the caps stand the object's full height: a door's window pillars, a
    // barrier's posts — and light for an active's charges
    if (build.caps) {
      shieldPart(I_CAP, lights, vPart.set(-(w / 2 - capW / 2), H / 2, SH.thick / 2), sPart.set(capW, H + 0.01, SH.thick + 0.01));
      shieldPart(I_CAP + 1, lights, vPart.set(w / 2 - capW / 2, H / 2, SH.thick / 2), sPart.set(capW, H + 0.01, SH.thick + 0.01));
    } else {
      lights.setMatrixAt(I_CAP, zeroM);
      lights.setMatrixAt(I_CAP + 1, zeroM);
    }
    // THE VISOR: a lit box over each eye box, a shade bigger so it stands
    // proud of whichever face the eye is on, on a row that has one; zeroed
    // on one that does not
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
    // A BARE BEARER — the shield's own boxes off, and nothing else touched.
    // It exists for the studio's portrait of the PERSON (`src/studio/`): the
    // shield is 2.2 wide against a frame 1.9 across, so it cannot fit the
    // box the horde is photographed in without shrinking every body in the
    // collection — and it is the same Cordon on all three rows, which is
    // noise in a picture whose whole job is telling three survivors apart.
    // The cel boxes are the LAST block, so the draw count says it; the lit
    // parts are not contiguous (the canisters ride the pack and the
    // visor the head, and both stay), so the rim, its bridge and the caps
    // are zeroed the way an unheld pip already is. Never on in the game.
    boxes.count = bare || packOnly ? I_SHIELD : N_CEL;
    if (bare || packOnly) {
      for (let i = 0; i < N_SEG; i++) lights.setMatrixAt(i, zeroM);
      lights.setMatrixAt(I_BRIDGE, zeroM);
      lights.setMatrixAt(I_CAP, zeroM);
      lights.setMatrixAt(I_CAP + 1, zeroM);
      for (let i = 0; i < N_LITPART; i++) lights.setMatrixAt(I_LITPART + i, zeroM);
    }
    lights.instanceMatrix.needsUpdate = true;

    // ── colours ──
    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot === -2) color.set(row.eyes);
      else if (boneBase[i]) color.copy(boneLit[i]);
      else if (slot === -1) color.set(sk.fixed[i]);
      else color.copy(palette[slot] ?? palette[0]);
      boxes.setColorAt(i, color);
    }
    for (let j = 0; j < N_GEAR; j++) {
      const c = row.gear[j]?.color ?? 0;
      if (c === 'row') {
        // the kit's one accent is the shield's; with none, the jacket's
        if (hands) color.copy(palette[SLOT.top]);
        else color.set(painted ?? shieldRow.body);
      } else color.set(c);
      boxes.setColorAt(N + j, color);
    }
    for (let k = 0; k < N_PACK; k++) {
      const c = pack.boxes[k]?.color;
      boxes.setColorAt(I_PACK + k, color.set(c === undefined ? PK.cloth : c === 'trim' ? PK.trim : c));
    }
    // the build's parts: the row's body, its rim colour, the dark structure
    // (the row's own if it has one), or a paint of the part's own
    const frameC = build.frame ?? SH.frame;
    ci = 0;
    li = 0;
    for (const part of build.parts) {
      const c = part.colour === 'body' ? painted ?? shieldRow.body : part.colour === 'edge' ? shieldRow.edge : part.colour === 'frame' ? frameC : part.colour;
      if (part.lit) lights.setColorAt(I_LITPART + li++, color.set(c).multiplyScalar(part.colour === 'edge' ? SH.rim.glow : 1));
      else boxes.setColorAt(I_SHIELD + ci++, color.set(c));
    }
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;

    // the rim: the row's colour pulled toward the drop state, flared by a
    // catch, breathing while a ball waits on it — on the segments still
    // standing; a spent one stays, dark. A breach flashes the lot white.
    color.set(shieldRow.edge);
    if (stateColor !== null) color.lerp(tmp.set(stateColor), P.stateMix);
    let glow = SH.rim.glow * (1 + P.flash * flash);
    if (sim.attachedBall()) glow *= 1 + 0.12 * Math.sin(time * 3);
    const lit = tmp.copy(color).multiplyScalar(glow);
    for (let i = 0; i < N_SEG; i++) {
      color.copy(i < sim.shield ? lit : tmp.set(SH.rim.off));
      if (breachFlash > 0) color.lerp(tmp.set(0xffffff), breachFlash * 0.8);
      lights.setColorAt(i, color);
    }
    // …and the bridge between the spans: the strip is one strip, so it takes
    // the lit colour, at a fraction, while any pip stands
    lights.setColorAt(I_BRIDGE, sim.shield > 0 ? color.copy(lit).multiplyScalar(0.45) : color.set(SH.rim.off));
    for (let i = 0; i < N_NOTCH; i++) lights.setColorAt(I_CAN + i, color.set(i < sim.mods.blast ? BR.canister.lit : BR.canister.dark));
    for (let i = 0; i < 2; i++) {
      if (shieldRow.active) color.set(i < sim.active.charges ? shieldRow.edge : SH.cap.dark).multiplyScalar(i < sim.active.charges ? SH.rim.glow : 1);
      else color.set(frameC);
      lights.setColorAt(I_CAP + i, color);
    }
    // the visor says who is in control: lit for the unit, dim for the
    // thumb, dark on an overrun — and a blink when a ball is lost, the
    // machine's one flinch
    if (row.visor) {
      const blink = blinkT < 0.14 ? 1 : 0;
      if (sim.phase === 'over' || blink) color.set(0x000000);
      else color.set(driving ? row.visor.lit : row.visor.dim);
      lights.setColorAt(I_VISOR, color);
      lights.setColorAt(I_VISOR + 1, color);
    }
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;

    // ── the lamps' shadow at its feet, the horde's own maths ──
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
          // the absorb scales with the ball's pace; the hit end leads. A
          // dive's own catch is the dive's: it has a body of its own
          if (diveT < 0.05) break;
          const v = Math.hypot(e.nx, e.ny);
          // …scaled by how much the OBJECT gives (`ShieldBuild.give`): a
          // mattress sinks under the ball, a rail barely moves
          catchMag = (v > 0 ? 0.55 + 0.45 * Math.min(1, v / sim.ball.cap) : 0.8) * (CONFIG.paddles[sim.paddleKind].build.give ?? 1);
          catchU = e.value;
          catchT = 0;
          flash = 1;
          break;
        }
        case 'dive':
          diveT = 0;
          diveSide = e.nx < 0 ? -1 : 1;
          diveX = e.x - p.x;
          catchT = 99;
          flash = 1;
          break;
        case 'catch': flash = 1; break;
        case 'pulse': bashT = 0; break;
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
          // a body hurt by leaning on the bar: the damage travels straight
          // up the lane from the bar, and only that path sends it that way
          if (e.nx === 0 && e.ny === 1 && Math.abs(e.x - p.x) < p.w / 2 + 0.7 && e.y < p.y + 1.2) shoveT = 0;
          break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    held(out) {
      out.copy(heldWorld);
      return held;
    },
    /** A BOARD OPENS ON A BEARER STANDING NEUTRAL, which means the SMOOTHED
     *  state goes as well as the event timers — everything below is either a
     *  clock or a value eased toward a target every frame, and each one was
     *  carrying the last board's ending into the next board's first frames.
     *  `worn` is the one a player could have seen: it tracks a shield with no
     *  pips left, so a fresh board after a spent one opened with the bearer
     *  sagging until it eased back up.
     *
     *  The STUDIO is what found it. `bouncePhase` is the Keeper's bounce and
     *  nothing cleared it, so her portrait drifted by half a percent of its
     *  pixels with every sitter shot before her — invisible in a rally, and a
     *  file that changed on every run of `npm run studio`. */
    reset() {
      flash = breachFlash = 0;
      catchT = bashT = glanceT = slumpT = serveT = shoveT = diveT = blinkT = 99;
      catchMag = catchU = glanceMag = 0;
      lean = leanVel = vx = 0;
      held = 0;
      recall = 0;
      lastX = NaN;
      scanT = 0;
      scanIdx = 0;
      time = 0;
      phase = bouncePhase = 0;
      moving = down = worn = look = pitch = restBlend = 0;
      // the cloth hangs still on a fresh board, and its drive forgets the
      // last board's pace, or the first frame is a whip out of nowhere
      cloth.fill(0);
      clothVx = 0;
      set = 1;
    },
    chrome(on) { group.visible = on; },
    wear(def) { if (def !== row) dress(def); },
    paint(body) { painted = body; },
    shield(kind) { shieldOverride = kind; },
    drive(unit) { driving = unit; },
    bare(on) { bare = on; },
    // turned about the paddle's own centre: the face that met the horde now
    // meets the lens, which stands at the near end like the game's camera
    alone(on) { alone = on; group.rotation.y = on ? Math.PI : 0; },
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
