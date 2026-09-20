// THE PRIM BODY — a 27-box humanoid, ported from the dead kit's
//
// The count is 27 and everything downstream indexes blocks by it, so read it
// from BONE_COUNT rather than writing a number. The docs said 31 until
// 2026-09-13 and a harness probe that trusted that read straight across body
// boundaries.
// `packages/body/src/view.ts` (the user's own game; approval to carry the
// table over was given 2026-09-13). The numbers are that table's, verbatim:
// an anatomically proportioned 1.75 m adult (Drillis–Contini segment canon —
// shoulder 1.43, elbow 1.10, wrist 0.85, hip 0.93, knee 0.50, ankle 0.07),
// pivots ARE the joints, every y relative to the capsule centre 0.875 above
// the ground. Boxes only: every bone of every body is one instance of one
// unit cube, so a horde is one draw call whatever its size.
//
// Bone space: +Y up the segment, the FACE at −Z (the eyes sit at −0.135 z),
// so a body "faces" −Z in its own frame and the puppet turns it with a yaw.
// Angles are local YXZ eulers applied inside the base rotation. On a hanging
// limb +x swings it FORWARD; on an upright bone +x tips it BACK.

import type { BoneMorph } from '../config.ts';
import { type Quat, qAxisAngle, qMul } from '../math.ts';

export type V3 = [number, number, number];
export type Q4 = Quat;

export interface BoneDef {
  /** full box size (w, h, d) */
  geom: V3;
  parent?: string;
  /** attach point in the PARENT's space (entity space for the root) */
  pivot: V3;
  /** box centre relative to the pivot, bone-local */
  offset: V3;
  /** base rotation at the pivot; animation applies within it */
  rot?: Q4;
  /** a palette slot, a fixed colour, or 'eye' (drawn unlit, glowing) */
  color: number | { slot: number } | 'eye';
}

const BODY_HEIGHT = 1.75;
export const ROOT_HEIGHT = 0.875;

const box = (w: number, h: number, d: number): V3 => [w, h, d];
const slot = (i: number): { slot: number } => ({ slot: i });

