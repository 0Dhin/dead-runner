// The grown trees (`render/set/grow.ts`): headless, like the dresser they
// feed. What a test can hold — the budget, the foot, the spread, the crown —
// and the one piece of maths a limb needs to be a box. What it looks like
// is `npm run shots`' park stills.
import { describe, expect, it } from 'vitest';
import { type Quat, qAxisAngle, qMul, qRotate } from '../src/math.ts';
import { RECIPES, type TreeKind, dirToYawRoll, growTree } from '../src/render/set/grow.ts';
import type { PropBox } from '../src/render/set/props.ts';

const KINDS = Object.keys(RECIPES) as TreeKind[];
const BARK = 0x3a3028;
const LIGHT = 0x4a3d30;

/** a box's turn: its yaw, then its roll, then its spin, as the dresser turns it */
const turnOf = (b: PropBox): Quat => qMul(qMul(qAxisAngle([0, 1, 0], b.yaw ?? 0), qAxisAngle([0, 0, 1], b.roll ?? 0)), qAxisAngle([0, 1, 0], b.spin ?? 0));

/** a box's lowest and highest points, turned by its own yaw, roll and spin */
function span(b: PropBox): { bottom: number; top: number } {
  const q = turnOf(b);
  const v: [number, number, number] = [0, 0, 0];
  let bottom = Infinity;
  let top = -Infinity;
  for (let k = 0; k < 8; k++) {
    qRotate(q, (k & 1 ? 0.5 : -0.5) * b.size[0], (k & 2 ? 0.5 : -0.5) * b.size[1], (k & 4 ? 0.5 : -0.5) * b.size[2], v);
    bottom = Math.min(bottom, b.at[1] + v[1]);
    top = Math.max(top, b.at[1] + v[1]);
  }
  return { bottom, top };
}

