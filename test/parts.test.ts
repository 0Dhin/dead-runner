// Dismemberment's table, held headless. A detached part must be a closed
// subtree of the bone table (one that leaves a child behind hangs a hand in
// the air), and what the living give up versus what only a kill takes is a
// rule (`PARTS[..].live`). The arms come off at the shoulder: the cap is a
// sibling of the arm, not its parent, so it stays as the stump.

import { Matrix4, Quaternion, Vector3 } from 'three';
import { composeBones } from './bones.ts';
import { describe, expect, it } from 'vitest';
import { CONFIG, type ZombieType } from '../src/config.ts';
import { B, BONES, BONE_NAMES, LIT, PARENT, PARTS, PART_BONES_MAX, kindSkeleton, type Skeleton } from '../src/render/body.ts';
import {
  POSTURES, SWING_MAX, armDrift, breakSigOf, corpsePose, flattenCorpse,
  gaitPose, gaitSigOf, idlePose, lungePose, makePose, posturePose, type Pose, type Posture,
} from '../src/render/gait.ts';

const D = CONFIG.render.dismember;
const TYPES: ZombieType[] = ['walker', 'runner', 'brute', 'warden'];

/** every body a kind can be: its plan under each of its outfits — the
 *  skeletons the puppets draw (`Puppets`' looks), not the bare table */
function bodiesOf(t: ZombieType): Skeleton[] {
  const def = CONFIG.zombies[t];
  return def.outfits.map((o) => kindSkeleton(def, o));
}

/** How far a part's chain reaches along each axis of its own flight frame —
 *  `Parts.lie`'s measurement, which is what `Parts.flatten` classifies. */
function extents(part: typeof PARTS[number], sk: Skeleton, world: Matrix4[]): [number, number, number] {
  const frame = new Matrix4().compose(
    new Vector3().setFromMatrixPosition(world[part.root]),
    new Quaternion().setFromRotationMatrix(world[part.root]),
    new Vector3(1, 1, 1),
  ).invert();
  const m = new Matrix4(), box = new Matrix4();
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const b of part.bones) {
    if (sk.slot[b] <= -2) continue; // an eye or the mouth is drawn from the other mesh
    box.makeScale(sk.size[b * 3], sk.size[b * 3 + 1], sk.size[b * 3 + 2]);
    box.setPosition(sk.offset[b * 3], sk.offset[b * 3 + 1], sk.offset[b * 3 + 2]);
    m.multiplyMatrices(world[b], box).premultiply(frame);
    const e = m.elements;
    for (let k = 0; k < 3; k++) {
      const half = 0.5 * (Math.abs(e[k]) + Math.abs(e[4 + k]) + Math.abs(e[8 + k]));
      lo[k] = Math.min(lo[k], e[12 + k] - half);
      hi[k] = Math.max(hi[k], e[12 + k] + half);
    }
  }
  return [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
}

/** the poses a body can be in on the frame a limb leaves it */
const POSES: Record<string, (a: Pose, po: Posture) => void> = {
  walk(a, po) {
    gaitPose(a, {
      phase: 1.1, swing: SWING_MAX * 0.82, swingN: 1, fwdFrac: 1, latFrac: 0,
      kneeBase: po.kneeBase, thighBias: po.thighBias, lean: po.lean, limp: gaitSigOf(3).limp,
    });
    posturePose(a, po, gaitSigOf(3), 0.7);
    armDrift(a, gaitSigOf(3), 2.3, 1.1, po.forearmPlay);
  },
  reach(a, po) {
    gaitPose(a, {
      phase: 1.1, swing: SWING_MAX * 0.82, swingN: 1, fwdFrac: 1, latFrac: 0,
      kneeBase: po.kneeBase, thighBias: po.thighBias, lean: po.lean, limp: gaitSigOf(3).limp,
    });
    posturePose(a, po, gaitSigOf(3), 1);
    lungePose(a, 1);
  },
  idle(a, po) {
    idlePose(a, 2.3, gaitSigOf(3).breakOff, po.kneeBase);
    posturePose(a, po, gaitSigOf(3), 0.35);
  },
  corpse(a) {
    corpsePose(a, gaitSigOf(3));
    flattenCorpse(a, 1);
  },
};