/** Declaration order is FK order: every parent precedes its children. */
export const BONES: Record<string, BoneDef> = {
  pelvis: { geom: box(0.34, 0.17, 0.22), pivot: [0, 0.03, 0], offset: [0, 0.055, 0], color: slot(1) },
  // Two-part spine: the belly takes a share of the lean, the chest the
  // counter-rotation — one hinge reads stiff, two read alive.
  belly: { geom: box(0.31, 0.19, 0.21), parent: 'pelvis', pivot: [0, 0.145, 0], offset: [0, 0.095, 0], color: slot(0) },
  chest: { geom: box(0.38, 0.25, 0.24), parent: 'belly', pivot: [0, 0.19, 0], offset: [0, 0.125, 0], color: slot(0) },
  neck: { geom: box(0.11, 0.09, 0.12), parent: 'chest', pivot: [0, 0.235, 0], offset: [0, 0.04, 0], color: 0x2e343a },
  head: { geom: box(0.24, 0.235, 0.26), parent: 'neck', pivot: [0, 0.075, 0], offset: [0, 0.12, 0], color: slot(0) },
  eyeL: { geom: box(0.045, 0.055, 0.02), parent: 'head', pivot: [-0.055, 0.088, -0.135], offset: [0, 0, 0], color: 'eye' },
  eyeR: { geom: box(0.045, 0.055, 0.02), parent: 'head', pivot: [0.055, 0.088, -0.135], offset: [0, 0, 0], color: 'eye' },
  // THE FACE, 2026-09-14: a dark maw on the front of the head and a slack
  // jaw hanging below it, forward — the two boxes that turn a head with
  // eyes into a zombie's head. Fixed colours, like the boots.
  maw: { geom: box(0.11, 0.04, 0.02), parent: 'head', pivot: [0, 0.028, -0.135], offset: [0, 0, 0], color: 0x120606 },
  jaw: { geom: box(0.17, 0.055, 0.15), parent: 'head', pivot: [0, 0.0, -0.045], offset: [0, -0.03, 0], color: slot(0) },
  shoulderL: { geom: box(0.15, 0.12, 0.15), parent: 'chest', pivot: [-0.22, 0.192, 0], offset: [0, 0.01, 0], color: slot(0) },
  shoulderR: { geom: box(0.15, 0.12, 0.15), parent: 'chest', pivot: [0.22, 0.192, 0], offset: [0, 0.01, 0], color: slot(0) },
  armL: { geom: box(0.11, 0.33, 0.12), parent: 'chest', pivot: [-0.22, 0.192, 0], offset: [0, -0.165, 0], color: slot(0) },
  armR: { geom: box(0.11, 0.33, 0.12), parent: 'chest', pivot: [0.22, 0.192, 0], offset: [0, -0.165, 0], color: slot(0) },
  foreArmL: { geom: box(0.095, 0.25, 0.105), parent: 'armL', pivot: [0, -0.33, 0], offset: [0, -0.125, 0], color: slot(2) },
  foreArmR: { geom: box(0.095, 0.25, 0.105), parent: 'armR', pivot: [0, -0.33, 0], offset: [0, -0.125, 0], color: slot(2) },
  // Hands: palm + index + three-finger block + splayed thumb. In bone space
  // the palm faces −z with thumbs on the outer edge; the base rot turns each
  // hand a quarter inward so hanging arms rest palms-to-thighs.
  handL: {
    geom: box(0.084, 0.085, 0.05), parent: 'foreArmL', pivot: [0, -0.255, 0], offset: [0, -0.0425, 0],
    rot: qAxisAngle([0, 1, 0], -Math.PI / 2), color: slot(2),
  },
  handR: {
    geom: box(0.084, 0.085, 0.05), parent: 'foreArmR', pivot: [0, -0.255, 0], offset: [0, -0.0425, 0],
    rot: qAxisAngle([0, 1, 0], Math.PI / 2), color: slot(2),
  },
  indexL: { geom: box(0.024, 0.06, 0.03), parent: 'handL', pivot: [-0.028, -0.085, 0], offset: [0, -0.03, 0], color: slot(2) },
  indexR: { geom: box(0.024, 0.06, 0.03), parent: 'handR', pivot: [0.028, -0.085, 0], offset: [0, -0.03, 0], color: slot(2) },
  fingersL: { geom: box(0.05, 0.066, 0.03), parent: 'handL', pivot: [0.014, -0.085, 0], offset: [0, -0.033, 0], color: slot(2) },
  fingersR: { geom: box(0.05, 0.066, 0.03), parent: 'handR', pivot: [-0.014, -0.085, 0], offset: [0, -0.033, 0], color: slot(2) },
  thumbL: {
    geom: box(0.028, 0.052, 0.032), parent: 'handL', pivot: [-0.042, -0.038, -0.006], offset: [0, -0.026, 0],
    rot: qMul(qAxisAngle([0, 0, 1], -0.6), qAxisAngle([1, 0, 0], 0.3)), color: slot(2),
  },
  thumbR: {
    geom: box(0.028, 0.052, 0.032), parent: 'handR', pivot: [0.042, -0.038, -0.006], offset: [0, -0.026, 0],
    rot: qMul(qAxisAngle([0, 0, 1], 0.6), qAxisAngle([1, 0, 0], 0.3)), color: slot(2),
  },
  thighL: { geom: box(0.15, 0.43, 0.17), parent: 'pelvis', pivot: [-0.095, 0.023, 0], offset: [0, -0.215, 0], color: slot(1) },
  thighR: { geom: box(0.15, 0.43, 0.17), parent: 'pelvis', pivot: [0.095, 0.023, 0], offset: [0, -0.215, 0], color: slot(1) },
  // The kit's shins and boots were near-black (0x2e343a / 0x23282d), which
  // worked in its moonlit yard and disappears entirely on this stage: the
  // floor is 0x0a0b0f and a walking leg had no silhouette at all, so bodies
  // read as standing still however hard they were stepping. The shin takes
  // the trouser slot, making each leg one readable mass, and the boot is a
  // lifted neutral.
  shinL: { geom: box(0.12, 0.4, 0.14), parent: 'thighL', pivot: [0, -0.43, 0], offset: [0, -0.2, 0], color: slot(1) },
  shinR: { geom: box(0.12, 0.4, 0.14), parent: 'thighR', pivot: [0, -0.43, 0], offset: [0, -0.2, 0], color: slot(1) },
  footL: { geom: box(0.1, 0.07, 0.26), parent: 'shinL', pivot: [0, -0.43, 0.02], offset: [0, -0.033, -0.065], color: 0x3a4046 },
  footR: { geom: box(0.1, 0.07, 0.26), parent: 'shinR', pivot: [0, -0.43, 0.02], offset: [0, -0.033, -0.065], color: 0x3a4046 },
};

