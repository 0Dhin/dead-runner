// THE PRIM BODY — a 32-bone humanoid, first ported from the dead kit's
// `packages/body/src/view.ts` (the user's own game; approval to carry the
// table over was given 2026-09-13) and RESHAPED for this camera on
// 2026-09-23 — the character pass, after Breath of the Wild.
//
// The count is 32 (the `back` bone, 2026-09-24) and everything downstream
// indexes blocks by it, so read it
// from BONE_COUNT rather than writing a number. The docs once said 31 while
// it was 27 (until 2026-09-13), and a harness probe that trusted that read
// straight across body boundaries.
//
// ── WHAT THE CHARACTER PASS CHANGED, AND WHY ──────────────────────────────
//
// The kit's table was an ANATOMICALLY proportioned 1.75 m adult (the
// Drillis–Contini segment canon, seven and a half heads tall), and every
// body in the horde was that one mannequin at a different height and width.
// In play a walker is about forty CSS pixels tall on a phone; at that size
// a realistic head is a dot, a hand is four pixels, and three kinds of body
// drawn from one mannequin are one kind of body. BotW's answer is the one
// taken: readability before realism. So —
//
// · THE PROPORTIONS ARE STYLISED: a bigger head (about six and a half
//   heads tall before a row's own morph pushes it further), chunkier hands
//   and feet, and a torso that is a V rather than a stack of bricks.
// · A HAND IS A MITT: a palm, one block of fingers that curls, a thumb —
//   three boxes where the kit had four, because the index finger was a
//   box nobody could see, and the freed bone pays for the brow.
// · THE FACE HAS A BROW, so the eyes glow from under a ridge, and the whole
//   face is ANCHORED to the head's front (`anchor`), the cloth to the box it
//   hangs from, so a plan that resizes a head carries its face along.
// · THREE CLOTH BONES hang off the body for a row or an outfit to size:
//   `hair` on the head (hair, a hood, a cap, a helmet, a ponytail), `strap`
//   on the chest (a tie, an apron, a vest's band, a radio, an antenna) and
//   `tail` on the pelvis (a coat's tail, a gown's flap, a baton). Their
//   table size is ZERO — a body that says nothing about them has none —
//   and they are the bones secondary motion swings (`gait.ts` `clothSpring`).
//   A fourth, `back` on the chest's back, is sized the same way and never
//   swung: a slab slung on the shoulders (the fallen's shield).
// · EVERY BOX IS SHAPED (`taper`, `bevel`): narrower at one end and bevelled
//   on its edges in the vertex shader (`shapebox.ts`), so a thigh narrows to
//   the knee and an edge catches the light. Still one unit geometry, still
//   one draw call — the invariant is boxes, and these are boxes, shaped.
// · A COLOUR IS A NAMED SLOT (`SLOTS`): skin, top, bottom, … — so a body can
//   be DRESSED (an outfit is a set of slot colours, `config/zombies.ts`),
//   and a survivor maps the same names onto its jacket and gloves.
//
// Pivots ARE the joints, every y relative to the root (the hips' carrier,
// its height DERIVED off the leg chain: `Skeleton.root`). Boxes only: every
// bone of every body is one instance of one unit geometry, so a horde is one
// draw call whatever its size.
//
// Bone space: +Y up the segment, the FACE at −Z (the eyes sit at −0.152 z),
// so a body "faces" −Z in its own frame and the puppet turns it with a yaw.
// Angles are local YXZ eulers applied inside the base rotation. On a hanging
// limb +x swings it FORWARD; on an upright bone +x tips it BACK.

import type { Matrix4 } from 'three';
import type { BoneMorph, Outfit, ZombieDef } from '../config.ts';
import { type Quat, qAxisAngle, qMul } from '../math.ts';

export type V3 = [number, number, number];
export type Q4 = Quat;