describe('a grown tree', () => {
  it('is the same tree for the same seed, and another for another', () => {
    for (const kind of KINDS) {
      const a = growTree(kind, 7, BARK, LIGHT);
      const b = growTree(kind, 7, BARK, LIGHT);
      const c = growTree(kind, 8, BARK, LIGHT);
      expect(a.boxes).toEqual(b.boxes);
      expect(a.boxes).not.toEqual(c.boxes);
    }
  });

  it('spends its budget and no more, and grows in a few milliseconds', () => {
    for (const kind of KINDS) {
      const R = RECIPES[kind];
      for (const seed of [1, 2, 3, 4]) {
        const t0 = performance.now();
        const { boxes } = growTree(kind, seed, BARK, LIGHT);
        expect(performance.now() - t0, `${kind} grow time`).toBeLessThan(40);
        const bark = boxes.filter((b) => !b.leaf);
        const leaves = boxes.filter((b) => b.leaf);
        expect(bark.length, `${kind} ${seed} bark`).toBeLessThanOrEqual(R.budget + (R.flare ? 2 : 0));
        expect(bark.length, `${kind} ${seed} bark`).toBeGreaterThanOrEqual(Math.min(R.budget, 4));
        expect(leaves.length, `${kind} ${seed} leaves`).toBeLessThanOrEqual(R.leaves);
        if (R.leaves) expect(leaves.length, `${kind} ${seed} leaves`).toBeGreaterThanOrEqual(R.leaves - 2);
      }
    }
  });

  it('stands on its foot and reaches its height', () => {
    for (const kind of KINDS) {
      for (const seed of [1, 2, 3, 4]) {
        const R = RECIPES[kind];
        const { boxes } = growTree(kind, seed, BARK, LIGHT);
        let bottom = Infinity;
        let top = -Infinity;
        for (const b of boxes) {
          const s = span(b);
          bottom = Math.min(bottom, s.bottom);
          top = Math.max(top, s.top);
        }
        expect(bottom, `${kind} ${seed} foot`).toBeGreaterThan(-0.12);
        expect(bottom, `${kind} ${seed} foot`).toBeLessThan(0.12);
        expect(top, `${kind} ${seed} top`).toBeGreaterThan(R.height * 0.7);
        expect(top, `${kind} ${seed} top`).toBeLessThan(R.height * 1.15);
      }
    }
  });

  it('spreads: a bare tree is a spread of limbs from above, not a pole', () => {
    for (const seed of [1, 2, 3, 4]) {
      const R = RECIPES.bare;
      const { boxes } = growTree('bare', seed, BARK, LIGHT);
      let reach = 0;
      for (const b of boxes) reach = Math.max(reach, Math.hypot(b.at[0], b.at[2]));
      expect(reach, `bare ${seed} reach`).toBeGreaterThan(R.crown.rx * R.height * 0.5);
    }
  });

  it('keeps its leaves in the crown, and its crown is the recipe\'s', () => {
    for (const kind of KINDS) {
      const R = RECIPES[kind];
      if (!R.leaves) continue;
      for (const seed of [1, 2, 3, 4]) {
        const { boxes, crown } = growTree(kind, seed, BARK, LIGHT);
        expect(crown.at[1]).toBeCloseTo(R.crown.cy * R.height);
        expect(crown.rx).toBeCloseTo(R.crown.rx * R.height);
        for (const b of boxes) {
          if (!b.leaf) continue;
          const d = Math.hypot(b.at[0] / crown.rx, (b.at[1] - crown.at[1]) / crown.ry, b.at[2] / crown.rx);
          expect(d, `${kind} ${seed} leaf in crown`).toBeLessThan(1.35);
          expect(b.color).toBe('paint');
        }
      }
    }
  });

  it('runs its limbs thin, welds each to the one it carries on into on one plane, and never twists them', () => {
    const v: [number, number, number] = [0, 0, 0];
    const end = (b: PropBox, sign: number, turn: Quat | undefined): { at: [number, number, number]; n: [number, number, number] } => {
      const q = turnOf(b);
      qRotate(q, 0, (sign * b.size[1]) / 2, 0, v);
      const at: [number, number, number] = [b.at[0] + v[0], b.at[1] + v[1], b.at[2] + v[2]];
      // the end's face, outward, turned by its weld about the end's centre
      qRotate(turn ? qMul(q, turn) : q, 0, sign, 0, v);
      return { at, n: [v[0], v[1], v[2]] };
    };
    let welds = 0;
    for (const kind of KINDS) {
      for (const seed of [1, 2, 3, 4]) {
        const limbs = growTree(kind, seed, BARK, LIGHT).boxes.filter((b) => b.bark && !b.leaf);
        for (const b of limbs) {
          const [tx, tz] = b.taper ?? [0, 0];
          expect(tx, `${kind} ${seed}: a limb runs thin, never thick`).toBeGreaterThanOrEqual(0);
          expect(tx).toBeLessThanOrEqual(0.8);
          expect(tz).toBe(tx);
        }
        for (const p of limbs.filter((b) => b.bark?.up)) {
          const top = end(p, 1, p.bark!.up);
          const kids = limbs.filter((c) => c.bark?.down && Math.hypot(...end(c, -1, undefined).at.map((x, i) => x - top.at[i])) < 1e-6);
          expect(kids.length, `${kind} ${seed}: a weld has one limb on its far side`).toBe(1);
          const foot = end(kids[0], -1, kids[0].bark!.down);
          // the two faces lie on one plane: turned half the bend each, they face each other
          for (let i = 0; i < 3; i++) expect(top.n[i] + foot.n[i], `${kind} ${seed}: the faces meet`).toBeCloseTo(0, 6);
          // …and the bend is all the weld closes: the child's frame is its parent's swung, not twisted
          const rel = qMul([-turnOf(p)[0], -turnOf(p)[1], -turnOf(p)[2], turnOf(p)[3]], turnOf(kids[0]));
          expect(rel[1], `${kind} ${seed}: no twist`).toBeCloseTo(0, 6);
          welds++;
        }
      }
    }
    expect(welds).toBeGreaterThan(40);
  });

  it('turns a direction into the yaw and roll boxQuat turns +y to', () => {
    // the dresser's composition, verbatim: yaw about up, then roll about z
    const v: [number, number, number] = [0, 0, 0];
    let s = 17;
    const rnd = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 - 0.5; };
    for (let k = 0; k < 60; k++) {
      const dx = rnd();
      const dy = rnd();
      const dz = rnd();
      const l = Math.hypot(dx, dy, dz) || 1;
      const [yaw, roll] = dirToYawRoll(dx, dy, dz);
      const q = qMul(qAxisAngle([0, 1, 0], yaw), qAxisAngle([0, 0, 1], roll));
      qRotate(q, 0, 1, 0, v);
      expect(v[0]).toBeCloseTo(dx / l, 5);
      expect(v[1]).toBeCloseTo(dy / l, 5);
      expect(v[2]).toBeCloseTo(dz / l, 5);
    }
    expect(dirToYawRoll(0, 1, 0)).toEqual([0, 0]);
  });
});