export const BONE_NAMES: string[] = Object.keys(BONES);
export const BONE_COUNT = BONE_NAMES.length;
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
  /** palette slot per bone, −1 = fixed colour, −2 = eye */
  slot: Int8Array;
  fixed: Uint32Array;
  /** the body's uniform scale (height / 1.75) — the root rides at ROOT_HEIGHT · this */
  scale: number;
}

/**
 * Compile the table at a size. `height` scales every length; `girth` widens
 * the boxes and the lateral pivots (a brute is broad, a runner wiry) — the
 * dead kit's morph rule: a bone's own geometry by its region, its pivot by
 * the parent's, here reduced to one length axis and one width axis.
 *
 * `morph` RESHAPES BONES BY NAME (`SurvivorDef.morph`, 2026-09-18): a box
 * size, a box offset, a pivot, or hidden (a zero box), each in metres at
 * scale 1 and scaled the way the table's own numbers are. The chain's
 * lengths are whatever the pivots say, so a row that turns two legs into a
 * tracked base by resizing the thighs and shins still stands on the ground.
 * Geometry only: a morph's colour is the rig's to relight.
 */
export function compileSkeleton(height = BODY_HEIGHT, girth = 1, morph?: Record<string, BoneMorph>): Skeleton {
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
    scale: s,
  };
  BONE_NAMES.forEach((name, i) => {
    const d = BONES[name];
    sk.parent[i] = d.parent === undefined ? -1 : B[d.parent];
    sk.pivot[i * 3] = d.pivot[0] * g;
    sk.pivot[i * 3 + 1] = d.pivot[1] * s;
    sk.pivot[i * 3 + 2] = d.pivot[2] * g;
    sk.offset[i * 3] = d.offset[0] * g;
    sk.offset[i * 3 + 1] = d.offset[1] * s;
    sk.offset[i * 3 + 2] = d.offset[2] * g;
    sk.size[i * 3] = d.geom[0] * g;
    sk.size[i * 3 + 1] = d.geom[1] * s;
    sk.size[i * 3 + 2] = d.geom[2] * g;
    const m = morph?.[name];
    if (m) {
      if (m.size) { sk.size[i * 3] = m.size[0] * g; sk.size[i * 3 + 1] = m.size[1] * s; sk.size[i * 3 + 2] = m.size[2] * g; }
      if (m.offset) { sk.offset[i * 3] = m.offset[0] * g; sk.offset[i * 3 + 1] = m.offset[1] * s; sk.offset[i * 3 + 2] = m.offset[2] * g; }
      if (m.pivot) { sk.pivot[i * 3] = m.pivot[0] * g; sk.pivot[i * 3 + 1] = m.pivot[1] * s; sk.pivot[i * 3 + 2] = m.pivot[2] * g; }
      if (m.hide) sk.size[i * 3] = sk.size[i * 3 + 1] = sk.size[i * 3 + 2] = 0;
    }
    const r = d.rot ?? [0, 0, 0, 1];
    sk.rot.set(r, i * 4);
    sk.hasRot[i] = d.rot ? 1 : 0;
    if (d.color === 'eye') sk.slot[i] = -2;
    else if (typeof d.color === 'number') { sk.slot[i] = -1; sk.fixed[i] = d.color; }
    else sk.slot[i] = d.color.slot;
  });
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
