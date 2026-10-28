// The prim body: a humanoid bone table, ported from the dead kit's and stylised for
// this camera (a big head, mitts, a V torso), since a walker is about forty CSS px
// tall on a phone. Read the count from BONE_COUNT; everything indexes blocks by it.
// Pivots are the joints, relative to the root, whose height comes off the legs.
// Bone space: +Y up the segment, the face at −Z, local YXZ eulers inside the base
// rotation. See docs/systems/render-bodies.md.

import type { Matrix4 } from 'three';
import { CONFIG, mergeMorph, type BoneMorph, type Gear, type Look, type Outfit, type ZombieDef } from '../config.ts';
import { type Quat, qAxisAngle, qMul } from '../math.ts';

export type V3 = [number, number, number];
export type Q4 = Quat;

/** the colour slots a bone may name: an outfit fills them, a survivor maps them onto
 *  jacket, trousers and gloves (`clothesOf`); `arm`, `sleeve` and `shin` go skin or
 *  cloth by costume */
export const SLOTS = ['skin', 'top', 'arm', 'bottom', 'shin', 'sleeve', 'hand', 'shoes', 'hair', 'accent', 'coat'] as const;
export type Slot = typeof SLOTS[number];
export const SLOT: Record<Slot, number> = Object.fromEntries(SLOTS.map((n, i) => [n, i])) as Record<Slot, number>;

/** a slot's colour, and whether it is bare skin (the character light warms it) */
export interface Worn { c: number; skin: boolean }

/** a survivor's boots, one dark leather whatever the kit */
const BOOTS = 0x3a4046;

/** What a person wears on the slots a survivor's clothes fill: the jacket's top
 *  and sleeves (bare arms, or the gloves from the elbow), the trousers to the
 *  ankle, the gloves, boots. `skin` is whose shows on a bare arm, `forearm` on
 *  a bare forearm: their own, or on their fallen the horde's. The bearer and
 *  the fallen both dress from it, so the one walking at you wears what he did. */
export function clothesOf(look: Pick<Look, 'palette' | 'bareArms' | 'gauntlets'>, skin: Worn, forearm: Worn = skin): Pick<Record<Slot, Worn>, 'top' | 'arm' | 'bottom' | 'shin' | 'sleeve' | 'hand' | 'shoes'> {
  const [jacket, trousers, gloves] = look.palette;
  const cloth = (c: number): Worn => ({ c, skin: false });
  return {
    top: cloth(jacket),
    arm: look.bareArms ? skin : cloth(jacket),
    bottom: cloth(trousers),
    shin: cloth(trousers),
    sleeve: look.bareArms ? forearm : cloth(look.gauntlets ? gloves : jacket),
    hand: cloth(gloves),
    shoes: cloth(BOOTS),
  };
}

/** every slot of the bearer: their clothes, their own skin (a machine's plate is
 *  the jacket's, and no skin), the jacket for the rest; annotated, so a new slot
 *  is one a survivor has to say */
export function bearerSlots(look: Look): Record<Slot, Worn> {
  const jacket = look.palette[0];
  const skin: Worn = { c: look.skin ?? jacket, skin: look.skin !== undefined };
  const rest: Worn = { c: jacket, skin: false };
  return { skin, ...clothesOf(look, skin), hair: rest, accent: rest, coat: rest };
}

/** a bone's surface (`shapebox.ts`'s fourth number) off its slot: 2 bare skin, 1 cloth */
export const surfaceOf = (sk: Skeleton, i: number, slots: Record<Slot, Worn>): number =>
  sk.slot[i] >= 0 && slots[SLOTS[sk.slot[i]]].skin ? 2 : 1;

/** …on the bearer, where a bone of a colour of its own is skin only where the
 *  look says (`Look.flesh`: the nape); a steel forearm stays cloth */
export function bearerSurface(look: Look, sk: Skeleton, slots: Record<Slot, Worn>, i: number): number {
  const name = BONE_NAMES[i];
  if (look.morph?.[name]?.color === undefined) return surfaceOf(sk, i, slots);
  return look.flesh?.includes(name) ? 2 : 1;
}