/** THE COLOUR SLOTS a bone may name (2026-09-23). A zombie's OUTFIT fills
 *  them (`config/zombies.ts`: the type's skin, the outfit's cloth); a
 *  survivor maps them onto its jacket, trousers and gloves
 *  (`render/paddle.ts`). `arm` is the shoulder and upper arm, `sleeve` the
 *  forearm and `shin` the lower leg — the three a costume decides between
 *  skin and cloth (a vest, a tee, shorts). */
export const SLOTS = ['skin', 'top', 'arm', 'bottom', 'shin', 'sleeve', 'hand', 'shoes', 'hair', 'accent', 'coat'] as const;
export type Slot = typeof SLOTS[number];
export const SLOT: Record<Slot, number> = Object.fromEntries(SLOTS.map((n, i) => [n, i])) as Record<Slot, number>;

export interface BoneDef {
  /** full box size (w, h, d) */
  geom: V3;
  parent?: string;
  /** attach point in the PARENT's space (entity space for the root) — or,
   *  on an ANCHORED bone, the nudge from its anchor */
  pivot: V3;
  /** box centre relative to the pivot, bone-local */
  offset: V3;
  /** base rotation at the pivot; animation applies within it */
  rot?: Q4;
  /** a named slot, a fixed colour, or 'eye' (drawn unlit, glowing) */
  color: Slot | number | 'eye';
  /** THE SHAPE (`shapebox.ts`): how much narrower the box's +Y end is than
   *  its −Y end, across x and across z — negative narrows the −Y end
   *  instead. A hanging limb's +Y end is the joint it hangs from, so a
   *  thigh narrowing to the knee is a negative taper. */
  taper?: [number, number];
  /** the bevel on every edge, metres at scale 1 */
  bevel?: number;
  /** ANCHORED (2026-09-23): the pivot is stated FROM a point of the
   *  PARENT's box — its centre plus `anchor` × its size, so [0, 0.5, 0] is
   *  the middle of its top and [0, 0, −0.5] the middle of its front — and
   *  `pivot` is only the nudge from there. The face is ON the head and a
   *  tie is ON the chest, so when a plan resizes the head or the chest they
   *  go with it; stated as absolute pivots, every plan and every outfit had
   *  to say again where each one sat. */
  anchor?: V3;
}

const BODY_HEIGHT = 1.75;

const box = (w: number, h: number, d: number): V3 => [w, h, d];
const NONE: V3 = [0, 0, 0];

