// How a survivor moves: every role its own way on its feet, on show and at a
// cleared board; a person's build and traits folded into a manner the same way
// every time; each pose a clean overlay that rests at nothing; a free hand
// brought to the body with the arm clear of it; and a machine's footfall a
// short tuned step, never the static a held hiss reads as.

import { Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BUILD_KINDS, CONFIG, PLAIN_MANNER, type Body, type BuildKind, type Habit, type Look, type Motion, type RoleKind } from '../src/config.ts';
import { SOUNDS, STEP_STRIDE, STEPS } from '../src/config/audio.ts';
import { featuresOf, lookOf, mannerOf } from '../src/meta/look.ts';
import { mix, person, type Person } from '../src/meta/people.ts';
import { B, BONE_NAMES, bearerSkeleton, type Skeleton } from '../src/render/body.ts';
import {
  FRONT, POLE_HOLD, POLE_OUT, cheerPose, cheerReach, easeTurn, habitPose, habitReach, idleReach, palmAt, reachOver, restPose, showHold, showIdlePose, showPose, solveArm, type Reach,
} from '../src/render/bearer.ts';
import { makePose } from '../src/render/gait.ts';
import { smoothstep } from '../src/math.ts';
import { composeBones } from './bones.ts';

const ROLES = Object.keys(CONFIG.roles) as RoleKind[];
const HABITS: Habit[] = ['strap', 'shoulder', 'flex', 'yawn'];

describe('a role moves its own way', () => {
  it('every role steps, idles on show and cheers unlike every other', () => {
    for (const field of ['step', 'show', 'cheer'] as const) {
      const seen = new Set(ROLES.map((r) => CONFIG.roles[r].motion[field]));
      expect(seen.size, field).toBe(ROLES.length);
    }
  });

  it('a machine steps in stop-motion and jolts; a person slumps', () => {
    for (const r of ROLES) {
      const m = CONFIG.roles[r].motion;
      const machine = CONFIG.roles[r].kinds.includes('robot');
      expect(m.step === 'tick', r).toBe(machine);
      expect(m.loss, r).toBe(machine ? 'jolt' : 'slump');
    }
  });
});

describe('a person\'s manner', () => {
  it('is their build\'s weight with no traits, and folds each trait the same way every time', () => {
    expect(mannerOf(1)).toEqual(PLAIN_MANNER);
    expect(mannerOf(1.3).weight).toBe(1.3);
    expect(mannerOf(1, ['deadeye', 'broad'])).toEqual(mannerOf(1, ['deadeye', 'broad']));
    // a deadeye is stiller than a person, a scrounger more restless
    expect(mannerOf(1, ['deadeye']).restless).toBeLessThan(1);
    expect(mannerOf(1, ['scrounger']).restless).toBeGreaterThan(1);
    // hard to kill is not bowed by a lost ball; a broad body is heavier on its feet
    expect(mannerOf(1, ['tough']).stoic).toBe(true);
    expect(mannerOf(1.1, ['broad']).weight).toBeGreaterThan(1.1);
    // the night owl is slow before midnight, the early riser after it
    expect(mannerOf(1, ['owl']).drowsy).toBe('before');
    expect(mannerOf(1, ['lark']).drowsy).toBe('after');
  });

  it('every build has a weight, the heavy the heaviest and the lean the lightest', () => {
    const w = Object.values(CONFIG.people.builds).map((b) => b.weight);
    expect(Math.max(...w)).toBe(CONFIG.people.builds.heavy.weight);
    expect(Math.min(...w)).toBe(CONFIG.people.builds.lean.weight);
  });
});

describe('the poses', () => {
  const clean = (p: Float32Array, at: string): void => {
    for (let i = 0; i < p.length; i++) expect(Number.isFinite(p[i]), `${at} [${i}]`).toBe(true);
  };
  const still = (p: Float32Array): boolean => p.every((v) => v === 0);

  it('every idle, habit and cheer is a finite overlay, and nothing at all at rest', () => {
    const kinds = ROLES.map((r) => CONFIG.roles[r].motion);
    for (const u of [0, 0.3, 0.5, 0.8, 1]) {
      for (const m of kinds) {
        const a = makePose();
        showIdlePose(a, m.show as Motion['show'], u, 1, 2.3);
        clean(a, `${m.show} at ${u}`);
        const b = makePose();
        cheerPose(b, m.cheer, u, 1);
        clean(b, `${m.cheer} at ${u}`);
        const r = makePose();
        showIdlePose(r, m.show, u, 0, 2.3);
        cheerPose(r, m.cheer, u, 0);
        expect(still(r), `${m.show} and ${m.cheer} at rest`).toBe(true);
      }
      for (const h of HABITS) {
        const a = makePose();
        habitPose(a, h, u, 1);
        clean(a, `${h} at ${u}`);
        const r = makePose();
        habitPose(r, h, u, 0);
        expect(still(r), `${h} at rest`).toBe(true);
      }
    }
  });
});