export interface BoneDef {
  /** full box size (w, h, d) */
  geom: V3;
  parent?: string;
  /** attach point in the parent's space — or, anchored, the nudge from the anchor */
  pivot: V3;
  offset: V3;
  rot?: Q4;
  /** a slot, a fixed colour, or LIT: an eye, or the mouth that glows `face.mouth`
   *  of the eyes' colour, both drawn unlit in the eyes' mesh */
  color: Slot | number | 'eye' | 'mouth';
  /** how much narrower the box's +Y end is than its −Y, across x and z (negative
   *  narrows −Y); a hanging limb's +Y end is its joint, so a thigh's taper is negative */
  taper?: [number, number];
  /** the bevel on every edge, metres at scale 1 */
  bevel?: number;
  /** anchored: the pivot is stated from the parent box's centre plus `anchor` × its
   *  size, so the face and a tie ride a resized head or chest */
  anchor?: V3;
  /** WELDED to its parent (`WELDS`): the ends of the two boxes meet at the pivot,
   *  and `both` share the bend, half each; `parent` turns only the parent's end
   *  after this bone (an ankle: the foot keeps its shape); `self` turns only this
   *  bone's end back toward the parent (an arm under its cap) */
  weld?: 'both' | 'parent' | 'self';
  /** a cap that FOLLOWS a sibling: turned by `render.character.joints.follow` of
   *  that bone's turn about the same pivot, a deltoid over the arm */
  follow?: string;
}

const BODY_HEIGHT = 1.75;

const box = (w: number, h: number, d: number): V3 => [w, h, d];
const NONE: V3 = [0, 0, 0];