/** Declaration order is FK order: every parent precedes its children. */
export const BONES: Record<string, BoneDef> = {
  pelvis: { geom: box(0.34, 0.17, 0.23), pivot: [0, 0.03, 0], offset: [0, 0.055, 0], color: 'bottom', bevel: 0.03 },
  // a coat's tail, a gown's back: hung off the back of the waist
  tail: { geom: NONE, parent: 'pelvis', anchor: [0, 0.38, 0.5], pivot: [0, 0, -0.015], offset: [0, -0.2, 0.02], color: 'coat', bevel: 0.015 },
  // Two-part spine: the belly takes a share of the lean, the chest the
  // counter-rotation — one hinge reads stiff, two read alive.
  belly: { geom: box(0.31, 0.19, 0.22), parent: 'pelvis', pivot: [0, 0.145, 0], offset: [0, 0.095, 0], color: 'top', bevel: 0.035 },
  // a V: shoulders over a narrower waist — the most readable shape a torso has
  chest: { geom: box(0.39, 0.26, 0.245), parent: 'belly', pivot: [0, 0.19, 0], offset: [0, 0.13, 0], color: 'top', bevel: 0.04, taper: [-0.14, -0.06] },
  // a tie, an apron, a vest's band: hung off the front of the collar
  strap: { geom: NONE, parent: 'chest', anchor: [0, 0.35, -0.5], pivot: [0, 0, -0.008], offset: [0, -0.1, -0.01], color: 'accent', bevel: 0.008 },
  neck: { geom: box(0.12, 0.08, 0.13), parent: 'chest', pivot: [0, 0.245, 0], offset: [0, 0.035, 0], color: 0x2e343a, bevel: 0.02 },
  // the head is BIGGER than the kit's — the one feature a body is read by at
  // forty pixels — with a crown wider than its jaw
  head: { geom: box(0.27, 0.265, 0.29), parent: 'neck', pivot: [0, 0.065, 0], offset: [0, 0.13, 0], color: 'skin', bevel: 0.05, taper: [-0.1, -0.04] },
  // THE FACE is laid on the head's front (`anchor`): the eyes a little
  // below its middle and a hair proud of it
  eyeL: { geom: box(0.055, 0.06, 0.02), parent: 'head', anchor: [-0.23, -0.07, -0.5], pivot: [0, 0, -0.007], offset: [0, 0, 0], color: 'eye' },
  eyeR: { geom: box(0.055, 0.06, 0.02), parent: 'head', anchor: [0.23, -0.07, -0.5], pivot: [0, 0, -0.007], offset: [0, 0, 0], color: 'eye' },
  // THE BROW (2026-09-23): a ridge over the eyes, so they glow from under it
  brow: { geom: box(0.235, 0.045, 0.06), parent: 'head', anchor: [0, 0.1, -0.5], pivot: [0, 0, 0.005], offset: [0, 0, 0], color: 'skin', bevel: 0.014 },
  // THE FACE, 2026-09-14: a dark maw on the front of the head and a slack
  // jaw hanging below it, forward — the two boxes that turn a head with
  // eyes into a zombie's head.
  maw: { geom: box(0.12, 0.045, 0.02), parent: 'head', anchor: [0, -0.32, -0.5], pivot: [0, 0, -0.007], offset: [0, 0, 0], color: 0x120606 },
  jaw: { geom: box(0.19, 0.06, 0.16), parent: 'head', anchor: [0, -0.45, -0.19], pivot: [0, 0, 0], offset: [0, -0.03, 0], color: 'skin', bevel: 0.018, taper: [-0.2, 0] },
  // hair, a hood, a cap, a helmet — sized by whoever wears it, from the
  // middle of the top of the head
  hair: { geom: NONE, parent: 'head', anchor: [0, 0.5, 0], pivot: [0, 0, 0], offset: [0, 0, 0], color: 'hair', bevel: 0.03 },
  shoulderL: { geom: box(0.16, 0.13, 0.16), parent: 'chest', pivot: [-0.225, 0.195, 0], offset: [0, 0.01, 0], color: 'arm', bevel: 0.05 },
  shoulderR: { geom: box(0.16, 0.13, 0.16), parent: 'chest', pivot: [0.225, 0.195, 0], offset: [0, 0.01, 0], color: 'arm', bevel: 0.05 },
  armL: { geom: box(0.115, 0.33, 0.125), parent: 'chest', pivot: [-0.225, 0.195, 0], offset: [0, -0.165, 0], color: 'arm', bevel: 0.03, taper: [-0.12, -0.1] },
  armR: { geom: box(0.115, 0.33, 0.125), parent: 'chest', pivot: [0.225, 0.195, 0], offset: [0, -0.165, 0], color: 'arm', bevel: 0.03, taper: [-0.12, -0.1] },
  foreArmL: { geom: box(0.105, 0.25, 0.11), parent: 'armL', pivot: [0, -0.33, 0], offset: [0, -0.125, 0], color: 'sleeve', bevel: 0.025, taper: [-0.1, -0.1] },
  foreArmR: { geom: box(0.105, 0.25, 0.11), parent: 'armR', pivot: [0, -0.33, 0], offset: [0, -0.125, 0], color: 'sleeve', bevel: 0.025, taper: [-0.1, -0.1] },
  // A MITT: palm, a block of fingers that curls, a splayed thumb. In bone
  // space the palm faces −z with thumbs on the outer edge; the base rot
  // turns each hand a quarter inward so hanging arms rest palms-to-thighs.
  handL: {
    geom: box(0.1, 0.1, 0.062), parent: 'foreArmL', pivot: [0, -0.255, 0], offset: [0, -0.05, 0],
    rot: qAxisAngle([0, 1, 0], -Math.PI / 2), color: 'hand', bevel: 0.02,
  },
  handR: {
    geom: box(0.1, 0.1, 0.062), parent: 'foreArmR', pivot: [0, -0.255, 0], offset: [0, -0.05, 0],
    rot: qAxisAngle([0, 1, 0], Math.PI / 2), color: 'hand', bevel: 0.02,
  },
  fingersL: { geom: box(0.095, 0.075, 0.055), parent: 'handL', pivot: [0, -0.1, 0.003], offset: [0, -0.0375, 0], color: 'hand', bevel: 0.016, taper: [-0.1, -0.15] },
  fingersR: { geom: box(0.095, 0.075, 0.055), parent: 'handR', pivot: [0, -0.1, 0.003], offset: [0, -0.0375, 0], color: 'hand', bevel: 0.016, taper: [-0.1, -0.15] },
  thumbL: {
    geom: box(0.034, 0.06, 0.04), parent: 'handL', pivot: [-0.05, -0.042, -0.008], offset: [0, -0.03, 0],
    rot: qMul(qAxisAngle([0, 0, 1], -0.6), qAxisAngle([1, 0, 0], 0.3)), color: 'hand', bevel: 0.012,
  },
  thumbR: {
    geom: box(0.034, 0.06, 0.04), parent: 'handR', pivot: [0.05, -0.042, -0.008], offset: [0, -0.03, 0],
    rot: qMul(qAxisAngle([0, 0, 1], 0.6), qAxisAngle([1, 0, 0], 0.3)), color: 'hand', bevel: 0.012,
  },
  // The kit's shins and boots were near-black (0x2e343a / 0x23282d), which
  // worked in its moonlit yard and disappears entirely on this stage: the
  // floor is 0x0a0b0f and a walking leg had no silhouette at all, so bodies
  // read as standing still however hard they were stepping. The shin takes
  // a cloth slot, making each leg one readable mass, and the boot is its own.
  thighL: { geom: box(0.155, 0.43, 0.175), parent: 'pelvis', pivot: [-0.095, 0.023, 0], offset: [0, -0.215, 0], color: 'bottom', bevel: 0.035, taper: [-0.18, -0.12] },
  thighR: { geom: box(0.155, 0.43, 0.175), parent: 'pelvis', pivot: [0.095, 0.023, 0], offset: [0, -0.215, 0], color: 'bottom', bevel: 0.035, taper: [-0.18, -0.12] },
  shinL: { geom: box(0.125, 0.4, 0.145), parent: 'thighL', pivot: [0, -0.43, 0], offset: [0, -0.2, 0], color: 'shin', bevel: 0.03, taper: [-0.15, -0.12] },
  shinR: { geom: box(0.125, 0.4, 0.145), parent: 'thighR', pivot: [0, -0.43, 0], offset: [0, -0.2, 0], color: 'shin', bevel: 0.03, taper: [-0.15, -0.12] },
  footL: { geom: box(0.115, 0.08, 0.27), parent: 'shinL', pivot: [0, -0.43, 0.02], offset: [0, -0.035, -0.065], color: 'shoes', bevel: 0.028 },
  footR: { geom: box(0.115, 0.08, 0.27), parent: 'shinR', pivot: [0, -0.43, 0.02], offset: [0, -0.035, -0.065], color: 'shoes', bevel: 0.028 },
  // A SLUNG THING ON THE BACK (2026-09-24): hung off the back of the collar
  // for whoever sizes it — the fallen's shield (`Puppets.fallen`), slab and
  // all — and RIGID, never swung, so a strip sized beside it on the strap
  // stays where it was put. Zero in the table like the cloth bones. It is
  // the thirty-second bone, the last the mask's word holds.
  back: { geom: NONE, parent: 'chest', anchor: [0, 0.35, 0.5], pivot: [0, 0, 0.01], offset: [0, 0.2, 0.04], color: 'coat', bevel: 0.02 },
};