describe('the detachable parts', () => {
  it('every part is a closed subtree: nothing leaves without its parent, nothing stays under what left', () => {
    for (const p of PARTS) {
      const inPart = new Set(p.bones);
      expect(p.bones[0]).toBe(p.root);
      for (const b of p.bones) {
        if (b === p.root) continue;
        expect(inPart.has(PARENT[b]), `${BONE_NAMES[b]} of ${p.key} leaves without its parent`).toBe(true);
      }
      // the closure the other way: no bone OUTSIDE the part hangs off one inside
      for (let b = 0; b < BONE_NAMES.length; b++) {
        if (inPart.has(b) || PARENT[b] < 0) continue;
        expect(inPart.has(PARENT[b]), `${BONE_NAMES[b]} stays behind under ${p.key}`).toBe(false);
      }
    }
  });

  it('masks say exactly what the bone lists say, and no two parts share a bone', () => {
    let all = 0;
    for (const p of PARTS) {
      const m = p.bones.reduce((acc, b) => acc | (1 << b), 0);
      expect(p.mask).toBe(m);
      expect(all & p.mask).toBe(0);
      all |= p.mask;
      expect(p.bones.length).toBeLessThanOrEqual(PART_BONES_MAX);
    }
  });

  it('an arm leaves at the shoulder, and the shoulder cap stays as the stump', () => {
    for (const key of ['armL', 'armR'] as const) {
      const p = PARTS.find((q) => q.key === key)!;
      const side = key === 'armL' ? 'L' : 'R';
      // the whole limb goes: upper arm, forearm, hand and every finger
      for (const bone of ['arm', 'foreArm', 'hand', 'fingers', 'thumb']) {
        expect(p.bones, `${bone}${side} stayed behind`).toContain(B[`${bone}${side}`]);
      }
      // …and the cap does not, because it hangs off the chest, not the arm
      expect(p.bones).not.toContain(B[`shoulder${side}`]);
      expect(BONES[`shoulder${side}`].parent).toBe('chest');
      expect(BONES[`arm${side}`].parent).toBe('chest');
    }
  });

  it('the living give up arms; the head, and the eyes and mouth with it, is a kill\'s alone', () => {
    for (const p of PARTS) {
      const hasEye = p.bones.some((b) => LIT.includes(b));
      if (p.live) expect(hasEye, `${p.key} may leave a living body and carries an eye`).toBe(false);
    }
    const head = PARTS.find((p) => p.key === 'head')!;
    expect(head.live).toBe(false);
    expect(head.bones).toContain(B.eyeL);
    expect(head.bones).toContain(B.eyeR);
    expect(PARTS.filter((p) => p.live).length).toBeGreaterThanOrEqual(2);
  });

  // How a thrown arm lies: by `Parts.flatten`'s thin-axis rule when the elbow
  // is bent (an L with no single length), or by its length rule when it hangs
  // straight (a stick, as the brute's big arm and a pressed corpse's are) —
  // never by neither, where the face-down rule would stand it on its elbow. A
  // fact about the gait and the bone table: move `Posture.elbow` or the arm's
  // proportions far enough and neither rule fires.
  it('an arm off a LIVING body is an L or a stick, never neither', () => {
    const seen: string[] = [];
    for (const t of TYPES) {
      const sk = bodiesOf(t)[0];
      const po = POSTURES[t];
      for (const [name, build] of Object.entries(POSES)) {
        const a = makePose();
        build(a, po);
        const world = composeBones(sk, a);
        for (const p of PARTS) {
          if (p.key === 'head' || p.key === 'shield') continue;
          const d = extents(p, sk, world);
          const max = Math.max(...d);
          const min = Math.min(...d);
          const mid = d[0] + d[1] + d[2] - max - min;
          const where = `${t} ${name} ${p.key}`;
          seen.push(where);
          if (name === 'corpse') {
            // the press straightens a limb: it is a stick again, and the
            // LENGTH rule is what lays it down
            expect(max, `${where}: no clear length`).toBeGreaterThan(mid * 1.5);
          } else {
            const ell = min * 1.5 < mid && max < mid * 1.5;
            const stick = max > mid * 1.5;
            expect(ell || stick, `${where}: neither an L nor a stick, so it settles on its elbow`).toBe(true);
          }
        }
      }
    }
    expect(seen.length).toBe(TYPES.length * Object.keys(POSES).length * 2);
  });

  // The shield is one bone off the chest: on the kind that carries one it is
  // a plate, which the thin-axis rule lays flat; on every other kind the bone
  // is unsized, so there is nothing to throw.
  it('the shield is a plate on the Warden and nothing on anyone else', () => {
    const shield = PARTS.find((p) => p.key === 'shield')!;
    expect(shield.bones).toEqual([B.back]);
    expect(shield.live).toBe(true);
    for (const t of TYPES) {
      const sk = bodiesOf(t)[0];
      const a = makePose();
      POSES.walk(a, POSTURES[t]);
      const d = extents(shield, sk, composeBones(sk, a));
      const max = Math.max(...d);
      const min = Math.min(...d);
      const mid = d[0] + d[1] + d[2] - max - min;
      if (CONFIG.zombies[t].guard) {
        expect(min * 1.5, `${t}: the shield has a clearly thin axis`).toBeLessThan(mid);
        expect(max, `${t}: …and no clear length, so it lands on its face`).toBeLessThan(mid * 1.5);
      } else {
        expect(max, `${t} carries no shield`).toBe(0);
      }
    }
  });

  // …and the head must NOT be caught by either rule, or a thrown head would
  // be forced onto one chosen face instead of keeping the way it fell
  it('a head is stubby: neither rule takes it', () => {
    const head = PARTS.find((p) => p.key === 'head')!;
    for (const t of TYPES) for (const sk of bodiesOf(t)) {
      const a = makePose();
      POSES.walk(a, POSTURES[t]);
      const d = extents(head, sk, composeBones(sk, a));
      const max = Math.max(...d), min = Math.min(...d);
      const mid = d[0] + d[1] + d[2] - max - min;
      expect(max, `${t} head has a length`).toBeLessThan(mid * 1.5);
      expect(min * 1.5, `${t} head has a thickness`).toBeGreaterThanOrEqual(mid);
    }
  });

  it('the break rolls are pure in (id, gen) and land in range', () => {
    for (const [id, gen] of [[0, 0], [7, 3], [31, 12], [12, 99]]) {
      const a = breakSigOf(id, gen);
      expect(a).toEqual(breakSigOf(id, gen));
      for (const k of ['head', 'extra', 'toss', 'spin'] as const) {
        expect(a[k]).toBeGreaterThanOrEqual(0);
        expect(a[k]).toBeLessThan(1);
      }
    }
    // …and gen matters: the same slot killed twice does not break the same way
    expect(breakSigOf(5, 1).head).not.toBe(breakSigOf(5, 2).head);
  });

  it('the dismember row is sane', () => {
    expect(D.pool).toBeGreaterThan(0);
    expect(Number.isInteger(D.pool)).toBe(true);
    for (const k of ['launch', 'launchPerKnock', 'up', 'upVary', 'gravity', 'spin', 'bounce', 'settle', 'eyeFade'] as const) {
      expect(Number.isFinite(D[k]), k).toBe(true);
    }
    expect(D.headChance).toBeGreaterThanOrEqual(0);
    expect(D.headChance).toBeLessThanOrEqual(1);
    expect(D.extra).toBeGreaterThanOrEqual(0);
    expect(D.extra).toBeLessThanOrEqual(1);
  });
});