/** declaration order is FK order: every parent precedes its children */
export const BONES: Record<string, BoneDef> = {
  pelvis: { geom: box(0.34, 0.17, 0.23), pivot: [0, 0.03, 0], offset: [0, 0.055, 0], color: 'bottom', bevel: 0.03 },
  tail: { geom: NONE, parent: 'pelvis', anchor: [0, 0.38, 0.5], pivot: [0, 0, -0.015], offset: [0, -0.2, 0.02], color: 'coat', bevel: 0.015 },
  // a two-part spine: one hinge reads stiff, two read alive
  belly: { geom: box(0.31, 0.19, 0.22), parent: 'pelvis', pivot: [0, 0.145, 0], offset: [0, 0.095, 0], color: 'top', bevel: 0.035, weld: 'both' },
  chest: { geom: box(0.39, 0.26, 0.245), parent: 'belly', pivot: [0, 0.19, 0], offset: [0, 0.13, 0], color: 'top', bevel: 0.04, taper: [-0.14, -0.06], weld: 'both' },
  strap: { geom: NONE, parent: 'chest', anchor: [0, 0.35, -0.5], pivot: [0, 0, -0.008], offset: [0, -0.1, -0.01], color: 'accent', bevel: 0.008 },
  neck: { geom: box(0.12, 0.08, 0.13), parent: 'chest', pivot: [0, 0.245, 0], offset: [0, 0.035, 0], color: 0x2e343a, bevel: 0.02 },
  // the head is big — what a body is read by at forty pixels
  head: { geom: box(0.27, 0.265, 0.29), parent: 'neck', pivot: [0, 0.065, 0], offset: [0, 0.13, 0], color: 'skin', bevel: 0.05, taper: [-0.1, -0.04] },
  eyeL: { geom: box(0.055, 0.06, 0.02), parent: 'head', anchor: [-0.23, 0.02, -0.5], pivot: [0, 0, -0.007], offset: [0, 0, 0], color: 'eye' },
  eyeR: { geom: box(0.055, 0.06, 0.02), parent: 'head', anchor: [0.23, 0.02, -0.5], pivot: [0, 0, -0.007], offset: [0, 0, 0], color: 'eye' },
  brow: { geom: box(0.235, 0.045, 0.06), parent: 'head', anchor: [0, 0.2, -0.5], pivot: [0, 0, 0.005], offset: [0, 0, 0], color: 'skin', bevel: 0.014 },
  // a maw and a slack jaw make a head with eyes a zombie's
  maw: { geom: box(0.12, 0.045, 0.02), parent: 'head', anchor: [0, -0.34, -0.5], pivot: [0, 0, -0.007], offset: [0, 0, 0], color: 'mouth' },
  jaw: { geom: box(0.19, 0.06, 0.16), parent: 'head', anchor: [0, -0.45, -0.19], pivot: [0, 0, 0], offset: [0, -0.03, 0], color: 'skin', bevel: 0.018, taper: [-0.2, 0] },
  // hair, a hood, a helmet: sized by whoever wears it (so are `strap`, `tail`, `back`)
  hair: { geom: NONE, parent: 'head', anchor: [0, 0.5, 0], pivot: [0, 0, 0], offset: [0, 0, 0], color: 'hair', bevel: 0.03 },
  shoulderL: { geom: box(0.16, 0.13, 0.16), parent: 'chest', pivot: [-0.225, 0.195, 0], offset: [0, 0.01, 0], color: 'arm', bevel: 0.05, follow: 'armL' },
  shoulderR: { geom: box(0.16, 0.13, 0.16), parent: 'chest', pivot: [0.225, 0.195, 0], offset: [0, 0.01, 0], color: 'arm', bevel: 0.05, follow: 'armR' },
  armL: { geom: box(0.115, 0.33, 0.125), parent: 'chest', pivot: [-0.225, 0.195, 0], offset: [0, -0.165, 0], color: 'arm', bevel: 0.03, taper: [-0.12, -0.1], weld: 'self' },
  armR: { geom: box(0.115, 0.33, 0.125), parent: 'chest', pivot: [0.225, 0.195, 0], offset: [0, -0.165, 0], color: 'arm', bevel: 0.03, taper: [-0.12, -0.1], weld: 'self' },
  foreArmL: { geom: box(0.105, 0.25, 0.11), parent: 'armL', pivot: [0, -0.33, 0], offset: [0, -0.125, 0], color: 'sleeve', bevel: 0.025, taper: [-0.1, -0.1], weld: 'both' },
  foreArmR: { geom: box(0.105, 0.25, 0.11), parent: 'armR', pivot: [0, -0.33, 0], offset: [0, -0.125, 0], color: 'sleeve', bevel: 0.025, taper: [-0.1, -0.1], weld: 'both' },
  // a mitt: the palm faces −z, thumb outward; the base rot turns each hand a quarter
  // in, so hanging arms rest palms-to-thighs
  handL: {
    geom: box(0.1, 0.1, 0.062), parent: 'foreArmL', pivot: [0, -0.255, 0], offset: [0, -0.05, 0],
    rot: qAxisAngle([0, 1, 0], -Math.PI / 2), color: 'hand', bevel: 0.02, weld: 'parent',
  },
  handR: {
    geom: box(0.1, 0.1, 0.062), parent: 'foreArmR', pivot: [0, -0.255, 0], offset: [0, -0.05, 0],
    rot: qAxisAngle([0, 1, 0], Math.PI / 2), color: 'hand', bevel: 0.02, weld: 'parent',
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
  // the shin takes a cloth slot: near-black legs had no silhouette on a dark road
  thighL: { geom: box(0.155, 0.43, 0.175), parent: 'pelvis', pivot: [-0.095, 0.023, 0], offset: [0, -0.215, 0], color: 'bottom', bevel: 0.035, taper: [-0.18, -0.12] },
  thighR: { geom: box(0.155, 0.43, 0.175), parent: 'pelvis', pivot: [0.095, 0.023, 0], offset: [0, -0.215, 0], color: 'bottom', bevel: 0.035, taper: [-0.18, -0.12] },
  shinL: { geom: box(0.125, 0.4, 0.145), parent: 'thighL', pivot: [0, -0.43, 0], offset: [0, -0.2, 0], color: 'shin', bevel: 0.03, taper: [-0.15, -0.12], weld: 'both' },
  shinR: { geom: box(0.125, 0.4, 0.145), parent: 'thighR', pivot: [0, -0.43, 0], offset: [0, -0.2, 0], color: 'shin', bevel: 0.03, taper: [-0.15, -0.12], weld: 'both' },
  footL: { geom: box(0.115, 0.08, 0.27), parent: 'shinL', pivot: [0, -0.43, 0.02], offset: [0, -0.035, -0.065], color: 'shoes', bevel: 0.028, weld: 'parent' },
  footR: { geom: box(0.115, 0.08, 0.27), parent: 'shinR', pivot: [0, -0.43, 0.02], offset: [0, -0.035, -0.065], color: 'shoes', bevel: 0.028, weld: 'parent' },
  // a slung thing on the back (the fallen's shield), rigid, never swung
  back: { geom: NONE, parent: 'chest', anchor: [0, 0.35, 0.5], pivot: [0, 0, 0.01], offset: [0, 0.2, 0.04], color: 'coat', bevel: 0.02 },
};

export const BONE_NAMES: string[] = Object.keys(BONES);
export const BONE_COUNT = BONE_NAMES.length;
// a dismemberment mask is one 32-bit word: a thirty-third bone is a second word first
if (BONE_COUNT > 32) throw new Error(`body.ts: ${BONE_COUNT} bones, and a part's mask holds 32`);
export const B: Record<string, number> = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

/** A joint whose box ends are welded (`BoneDef.weld`): its kind, and which end of
 *  each box meets at the child's pivot, +Y (`up`) or −Y, read off the table — a
 *  limb hangs its box below its pivot, a spine stands its box on it. A bone whose
 *  own end turns (`both`, `self`) has no base turn, or its half would twist it. */
export interface Weld { parent: number; child: number; kind: 'both' | 'parent' | 'self'; parentUp: boolean; childUp: boolean }

/** how much more of each radian past `raise.from` a cap takes: just enough to
 *  ride its arm whole at a half-turn */
const RAISE_GAIN = (1 - CONFIG.render.character.joints.follow) * Math.PI / (Math.PI - CONFIG.render.character.joints.raise.from);

/** the share of its arm's turn a cap takes (`joints.follow`, `joints.raise`),
 *  from the turn's quaternion `w` (the cosine of half its angle): `follow`
 *  while the arm swings low, and past `raise.from` a fixed share more of each
 *  radian, so a deltoid rides a raised arm rather than jutting out beside
 *  the chest, and never turns faster than `follow + RAISE_GAIN` times its
 *  arm, since a cap that catches up in a frame flicks. It is all of the turn
 *  at a half-turn: the turn is read the short way round, so its axis flips
 *  as an arm held over the head sways across 180°, and any share short of
 *  the whole lands the cap on the other side — 2π × what it lacks, in a frame */
export function capShare(w: number): number {
  const J = CONFIG.render.character.joints;
  const angle = 2 * Math.acos(Math.min(1, Math.abs(w)));
  if (angle <= J.raise.from) return J.follow;
  return Math.min(1, J.follow + RAISE_GAIN * (angle - J.raise.from) / angle);
}

/** 1 where a cap follows the bone (`FOLLOWS`), read as its self weld is written */
const CAPPED: Uint8Array = (() => {
  const a = new Uint8Array(BONE_NAMES.length);
  for (const name of BONE_NAMES) { const of = BONES[name].follow; if (of !== undefined) a[BONE_NAMES.indexOf(of)] = 1; }
  return a;
})();

export const WELDS: readonly Weld[] = BONE_NAMES.flatMap((name, child) => {
  const d = BONES[name];
  if (!d.weld || d.parent === undefined) return [];
  if (d.weld !== 'parent' && d.rot) throw new Error(`body.ts: ${name} turns its own end, and a base turn would twist it`);
  const up = BONES[d.parent];
  return [{ parent: BONE_NAMES.indexOf(d.parent), child, kind: d.weld, parentUp: d.pivot[1] > up.offset[1], childUp: d.offset[1] < 0 }];
});

/** a cap and the sibling whose turn it takes a share of (`BoneDef.follow`) */
export interface Follow { bone: number; of: number }

export const FOLLOWS: readonly Follow[] = BONE_NAMES.flatMap((name, bone) => {
  const of = BONES[name].follow;
  return of === undefined ? [] : [{ bone, of: BONE_NAMES.indexOf(of) }];
});

/** Each weld's turn into the ends it turns, for a body whose bones' turns off
 *  rest (base⁻¹ taken out, as FK composed them) are `local`, four floats a
 *  bone. The parent's end turns by H, half the child's turn; the child's by H⁻¹
 *  in its own frame, which is H in the parent's — so a `both` weld's ends land
 *  on one plane, a `parent` weld's end goes halfway after its child and a `self`
 *  weld's comes halfway back. Stored negated, the mark of a welded end
 *  (`shapebox.ts`), into the instance arrays at block `at`. */
export function weldInto(local: Float32Array, up: Float32Array, down: Float32Array, at: number): void {
  for (let k = 0; k < WELDS.length; k++) {
    const w = WELDS[k];
    const o = w.child * 4;
    let x = local[o], y = local[o + 1], z = local[o + 2], s = local[o + 3];
    // the short way round, then halfway to none: H = normalize(q + 1)
    if (s < 0) { x = -x; y = -y; z = -z; s = -s; }
    // a self-welded bone with a cap over it turns its end back only as far
    // as the cap did not follow: the cap covers the rest, and an arm raised
    // over the head would otherwise fold its top out from under the cap
    if (w.kind === 'self' && CAPPED[w.child]) {
      const left = 1 - capShare(s);
      const half = Math.acos(Math.min(1, s)) * left;
      const sin0 = Math.sqrt(Math.max(0, 1 - s * s));
      const k2 = sin0 > 1e-9 ? Math.sin(half) / sin0 : 0;
      x *= k2; y *= k2; z *= k2; s = Math.cos(half);
    }
    s += 1;
    const n = 1 / Math.sqrt(x * x + y * y + z * z + s * s);
    x *= n; y *= n; z *= n; s *= n;
    if (w.kind !== 'self') {
      const p = (at + w.parent) * 4;
      const pa = w.parentUp ? up : down;
      pa[p] = -x; pa[p + 1] = -y; pa[p + 2] = -z; pa[p + 3] = -s;
    }
    if (w.kind !== 'parent') {
      const c = (at + w.child) * 4;
      const ca = w.childUp ? up : down;
      ca[c] = x; ca[c + 1] = y; ca[c + 2] = z; ca[c + 3] = -s;
    }
  }
}

/** The LIT bones, in table order: the eyes and the mouth, drawn unlit in their
 *  own mesh, `LIT_N` a body; each one's share of its kind's eye colour. All sit
 *  on the head, so they leave with it. */
export const LIT: readonly number[] = BONE_NAMES.flatMap((n, i) => (BONES[n].color === 'eye' || BONES[n].color === 'mouth' ? [i] : []));
export const LIT_N = LIT.length;
export const LIT_GLOW: Float32Array = Float32Array.from(LIT, (i) => (BONES[BONE_NAMES[i]].color === 'mouth' ? CONFIG.render.character.face.mouth : 1));

/** parent index per bone, −1 for the root; topological, which every chain walk relies on */
export const PARENT: Int16Array = (() => {
  const a = new Int16Array(BONE_NAMES.length);
  BONE_NAMES.forEach((n, i) => {
    const parent = BONES[n].parent;
    a[i] = parent === undefined ? -1 : BONE_NAMES.indexOf(parent);
  });
  return a;
})();

export function kindSkeleton(def: ZombieDef, outfit?: Outfit): Skeleton {
  return compileSkeleton(def.height, def.girth, mergeMorph(def.plan, outfit?.morph));
}

/** the skeleton a look is worn on: its size, morph, bevel and build's frame */
export const bearerSkeleton = (look: Look): Skeleton =>
  compileSkeleton(look.build.height, look.build.girth, look.morph, look.build.bevel ?? 1, look.build.frame);

/** a bone's shape into the shaped box's attribute, with `kind` (1 cloth, 2 skin) */
export function shapeInto(sk: Skeleton, i: number, kind: number, out: Float32Array, at: number): void {
  out[at * 4] = sk.shape[i * 3];
  out[at * 4 + 1] = sk.shape[i * 3 + 1];
  out[at * 4 + 2] = sk.shape[i * 3 + 2];
  out[at * 4 + 3] = kind;
}

/** a bone's box as drawn: `box` at `at`, closed at its joints (`closeJoints`) */
export function boxMatrix(sk: Skeleton, i: number, out: Matrix4): Matrix4 {
  out.makeScale(sk.box[i * 3], sk.box[i * 3 + 1], sk.box[i * 3 + 2]);
  return out.setPosition(sk.at[i * 3], sk.at[i * 3 + 1], sk.at[i * 3 + 2]);
}

/** a bone's box at scale 1: its centre (from the pivot) and size */
export interface Box { offset: readonly number[]; size: readonly number[] }

/** A point stated round a box on `bone` at scale 1 — the table's, or `from` —
 *  moved onto this skeleton's box: its offset from the box's centre stretched by
 *  the skeleton's size over that one's, axis by axis, so what is laid out on one
 *  chest (a pack's harness, a garment's patch) lies on a deep chest and a slim
 *  one alike. An axis with no size on either keeps the point at the scale. */
export function onBox(sk: Skeleton, bone: number, at: readonly number[], out: V3, from?: Box): V3 {
  const d = BONES[BONE_NAMES[bone]];
  const centre = from?.offset ?? d.offset;
  const size = from?.size ?? d.geom;
  for (let a = 0; a < 3; a++) {
    const size0 = size[a];
    const size1 = sk.size[bone * 3 + a];
    out[a] = size0 > 0 && size1 > 0
      ? sk.offset[bone * 3 + a] + (at[a] - centre[a]) * size1 / size0
      : at[a] * axisScale(sk, a);
  }
  return out;
}

/** a skeleton's scale on axis `a`: its height's up the bone, and its girth's across */
const axisScale = (sk: Skeleton, a: number): number => (a === 1 ? sk.scale : sk.scale * sk.girth);

/** A gear box laid onto the wearer (`Look.gear`): stated round its bone's box as
 *  the look cut it (`Look.cut`, else its own morph before the frame), moved onto
 *  this skeleton's box (`onBox`) and stretched with it, so a patch cut for one
 *  chest lies on the wearer's and a band round a limb grows with the limb.
 *  `pos` and `size` in the bone's frame, world units. */
export function gearOn(sk: Skeleton, look: Look, g: Gear, pos: V3, size: V3): void {
  const i = B[g.bone];
  const d = BONES[g.bone];
  const m = look.morph?.[g.bone];
  const cut = look.cut?.[g.bone] ?? (m?.hide ? NONE : m?.size ?? d.geom);
  onBox(sk, i, g.offset, pos, { offset: m?.offset ?? d.offset, size: cut });
  for (let a = 0; a < 3; a++) {
    const size1 = sk.size[i * 3 + a];
    size[a] = g.size[a] * (cut[a] > 0 && size1 > 0 ? size1 / cut[a] : axisScale(sk, a));
  }
}

/** hip to knee to ankle: the chain the root's height and the stride are read off */
const LEG_BASE = -BONES.shinL.pivot[1] - BONES.footL.pivot[1];

export interface Skeleton {
  n: number;
  parent: Int16Array;
  pivot: Float32Array;
  /** the box gear, packs and anchors are laid on: the table's, morphed and framed */
  offset: Float32Array;
  size: Float32Array;
  /** …and the box DRAWN: that one closed at its joints and fitted to the box it
   *  welds to (`closeJoints`), its taper in `shape` */
  at: Float32Array;
  box: Float32Array;
  rot: Float32Array;
  hasRot: Uint8Array;
  /** colour slot per bone (`SLOTS`), −1 a fixed colour, −2 an eye, −3 the mouth (`LIT`) */
  slot: Int8Array;
  fixed: Uint32Array;
  /** taper x, taper z, and bevel in world units at this scale, per bone */
  shape: Float32Array;
  scale: number;
  /** the width multiplier on `scale` across a bone (x and z) */
  girth: number;
  /** the root's height above the soles, off the leg chain so a morph's legs still stand */
  root: number;
  /** the leg against the table's: the stride scales with it, or short legs' feet slide */
  leg: number;
}

/** Compile the table at a size: `height` scales every length, `girth` the boxes and
 *  lateral pivots, `morph` reshapes bones by name (metres at scale 1; geometry only)
 *  and `bevel` scales every bevel (a machine is crisp). `frame` scales bones by name
 *  (a build's, `Look.build.frame`) about each one's own pivot, its box and the
 *  pivots of what hangs from it, so a shorter limb keeps its joints and a wider
 *  chest carries the arms out; an anchored child rides the framed box already. */
export function compileSkeleton(
  height = BODY_HEIGHT, girth = 1, morph?: Record<string, BoneMorph>, bevel = 1, frame?: Readonly<Record<string, readonly number[]>>,
): Skeleton {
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
    at: new Float32Array(n * 3),
    box: new Float32Array(n * 3),
    scale: s,
    girth,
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
    const own = frame?.[name];
    const hung = !anchor && d.parent !== undefined ? frame?.[d.parent] : undefined;
    sk.pivot[i * 3] = pivot[0] * g * (hung?.[0] ?? 1);
    sk.pivot[i * 3 + 1] = pivot[1] * s * (hung?.[1] ?? 1);
    sk.pivot[i * 3 + 2] = pivot[2] * g * (hung?.[2] ?? 1);
    // an anchored pivot rides its parent's box, compiled already (parents come first)
    if (anchor && p >= 0) {
      for (let k = 0; k < 3; k++) sk.pivot[i * 3 + k] += sk.offset[p * 3 + k] + anchor[k] * sk.size[p * 3 + k];
    }
    sk.offset[i * 3] = offset[0] * g * (own?.[0] ?? 1);
    sk.offset[i * 3 + 1] = offset[1] * s * (own?.[1] ?? 1);
    sk.offset[i * 3 + 2] = offset[2] * g * (own?.[2] ?? 1);
    sk.size[i * 3] = size[0] * g * (own?.[0] ?? 1);
    sk.size[i * 3 + 1] = size[1] * s * (own?.[1] ?? 1);
    sk.size[i * 3 + 2] = size[2] * g * (own?.[2] ?? 1);
    sk.shape[i * 3] = taper?.[0] ?? 0;
    sk.shape[i * 3 + 1] = taper?.[1] ?? 0;
    sk.shape[i * 3 + 2] = (m?.bevel ?? d.bevel ?? 0) * s * bevel;
    const r = d.rot ?? [0, 0, 0, 1];
    sk.rot.set(r, i * 4);
    sk.hasRot[i] = d.rot ? 1 : 0;
    if (d.color === 'eye') sk.slot[i] = -2;
    else if (d.color === 'mouth') sk.slot[i] = -3;
    else if (typeof d.color === 'number') { sk.slot[i] = -1; sk.fixed[i] = d.color; }
    else sk.slot[i] = SLOT[d.color];
  });
  // the root stands the soles on the road, whatever the morph made of the legs
  const foot = B.footL;
  const legY = sk.pivot[B.pelvis * 3 + 1] + sk.pivot[B.thighL * 3 + 1] + sk.pivot[B.shinL * 3 + 1]
    + sk.pivot[foot * 3 + 1] + sk.offset[foot * 3 + 1] - sk.size[foot * 3 + 1] / 2;
  sk.root = -legY;
  sk.leg = (-sk.pivot[B.shinL * 3 + 1] - sk.pivot[foot * 3 + 1]) / (LEG_BASE * s);
  closeJoints(sk);
  return sk;
}