export const BONE_NAMES: string[] = Object.keys(BONES);
export const BONE_COUNT = BONE_NAMES.length;
// a dismemberment mask is a bit per bone in one 32-bit word (`PARTS`,
// `Puppets.lost`): a thirty-third bone is a second word first
if (BONE_COUNT > 32) throw new Error(`body.ts: ${BONE_COUNT} bones, and a part's mask holds 32`);
/** name → FK index; the pose generators address bones through this */
export const B: Record<string, number> = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

/** Parent index per bone, −1 for the root. The table is TOPOLOGICAL — a
 *  parent is declared before its children — which `compileSkeleton` and the
 *  puppet's compose both already rely on, and which is what lets anything
 *  walk a chain root-first in one pass. */
export const PARENT: Int16Array = (() => {
  const a = new Int16Array(BONE_NAMES.length);
  BONE_NAMES.forEach((n, i) => {
    const parent = BONES[n].parent;
    a[i] = parent === undefined ? -1 : BONE_NAMES.indexOf(parent);
  });
  return a;
})();

/** LAYERED MORPHS, bone by bone: a zombie's plan under its outfit's cloth
 *  (`Puppets`' looks), the later layer's fields winning where both speak */
export function mergeMorph(...layers: (Record<string, BoneMorph> | undefined)[]): Record<string, BoneMorph> {
  const out: Record<string, BoneMorph> = {};
  for (const layer of layers) {
    if (!layer) continue;
    for (const [bone, m] of Object.entries(layer)) out[bone] = { ...out[bone], ...m };
  }
  return out;
}