describe('a free hand near the body', () => {
  // The rig's own solve (`reachOver`, `solveArm`, `palmAt`) on every build of
  // every body a role is drawn in, then how deep the arm sinks into the
  // trunk and the head past where it sinks hanging at rest. The deepest ball
  // that fits inside both boxes is the depth. Under the shoulder's cap an
  // arm meets the chest as a joint does; below it, it stays out.
  const ARMPIT = { from: 0.2, allow: 0.025 };
  const BELOW = { from: 0.45, allow: 0.01 };
  const TRUNK = [B.chest, B.belly, B.pelvis, B.neck, B.head];

  /** signed distance to a bone's drawn box (tapered, rounded), in its frame */
  const sd = (sk: Skeleton, i: number, p: Vector3): number => {
    const hy = sk.box[i * 3 + 1] / 2;
    const f = Math.min(1, Math.max(0, (p.y - sk.at[i * 3 + 1] + hy) / (2 * hy || 1)));
    const end = (t: number): number => (1 + Math.min(t, 0)) * (1 - f) + (1 - Math.max(t, 0)) * f;
    const hx = (sk.box[i * 3] / 2) * end(sk.shape[i * 3]);
    const hz = (sk.box[i * 3 + 2] / 2) * end(sk.shape[i * 3 + 1]);
    const r = Math.min(sk.shape[i * 3 + 2], hx, hy, hz);
    const qx = Math.abs(p.x - sk.at[i * 3]) - (hx - r);
    const qy = Math.abs(p.y - sk.at[i * 3 + 1]) - (hy - r);
    const qz = Math.abs(p.z - sk.at[i * 3 + 2]) - (hz - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
  /** how deep bone a (below `from` of its length from the top) sinks into bone b */
  const sunk = (sk: Skeleton, w: Matrix4[], a: number, b: number, from = 0): number => {
    const inv = new Matrix4().copy(w[b]).invert();
    const p = new Vector3();
    const q = new Vector3();
    let best = 0;
    for (let ix = 0; ix < 7; ix++) for (let iy = 0; iy < 13; iy++) for (let iz = 0; iz < 7; iz++) {
      const fy = iy / 12 - 0.5;
      if (fy > 0.5 - from) continue;
      p.set(sk.at[a * 3] + (ix / 6 - 0.5) * sk.box[a * 3], sk.at[a * 3 + 1] + fy * sk.box[a * 3 + 1], sk.at[a * 3 + 2] + (iz / 6 - 0.5) * sk.box[a * 3 + 2]);
      const da = sd(sk, a, p);
      if (da > 0) continue;
      best = Math.max(best, Math.min(-da, -sd(sk, b, q.copy(p).applyMatrix4(w[a]).applyMatrix4(inv))));
    }
    return best;
  };

  type Kind = 'show' | 'cheer' | Habit;
  const reach = (): Reach => ({ bone: -1, x: 0, y: 0, z: 0, out: 0, pole: [0, -1, 0], palm: false, w: 0 });
  interface Drawn { sk: Skeleton; w: Matrix4[]; ball: Vector3 | null; wrist: [Vector3, Vector3]; wants: [Vector3, number][] }

  /** the arms as the rig draws them (`PaddleRig`'s compose): on show the ball
   *  in the left hand, or both bare ones, a keeper's pat or an idle's or a
   *  habit's reach with the right; a cheer the left, off the shield's handle
   *  before him (held at 1 − k, its elbow out) */
  const drawn = (look: Look, kind: Kind, u: number, k: number, bare: boolean): Drawn => {
    const sk = bearerSkeleton(look);
    const M = look.motion;
    const a = makePose();
    const clock = 0.37 + u;
    const rL = reach();
    const rR = reach();
    if (kind === 'cheer') { restPose(a, 0, M); cheerPose(a, M.cheer, u, k); cheerReach(rL, M.cheer, k, clock); }
    else if (kind === 'show') { showPose(a, 0, M); showIdlePose(a, M.show, u, k, clock); idleReach(rR, M.show, u, k); }
    else { showPose(a, 0, M); habitPose(a, kind, u, k); habitReach(rR, kind, u, k); }
    let w = composeBones(sk, a);
    const hands = [new Vector3(), new Vector3()];
    let ball: Vector3 | null = null;
    let weights: [number, number];
    let poles: [readonly number[], readonly number[]];
    /** whether a hand's own target is ON something: the ball */
    let holds: [boolean, boolean];
    const aims: [Vector3 | null, Vector3 | null] = [null, null];
    if (kind === 'cheer') {
      hands[0].set(-0.25, -0.3, -0.4).applyMatrix4(w[B.chest]);
      weights = [1 - k, 0];
      poles = [POLE_OUT, POLE_OUT];
      holds = [false, false];
    } else {
      const pat = kind === 'show' && M.show === 'pat' ? k : 0;
      const lets = kind === 'show' ? M.show !== 'pat' : true;
      ball = new Vector3();
      showHold(sk, bare, pat, 0, 0.5, ball, hands[0], hands[1]);
      weights = [1, bare ? 1 - (lets ? k : 0) : pat];
      poles = [POLE_HOLD, pat > 0 ? FRONT : POLE_HOLD];
      holds = [true, bare || pat > 0];
      aims[0] = ball;
      aims[1] = bare || pat > 0 ? ball : null;
    }
    const wants: [Vector3, number][] = [];
    const palm = [0, 0];
    const chest = new Matrix4().copy(w[B.chest]).invert();
    ([[B.armL, B.foreArmL, B.handL, rL], [B.armR, B.foreArmR, B.handR, rR]] as const).forEach(([arm, fore, hand, r], side) => {
      const pole = [...poles[side]];
      const weight = reachOver(sk, w, r, arm, hands[side], weights[side], pole);
      palm[side] = weight;
      if (r.w > 0 && r.palm) aims[side] = new Vector3(sk.offset[r.bone * 3], sk.offset[r.bone * 3 + 1], sk.offset[r.bone * 3 + 2]).applyMatrix4(w[r.bone]);
      if (weight <= 0) return;
      // a hand on the ball, the chest or a strap gets there; one thrown at the air may fall short
      if (r.w > 0 ? r.palm : holds[side]) wants.push([hands[side].clone(), weight]);
      const t = hands[side].clone().applyMatrix4(chest);
      solveArm(a, sk, arm, fore, hand, t.x, t.y, t.z, side === 0 ? -pole[0] : pole[0], pole[1], pole[2], weight);
    });
    w = composeBones(sk, a);
    // a palm turned to what it holds as far as its arm is solved, the hand's children riding it
    ([[B.foreArmL, B.handL], [B.foreArmR, B.handR]] as const).forEach(([fore, hand], side) => {
      const aim = aims[side];
      if (!aim || palm[side] <= 0) return;
      const pivot = new Vector3(sk.pivot[hand * 3], sk.pivot[hand * 3 + 1], sk.pivot[hand * 3 + 2]);
      const qAim = new Quaternion();
      palmAt(w[fore], pivot, aim, qAim);
      const q = new Quaternion().setFromRotationMatrix(new Matrix4().copy(w[fore]).invert().multiply(w[hand])).slerp(qAim, palm[side]);
      const was = w[hand].clone();
      w[hand].multiplyMatrices(w[fore], new Matrix4().compose(pivot, q, new Vector3(1, 1, 1)));
      for (let i = 0; i < w.length; i++) if (sk.parent[i] === hand) w[i].multiplyMatrices(w[hand], was.clone().invert().multiply(w[i]));
    });
    const wrist = [B.handL, B.handR].map((h) => new Vector3().setFromMatrixPosition(w[h])) as [Vector3, Vector3];
    return { sk, w, ball, wrist, wants };
  };

  it('holds the ball and reaches the chest, the brow and the air with the elbows out, never an arm through the body, on every build', () => {
    const bodies = (role: RoleKind): Body[] => (CONFIG.roles[role].kinds.includes('robot') ? ['unit', 'endo'] : ['masc', 'fem']);
    // a habit is a trait's, and every trait with one is a person's
    const cases: [RoleKind, Kind][] = [...ROLES.flatMap((r) => [[r, 'show'], [r, 'cheer']] as [RoleKind, Kind][]), ...HABITS.map((h): [RoleKind, Kind] => ['sentry', h])];
    const ARMS = [[B.armL, B.foreArmL, B.handL, B.fingersL], [B.armR, B.foreArmR, B.handR, B.fingersR]] as const;
    let seen = 0;
    for (const [role, kind] of cases) {
      for (const body of bodies(role)) {
        const builds = new Map<BuildKind, Person>();
        for (let i = 0; i < 3000 && builds.size < BUILD_KINDS.length; i++) {
          const p = person(mix(0xb0d, i), { kind: body === 'unit' || body === 'endo' ? 'robot' : 'human', body, role });
          builds.set(featuresOf(p).build, builds.get(featuresOf(p).build) ?? p);
        }
        for (const [build, p] of builds) {
          const look = lookOf(p);
          for (const bare of kind === 'cheer' ? [false] : [false, true]) {
            // the arms it moves: a cheer the left; on show both, the ball in hand
            const arms = kind === 'cheer' ? [ARMS[0]] : ARMS;
            const parts = arms.flatMap(([arm, fore, hand, fingers]): [string, number, number, number][] => [
              [`${BONE_NAMES[arm]} (the armpit)`, arm, ARMPIT.from, ARMPIT.allow],
              ...[arm, fore, hand, fingers].map((b): [string, number, number, number] => [BONE_NAMES[b], b, b === arm ? BELOW.from : 0, BELOW.allow]),
            ]);
            for (const u of [0.1, 0.3, 0.45, 0.62, 0.66, 0.8]) {
              // what the arms sink hanging, as the table's rest pose leaves them
              const rest = drawn(look, kind === 'cheer' ? 'cheer' : 'show', u, 0, false);
              const a0 = makePose();
              (kind === 'cheer' ? restPose : showPose)(a0, 0, look.motion);
              const hung = composeBones(rest.sk, a0);
              const hanging = TRUNK.map((into) => parts.map(([, bone, from]) => sunk(rest.sk, hung, bone, into, from)));
              for (const k of [0.35, 0.7, 1]) {
                const d = drawn(look, kind, u, k, bare);
                const at = `${role} ${kind}${bare ? ' bare' : ''} (${body} ${build}) at ${u}, ${k}`;
                TRUNK.forEach((into, t) => parts.forEach(([name, bone, from, allow], j) => {
                  expect(sunk(d.sk, d.w, bone, into, from) - hanging[t][j], `${at}: ${name} into ${BONE_NAMES[into]}`).toBeLessThanOrEqual(allow);
                }));
                // the ball clear of the trunk, and a hand wholly given to a place gets there
                if (d.ball) {
                  for (const into of [B.chest, B.belly, B.pelvis]) {
                    const q = d.ball.clone().applyMatrix4(new Matrix4().copy(d.w[into]).invert());
                    expect(sd(d.sk, into, q), `${at}: the ball into ${BONE_NAMES[into]}`).toBeGreaterThanOrEqual(CONFIG.ball.r);
                  }
                }
                for (const [want, weight] of d.wants) {
                  if (weight < 1) continue;
                  const got = Math.min(d.wrist[0].distanceTo(want), d.wrist[1].distanceTo(want));
                  expect(got, `${at}: a hand short of its place`).toBeLessThan(0.02);
                }
                seen++;
              }
            }
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(900);
  }, 60_000);

  it('a stretch goes up the front and back down it, never out the side and round the back, on every build', () => {
    // The rig's own loop, frame by frame (`PaddleRig`): the pose eased toward
    // the habit's, the arms as turns (`easeTurn`), then the hand's reach
    // solved and written back. The arm must rise before him: level, it
    // points forward, not out the side; no part of it goes behind him; and
    // no frame turns it by a jump.
    const dt = 1 / 60;
    const T = CONFIG.render.hero.show.idle.time;
    let seen = 0;
    for (const body of ['masc', 'fem'] as Body[]) {
      const builds = new Map<BuildKind, Person>();
      for (let i = 0; i < 3000 && builds.size < BUILD_KINDS.length; i++) {
        const p = person(mix(0x5a7, i), { kind: 'human', body, role: 'sentry' });
        builds.set(featuresOf(p).build, builds.get(featuresOf(p).build) ?? p);
      }
      for (const [build, p] of builds) {
        const look = lookOf(p);
        const sk = bearerSkeleton(look);
        const M = look.motion;
        const a = makePose();
        const r = reach();
        const ease = 1 - Math.exp(-M.ease * dt);
        const at = `${body} ${build}`;
        let level = 0;
        let prev: Vector3 | null = null;
        for (let f = 0; f <= Math.round(T / dt) + 30; f++) {
          const u = (f * dt) / T;
          const k = u > 0 && u < 1 ? smoothstep(u / 0.2) * (1 - smoothstep((u - 0.8) / 0.2)) : 0;
          const t = makePose();
          showPose(t, f * dt, M);
          habitPose(t, 'yawn', u, k);
          habitReach(r, 'yawn', u, k);
          for (let i = 0; i < t.length; i++) {
            const b = (i / 3) | 0;
            if (b !== B.armL && b !== B.armR) a[i] += (t[i] - a[i]) * ease;
          }
          easeTurn(a, t, B.armL, ease);
          easeTurn(a, t, B.armR, ease);
          let w = composeBones(sk, a);
          const hand = new Vector3();
          const pole = [...POLE_HOLD];
          const weight = reachOver(sk, w, r, B.armR, hand, 0, pole);
          hand.applyMatrix4(new Matrix4().copy(w[B.chest]).invert());
          solveArm(a, sk, B.armR, B.foreArmR, B.handR, hand.x, hand.y, hand.z, pole[0], pole[1], pole[2], weight);
          w = composeBones(sk, a);
          const chest = new Matrix4().copy(w[B.chest]).invert();
          const along = (bone: number): Vector3 => new Vector3(0, -1, 0).transformDirection(chest.clone().multiply(w[bone]));
          const arm = along(B.armR);
          for (const bone of [B.armR, B.foreArmR]) {
            expect(along(bone).z, `${at}: ${BONE_NAMES[bone]} behind him at ${u.toFixed(2)}`).toBeLessThan(0.05);
          }
          if (Math.abs(arm.y) < 0.35) {
            expect(-arm.z, `${at}: the arm level at ${u.toFixed(2)} points more out the side than before him`).toBeGreaterThan(Math.abs(arm.x));
            level++;
          }
          if (prev) expect(prev.angleTo(arm), `${at}: a jump at ${u.toFixed(2)}`).toBeLessThan(0.2);
          prev = arm;
        }
        // it passed level on the way up and on the way down
        expect(level, at).toBeGreaterThan(2);
        seen++;
      }
    }
    expect(seen).toBeGreaterThanOrEqual(4);
  });

  it('weighs nothing at rest', () => {
    const r: Reach = { bone: -1, x: 0, y: 0, z: 0, out: 0, pole: [0, -1, 0], palm: false, w: 0 };
    for (const role of ROLES) {
      const m = CONFIG.roles[role].motion;
      for (const u of [0, 0.5, 1]) {
        idleReach(r, m.show, u, 0);
        expect(r.w, m.show).toBe(0);
        cheerReach(r, m.cheer, 0, u);
        expect(r.w, m.cheer).toBe(0);
      }
    }
    for (const h of HABITS) {
      habitReach(r, h, 0.5, 0);
      expect(r.w, h).toBe(0);
    }
  });
});

describe('a machine\'s feet', () => {
  it('are a short, low, tuned step heard every other stride, with no hiss', () => {
    const def = SOUNDS[STEPS.relief];
    expect(STEP_STRIDE.relief).toBeGreaterThan(1);
    expect(def.layers.some((l) => l.kind === 'tone' && l.tuned)).toBe(true);
    for (const l of def.layers) {
      expect(l.kind === 'noise' && l.color === 'white', 'a white hiss').toBe(false);
      if (l.kind === 'tone') expect(l.freq, 'a whine').toBeLessThan(1000);
      if (l.kind === 'noise') expect(l.freq, 'a hiss').toBeLessThan(1000);
      if (l.kind !== 'pings') expect(l.decay, 'a ring that outlasts the stride').toBeLessThan(0.15);
    }
  });
});