const JOINTS = CONFIG.render.character.joints;

/** The drawn box, closed at every weld. A table leaves a morph's joint short or
 *  long of its pivot (a foot hung below its shin, a belly above its pelvis), so
 *  here the parent's end runs to the child's pivot; a `both` or `self` child's end
 *  starts at it, and a `parent` child's end reaches `overlap` past it, inside the
 *  parent, since that end keeps its bevel. Then a `both` weld's two ends take one
 *  cross-section, the mean of theirs, by resizing the drawn box across and
 *  refitting its taper, so a chest runs into its belly without a ledge. Along Y
 *  only; the ends' centres are the pivots the table puts under them. */
function closeJoints(sk: Skeleton): void {
  sk.at.set(sk.offset);
  sk.box.set(sk.size);
  // an end of bone i, along its Y: move the +Y (up) or −Y end to y, the other kept
  const endAt = (i: number, up: boolean, y: number): void => {
    const c = sk.at[i * 3 + 1];
    const h = sk.box[i * 3 + 1] / 2;
    if (h <= 0) return;
    const lo = up ? c - h : y;
    const hi = up ? y : c + h;
    if (hi <= lo) return;
    sk.at[i * 3 + 1] = (lo + hi) / 2;
    sk.box[i * 3 + 1] = hi - lo;
  };
  const overlap = JOINTS.overlap * sk.scale;
  for (let k = 0; k < WELDS.length; k++) {
    const w = WELDS[k];
    const pivotY = sk.pivot[w.child * 3 + 1];
    if (w.kind !== 'self') endAt(w.parent, w.parentUp, pivotY);
    endAt(w.child, w.childUp, w.kind === 'parent' ? (w.childUp ? overlap : -overlap) : 0);
  }
  // each box's two end widths across x and z, off its taper (shapebox.ts: the scale
  // at the −Y end is 1 + min(t, 0), at the +Y end 1 − max(t, 0))
  const n = sk.n;
  const ends = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 2; a++) {
      const t = sk.shape[i * 3 + a];
      const size = sk.box[i * 3 + a * 2];
      ends[i * 4 + a * 2] = size * (1 + Math.min(t, 0));
      ends[i * 4 + a * 2 + 1] = size * (1 - Math.max(t, 0));
    }
  }
  const want = new Float32Array(n * 4).fill(NaN);
  for (let k = 0; k < WELDS.length; k++) {
    const w = WELDS[k];
    if (w.kind !== 'both') continue;
    const pe = w.parentUp ? 1 : 0;
    const ce = w.childUp ? 1 : 0;
    for (let a = 0; a < 2; a++) {
      const pw = ends[w.parent * 4 + a * 2 + pe];
      const cw = ends[w.child * 4 + a * 2 + ce];
      if (pw <= 0 || cw <= 0) continue;
      want[w.parent * 4 + a * 2 + pe] = want[w.child * 4 + a * 2 + ce] = (pw + cw) / 2;
    }
  }
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 2; a++) {
      const lo = Number.isNaN(want[i * 4 + a * 2]) ? ends[i * 4 + a * 2] : want[i * 4 + a * 2];
      const hi = Number.isNaN(want[i * 4 + a * 2 + 1]) ? ends[i * 4 + a * 2 + 1] : want[i * 4 + a * 2 + 1];
      if (lo === ends[i * 4 + a * 2] && hi === ends[i * 4 + a * 2 + 1]) continue;
      sk.box[i * 3 + a * 2] = Math.max(lo, hi);
      sk.shape[i * 3 + a] = hi < lo ? 1 - hi / lo : -(1 - lo / hi);
    }
  }
}

// ── the detachable parts ──
// A part is a subtree off PARENT, so a bone added under a hand leaves with it. The
// arms are what the living give up; the head a kill's alone (lit eyes are the tell
// a body runs). An arm leaves at the shoulder: the cap is its sibling and stays as
// the stump. The sim never learns this table exists.

export interface PartDef {
  key: 'armL' | 'armR' | 'head' | 'shield';
  /** FK root of the chain; a detached part flies in its frame */
  root: number;
  bones: number[];
  mask: number;
  /** may come off a body still walking */
  live: boolean;
}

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
  // the warden's shield (`ZombieDef.guard`): the one bone on `back`, which
  // leaves a living body when the guard breaks and lies flat where it lands.
  // Unsized on every other kind, so there is nothing to throw
  part('shield', 'back', true),
];

/** the widest part: the pool reserves this many slots per part */
export const PART_BONES_MAX = Math.max(...PARTS.map((p) => p.bones.length));