/** A KIND'S BODY in one of its outfits: the plan under the cloth, at the
 *  kind's height and girth — the skeleton the puppets draw a look on */
export function kindSkeleton(def: ZombieDef, outfit?: Outfit): Skeleton {
  return compileSkeleton(def.height, def.girth, mergeMorph(def.plan, outfit?.morph));
}

/** a bone's shape into the shaped box's per-instance attribute
 *  (`shapebox.ts`): its taper and bevel, and `kind` — 1 cloth, 2 skin — for
 *  the character light. Both rigs write their bones through this. */
export function shapeInto(sk: Skeleton, i: number, kind: number, out: Float32Array, at: number): void {
  out[at * 4] = sk.shape[i * 3];
  out[at * 4 + 1] = sk.shape[i * 3 + 1];
  out[at * 4 + 2] = sk.shape[i * 3 + 2];
  out[at * 4 + 3] = kind;
}

/** the box within its bone, T(offset) · S(size), into `out` */
export function boxMatrix(sk: Skeleton, i: number, out: Matrix4): Matrix4 {
  out.makeScale(sk.size[i * 3], sk.size[i * 3 + 1], sk.size[i * 3 + 2]);
  return out.setPosition(sk.offset[i * 3], sk.offset[i * 3 + 1], sk.offset[i * 3 + 2]);
}

/** THE LEG, as the table has it: hip to knee and knee to ankle — the one
 *  chain the root's height and the gait's stride are read off */
const LEG_BASE = -BONES.shinL.pivot[1] - BONES.footL.pivot[1];

/** A body's skeleton, flattened for the FK loop: typed arrays, no lookups. */
export interface Skeleton {
  n: number;
  parent: Int16Array;
  /** pivot xyz per bone (parent space) */
  pivot: Float32Array;
  /** box centre xyz per bone (bone space) */
  offset: Float32Array;
  /** full box size xyz per bone */
  size: Float32Array;
  /** base rotation xyzw per bone (identity where the table has none) */
  rot: Float32Array;
  hasRot: Uint8Array;
  /** colour slot per bone (`SLOTS`), −1 = fixed colour, −2 = eye */
  slot: Int8Array;
  fixed: Uint32Array;
  /** THE SHAPE per bone (`shapebox.ts`): taper x, taper z, and bevel in
   *  world units at this skeleton's scale — three floats a bone; what kind
   *  of surface it is (cloth, skin) is the rig's to say (`shapeInto`) */
  shape: Float32Array;
  /** the body's uniform scale (height / 1.75) */
  scale: number;
  /** THE ROOT'S HEIGHT above the soles, at this scale — derived off the leg
   *  chain, so a morph that lengthens or shortens the legs still stands the
   *  body on the road (it was a constant, 0.875, until the brute's legs
   *  were shortened, 2026-09-23) */
  root: number;
  /** the leg's length against the table's: the gait's stride scales with
   *  it, or a short-legged body's feet slide */
  leg: number;
}

/**
 * Compile the table at a size. `height` scales every length; `girth` widens
 * the boxes and the lateral pivots (a brute is broad, a runner wiry) — the
 * dead kit's morph rule: a bone's own geometry by its region, its pivot by
 * the parent's, here reduced to one length axis and one width axis.
 *
 * `morph` RESHAPES BONES BY NAME (`SurvivorDef.morph`, 2026-09-18; a
 * zombie's body plan and its outfit since 2026-09-23): a box size, a box
 * offset, a pivot, a taper, a bevel, or hidden (a zero box), each in metres
 * at scale 1 and scaled the way the table's own numbers are. The chain's
 * lengths are whatever the pivots say, and the root's height is read off
 * them. Geometry only: a morph's colour is the rig's to relight.
 *
 * `bevel` scales every bevel in the body: a machine is crisp (`build.bevel`).
 */
export function compileSkeleton(height = BODY_HEIGHT, girth = 1, morph?: Record<string, BoneMorph>, bevel = 1): Skeleton {
  const n = BONE_COUNT;
  const s = height / BODY_HEIGHT;
  const g = s * girth;
  const sk: Skeleton = {
    n,
    parent: new Int16Array(n),
    pivot: new Float32Array(n * 3),
    offset: new Float32Array(n * 3),
    size: new Float32Array(n * 3),
    rot: new Float32Array(n * 4),
    hasRot: new Uint8Array(n),
    slot: new Int8Array(n),
    fixed: new Uint32Array(n),
    shape: new Float32Array(n * 3),
    scale: s,
    root: 0,
    leg: 1,
  };
  BONE_NAMES.forEach((name, i) => {
    const d = BONES[name];
    const m = morph?.[name];
    const pivot = m?.pivot ?? d.pivot;
    const offset = m?.offset ?? d.offset;
    const size = m?.hide ? NONE : m?.size ?? d.geom;
    const taper = m?.taper ?? d.taper;
    const anchor = m?.anchor ?? d.anchor;
    const p = d.parent === undefined ? -1 : B[d.parent];
    sk.parent[i] = p;
    sk.pivot[i * 3] = pivot[0] * g;
    sk.pivot[i * 3 + 1] = pivot[1] * s;
    sk.pivot[i * 3 + 2] = pivot[2] * g;
    // an anchored pivot rides its parent's box, which the table's order has
    // already compiled (a parent precedes its children)
    if (anchor && p >= 0) {
      for (let k = 0; k < 3; k++) sk.pivot[i * 3 + k] += sk.offset[p * 3 + k] + anchor[k] * sk.size[p * 3 + k];
    }
    sk.offset[i * 3] = offset[0] * g;
    sk.offset[i * 3 + 1] = offset[1] * s;
    sk.offset[i * 3 + 2] = offset[2] * g;
    sk.size[i * 3] = size[0] * g;
    sk.size[i * 3 + 1] = size[1] * s;
    sk.size[i * 3 + 2] = size[2] * g;
    sk.shape[i * 3] = taper?.[0] ?? 0;
    sk.shape[i * 3 + 1] = taper?.[1] ?? 0;
    sk.shape[i * 3 + 2] = (m?.bevel ?? d.bevel ?? 0) * s * bevel;
    const r = d.rot ?? [0, 0, 0, 1];
    sk.rot.set(r, i * 4);
    sk.hasRot[i] = d.rot ? 1 : 0;
    if (d.color === 'eye') sk.slot[i] = -2;
    else if (typeof d.color === 'number') { sk.slot[i] = -1; sk.fixed[i] = d.color; }
    else sk.slot[i] = SLOT[d.color];
  });
  // the root stands the soles on the road: pelvis → hip → knee → ankle →
  // the foot box's own bottom, whatever the morph made of any of them
  const foot = B.footL;
  const legY = sk.pivot[B.pelvis * 3 + 1] + sk.pivot[B.thighL * 3 + 1] + sk.pivot[B.shinL * 3 + 1]
    + sk.pivot[foot * 3 + 1] + sk.offset[foot * 3 + 1] - sk.size[foot * 3 + 1] / 2;
  sk.root = -legY;
  sk.leg = (-sk.pivot[B.shinL * 3 + 1] - sk.pivot[foot * 3 + 1]) / (LEG_BASE * s);
  return sk;
}

// ── THE DETACHABLE PARTS ──────────────────────────────────────────────────
//
// Dismemberment's table: which chains of the body can come off. A part is a
// SUBTREE — the FK root plus everything under it, derived from PARENT rather
// than listed, so a bone added under a hand later leaves with the hand
// instead of hanging in the air where the wrist was. Three parts is the
// table on purpose: the ARMS are what the living give up (wear you can
// read), the head is a kill's alone — a living body keeps its lit eyes,
// because the eyes are the tell that something behind them is running.
//
// A part comes off AT THE SHOULDER, not at the elbow (2026-09-19). The
// forearm chain was the first table's, and at this camera's distance the
// piece that left was a 0.25 stick and the piece that stayed was a 0.33
// one — so the silhouette barely changed and the hit read as a stumble.
// The shoulder cap is its own bone parented to the chest, a sibling of the
// arm rather than its parent, so the whole limb leaves and the cap stays as
// the stump: the body loses the thing it is SHAPED by, which is what a
// reaching zombie is read by, and what flies is a bent two-colour limb
// (sleeve and skin) rather than a stick.
//
// Render domain, presentation only: the sim never learns this table exists.

export interface PartDef {
  key: 'armL' | 'armR' | 'head';
  /** FK root of the chain; a detached part flies in this bone's frame */
  root: number;
  /** the root and every descendant, in FK order */
  bones: number[];
  /** bit b set = bone b leaves with this part (eyes included) */
  mask: number;
  /** may come off a body that is still walking */
  live: boolean;
}

/** every bone at or under `root`, in FK order — PARENT is topological */
const subtree = (root: number): number[] => {
  const inPart = new Uint8Array(BONE_COUNT);
  inPart[root] = 1;
  const bones: number[] = [root];
  for (let i = root + 1; i < BONE_COUNT; i++) {
    if (PARENT[i] >= 0 && inPart[PARENT[i]]) { inPart[i] = 1; bones.push(i); }
  }
  return bones;
};

const part = (key: PartDef['key'], rootName: string, live: boolean): PartDef => {
  const root = B[rootName];
  const bones = subtree(root);
  return { key, root, bones, mask: bones.reduce((m, b) => m | (1 << b), 0), live };
};

export const PARTS: PartDef[] = [
  part('armL', 'armL', true),
  part('armR', 'armR', true),
  part('head', 'head', false),
];

/** the widest part, in bones — the part pool reserves this many instance
 *  slots per part, so the table can be read for the mesh's capacity */
export const PART_BONES_MAX = Math.max(...PARTS.map((p) => p.bones.length));
