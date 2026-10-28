// The characters, held in seven places: the shaped box (a box that bevels and
// tapers in the vertex shader is a box when it does neither), the welds (every
// joint closed as drawn, and a bent joint's ends on one ring), the body plans
// (a reshaped kind still stands on the road with every bone it names), the
// outfits (every look is a complete set of colours and cloth), the cloth's
// spring (it settles, overshoots, and a hitch cannot kick it out of true),
// the builds (a frame keeps every limb jointed and the arms beside the
// trunk), and the packs (fitted to whoever wears one, and clear of what a
// machine stands on its shoulder). The picture is `npm run studio`'s and
// `npm run shots`'.

import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BUILD_KINDS, CONFIG, ZOMBIE_TYPES, type Body, type BuildKind } from '../src/config.ts';
import { featuresOf, lookOf } from '../src/meta/look.ts';
import { mix, person, type Person } from '../src/meta/people.ts';
import { SAMPLE_PEOPLE } from './helpers.ts';
import {
  B, BONES, BONE_COUNT, BONE_NAMES, FOLLOWS, SLOT, SLOTS, WELDS, bearerSkeleton, bearerSlots, bearerSurface, capShare, clothesOf, compileSkeleton, kindSkeleton, onBox, weldInto, type Skeleton, type V3,
} from '../src/render/body.ts';
import { restPose, showPose } from '../src/render/bearer.ts';
import { looksOf, rolledHair, rolledLook, rolledWear, wornSkin, wornWrap } from '../src/render/puppet.ts';
import { clothSpring, makePose, swingPiece, type Pose } from '../src/render/gait.ts';
import { composeBones } from './bones.ts';
import { shapedBoxGeometry } from '../src/render/shapebox.ts';

/** someone of every build a body may have, in the role asked for */
function everyBuild(body: Body, role: Person['role'] = 'sentry'): Person[] {
  const seen = new Map<BuildKind, Person>();
  for (let i = 0; i < 2000 && seen.size < BUILD_KINDS.length; i++) {
    const p = person(mix(0xb0d, i), { kind: body === 'unit' || body === 'endo' ? 'robot' : 'human', body, role });
    const b = featuresOf(p).build;
    if (!seen.has(b)) seen.set(b, p);
  }
  return [...seen.values()];
}

describe('the shaped box', () => {
  const g = shapedBoxGeometry();
  const pos = g.attributes.position.array as Float32Array;
  const nor = g.attributes.normal.array as Float32Array;
  const ins = g.attributes.inset.array as Float32Array;
  const idx = g.index!.array;

  it('is a box\'s own 24 vertices and 44 triangles: six faces, twelve edges, eight corners', () => {
    expect(g.attributes.position.count).toBe(24);
    expect(idx.length / 3).toBe(12 + 24 + 8);
    for (let i = 0; i < 24; i++) {
      for (let k = 0; k < 3; k++) expect(Math.abs(pos[i * 3 + k])).toBeCloseTo(0.5);
      // an inset points along the face and never off it
      const n = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
      const s = [ins[i * 3], ins[i * 3 + 1], ins[i * 3 + 2]];
      expect(n[0] * s[0] + n[1] * s[1] + n[2] * s[2]).toBeCloseTo(0);
    }
  });

  it('with no bevel, the edges and corners have no area: it draws exactly a box', () => {
    const area = (t: number): number => {
      const [a, b, c] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
      const e1 = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]);
      const e2 = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]);
      const x = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      return Math.hypot(x[0], x[1], x[2]) / 2;
    };
    let faces = 0;
    for (let t = 0; t < idx.length / 3; t++) {
      if (t < 12) faces += area(t);
      else expect(area(t), `stitch triangle ${t}`).toBeCloseTo(0, 9);
    }
    expect(faces).toBeCloseTo(6); // six unit faces
  });

  it('with a bevel, every triangle faces OUT, so culling keeps the outside', () => {
    // pull every vertex in along its face by a bevel, as the shader does
    const b = 0.1;
    const at = (v: number): number[] => [0, 1, 2].map((k) => pos[v * 3 + k] - ins[v * 3 + k] * b);
    for (let t = 0; t < idx.length / 3; t++) {
      const [A, Bv, C] = [at(idx[t * 3]), at(idx[t * 3 + 1]), at(idx[t * 3 + 2])];
      const e1 = [Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]];
      const e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const mid = [(A[0] + Bv[0] + C[0]) / 3, (A[1] + Bv[1] + C[1]) / 3, (A[2] + Bv[2] + C[2]) / 3];
      expect(n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2], `triangle ${t}`).toBeGreaterThan(0);
    }
  });
});

describe('the welds', () => {
  const byKind = (kind: string): string[] => WELDS.filter((w) => w.kind === kind).map((w) => BONE_NAMES[w.child]).sort();

  it('join the knees, elbows and spine both ways, turn the ankles and wrists from above, and the arms back under their caps', () => {
    expect(byKind('both')).toEqual(['belly', 'chest', 'foreArmL', 'foreArmR', 'shinL', 'shinR']);
    expect(byKind('parent')).toEqual(['footL', 'footR', 'handL', 'handR']);
    expect(byKind('self')).toEqual(['armL', 'armR']);
    expect(FOLLOWS.map((f) => `${BONE_NAMES[f.bone]}→${BONE_NAMES[f.of]}`).sort()).toEqual(['shoulderL→armL', 'shoulderR→armR']);
    // a box welded at both ends welds them apart
    const belly = B.belly;
    const ends = WELDS.filter((w) => w.parent === belly || w.child === belly)
      .map((w) => (w.parent === belly ? w.parentUp : w.childUp));
    expect(ends.sort()).toEqual([false, true]);
  });

  it('close every joint as drawn, whatever the kind or the build, and leave the box gear is laid on alone', () => {
    const skeletons: [string, Skeleton][] = [
      ...ZOMBIE_TYPES.map((t): [string, Skeleton] => [t, kindSkeleton(CONFIG.zombies[t])]),
      ...(['masc', 'fem', 'unit', 'endo'] as Body[]).flatMap((b) => everyBuild(b).map((p, i): [string, Skeleton] => [`${b} ${i}`, bearerSkeleton(lookOf(p))])),
    ];
    const overlap = CONFIG.render.character.joints.overlap;
    for (const [who, sk] of skeletons) {
      const end = (i: number, up: boolean): number => sk.at[i * 3 + 1] + (up ? 0.5 : -0.5) * sk.box[i * 3 + 1];
      // the end's width across axis a, through the taper (shapebox.ts)
      const width = (i: number, a: number, up: boolean): number => {
        const t = sk.shape[i * 3 + a];
        return sk.box[i * 3 + a * 2] * (up ? 1 - Math.max(t, 0) : 1 + Math.min(t, 0));
      };
      for (const w of WELDS) {
        const at = `${who}: ${BONE_NAMES[w.child]}`;
        if (sk.box[w.child * 3 + 1] === 0 || sk.box[w.parent * 3 + 1] === 0) continue;
        const pivot = sk.pivot[w.child * 3 + 1];
        if (w.kind !== 'self') expect(end(w.parent, w.parentUp), `${at}, its parent's end`).toBeCloseTo(pivot, 5);
        const reach = w.kind === 'parent' ? (w.childUp ? 1 : -1) * overlap * sk.scale : 0;
        expect(end(w.child, w.childUp), `${at}, its own end`).toBeCloseTo(reach, 5);
        if (w.kind === 'both') {
          for (const a of [0, 1]) expect(width(w.parent, a, w.parentUp), `${at}, across ${a}`).toBeCloseTo(width(w.child, a, w.childUp), 5);
        }
      }
      // a bone no joint closes is drawn as the box gear is laid on
      const closed = new Set(WELDS.flatMap((w) => [w.parent, w.child]));
      for (let i = 0; i < BONE_COUNT; i++) {
        if (closed.has(i)) continue;
        for (let a = 0; a < 3; a++) {
          expect(sk.box[i * 3 + a], `${who}: ${BONE_NAMES[i]}`).toBe(sk.size[i * 3 + a]);
          expect(sk.at[i * 3 + a], `${who}: ${BONE_NAMES[i]}`).toBe(sk.offset[i * 3 + a]);
        }
      }
    }
  });

  it('turn a bent joint\'s ends onto one ring, or halfway after it, and mark them welded', () => {
    const local = new Float32Array(BONE_COUNT * 4);
    const up = new Float32Array(BONE_COUNT * 4);
    const down = new Float32Array(BONE_COUNT * 4);
    const turn = (q: Quaternion, x: Vector3): Vector3 => x.clone().applyQuaternion(q);
    const stored = (arr: Float32Array, bone: number): Quaternion => {
      const o = bone * 4;
      expect(arr[o + 3], 'a welded end is stored negated').toBeLessThan(0);
      return new Quaternion(-arr[o], -arr[o + 1], -arr[o + 2], -arr[o + 3]);
    };
    const bends: [number, number, number][] = [[0, 0, 0], [-1.9, 0, 0], [0.7, 0.4, -0.2], [2.6, -0.3, 0.5], [-0.4, 1.2, 0.9]];
    for (const [x, y, z] of bends) {
      const q = new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
      for (let i = 0; i < BONE_COUNT; i++) q.toArray(local, i * 4);
      up.fill(0);
      down.fill(0);
      weldInto(local, up, down, 0);
      for (const w of WELDS) {
        const at = `${BONE_NAMES[w.child]} at ${[x, y, z]}`;
        // a point of the ring round the joint, in the joint's plane
        for (const ring of [new Vector3(0.06, 0, 0.07), new Vector3(-0.05, 0, 0.02)]) {
          // where the child's own end would be, carried into the parent's frame by q
          const onChild = turn(q, ring);
          if (w.kind === 'both') {
            const H = stored(w.parentUp ? up : down, w.parent);
            const Hc = stored(w.childUp ? up : down, w.child);
            expect(turn(q, turn(Hc, ring)).distanceTo(turn(H, ring)), at).toBeLessThan(1e-5);
          } else if (w.kind === 'parent') {
            // halfway: turned twice, the parent's end is where the child's is
            const H = stored(w.parentUp ? up : down, w.parent);
            expect(turn(H, turn(H, ring)).distanceTo(onChild), at).toBeLessThan(1e-5);
            expect((w.childUp ? up : down)[w.child * 4 + 3], `${at}, the child's end kept`).toBe(0);
          } else {
            // halfway back: the child's end, carried out by q, is half its turn
            // — of what its cap did not follow, where a cap covers it
            const capped = FOLLOWS.some((f) => f.of === w.child);
            const qs = capped ? new Quaternion().slerp(q, 1 - capShare(q.w)) : q;
            const Hc = stored(w.childUp ? up : down, w.child);
            const half = turn(qs, turn(Hc, ring));
            expect(turn(qs, turn(Hc, half)).distanceTo(turn(qs, ring)), at).toBeLessThan(1e-5);
            expect((w.parentUp ? up : down)[w.parent * 4 + 3], `${at}, the parent's end kept`).toBe(0);
          }
        }
      }
    }
  });
});

describe('the body plans', () => {
  it('every bone a plan or an outfit names is a bone the table has', () => {
    for (const t of ZOMBIE_TYPES) {
      const def = CONFIG.zombies[t];
      for (const bone of Object.keys(def.plan)) expect(B[bone], `${t} plan: ${bone}`).toBeDefined();
      for (const o of def.outfits) {
        for (const bone of Object.keys(o.morph ?? {})) expect(B[bone], `${t} ${o.name}: ${bone}`).toBeDefined();
      }
    }
  });

  it('every body stands ON the road: its soles at zero, whatever its legs were made', () => {
    for (const t of ZOMBIE_TYPES) {
      const def = CONFIG.zombies[t];
      for (const o of def.outfits) {
        const sk = kindSkeleton(def, o);
        // walk the leg down from the root: pelvis, hip, knee, ankle, sole
        const f = B.footL;
        const sole = sk.root + sk.pivot[B.pelvis * 3 + 1] + sk.pivot[B.thighL * 3 + 1] + sk.pivot[B.shinL * 3 + 1]
          + sk.pivot[f * 3 + 1] + sk.offset[f * 3 + 1] - sk.size[f * 3 + 1] / 2;
        expect(sole, `${t} ${o.name}`).toBeCloseTo(0, 6);
        expect(sk.leg, `${t} ${o.name}`).toBeGreaterThan(0.6);
      }
    }
  });

  it('the three kinds are three BODIES, not one mannequin at three sizes', () => {
    // the shape a kind is read by, as ratios that height and girth cannot
    // fake: the brute's shoulders against its hips, the walker's reach
    // against its legs, the runner's legs against its trunk
    const plain = (t: typeof ZOMBIE_TYPES[number]) => kindSkeleton(CONFIG.zombies[t]);
    const span = (t: typeof ZOMBIE_TYPES[number]) => {
      const sk = plain(t);
      return (sk.pivot[B.shoulderR * 3] * 2 + sk.size[B.shoulderR * 3]) / sk.size[B.pelvis * 3];
    };
    const reach = (t: typeof ZOMBIE_TYPES[number]) => {
      const sk = plain(t);
      const arm = -sk.pivot[B.foreArmL * 3 + 1] - sk.pivot[B.handL * 3 + 1] + sk.size[B.handL * 3 + 1] + sk.size[B.fingersL * 3 + 1];
      return arm / (sk.leg * sk.scale);
    };
    const legs = (t: typeof ZOMBIE_TYPES[number]) => {
      const sk = plain(t);
      return sk.root / (sk.size[B.chest * 3 + 1] + sk.size[B.belly * 3 + 1]);
    };
    expect(span('brute')).toBeGreaterThan(span('walker') * 1.15);
    expect(reach('walker')).toBeGreaterThan(reach('runner') * 1.1);
    expect(legs('runner')).toBeGreaterThan(legs('walker') * 1.1);
    expect(legs('brute')).toBeLessThan(legs('walker'));
  });

  it('the face rides the head: however a plan sizes it, the eyes are on its front and inside its width', () => {
    // the anchor rule (`BoneDef.anchor`): the face is stated FROM the head's
    // box, so no plan has to say again where each feature sits
    for (const t of ZOMBIE_TYPES) {
      for (const o of CONFIG.zombies[t].outfits) {
        const sk = kindSkeleton(CONFIG.zombies[t], o);
        const h = B.head;
        const front = sk.offset[h * 3 + 2] - sk.size[h * 3 + 2] / 2;
        for (const eye of [B.eyeL, B.eyeR]) {
          const at = `${t} ${o.name}`;
          expect(Math.abs(sk.pivot[eye * 3 + 2] - front), `${at}: eye off the face`).toBeLessThan(0.02);
          expect(Math.abs(sk.pivot[eye * 3]), at).toBeLessThan(sk.size[h * 3] / 2);
          expect(Math.abs(sk.pivot[eye * 3 + 1] - sk.offset[h * 3 + 1]), at).toBeLessThan(sk.size[h * 3 + 1] / 2);
        }
        // …and a tie hangs from the chest's own front
        const c = B.chest;
        const chestFront = sk.offset[c * 3 + 2] - sk.size[c * 3 + 2] / 2;
        if (!o.morph?.strap?.anchor) expect(Math.abs(sk.pivot[B.strap * 3 + 2] - chestFront), `${t} ${o.name}`).toBeLessThan(0.02);
      }
    }
  });

  it('a cloth bone is ZERO in the table: a body that says nothing about it has none', () => {
    for (const bone of ['hair', 'strap', 'tail']) {
      expect(BONES[bone].geom, bone).toEqual([0, 0, 0]);
      const sk = compileSkeleton();
      expect(sk.size[B[bone] * 3] + sk.size[B[bone] * 3 + 1] + sk.size[B[bone] * 3 + 2]).toBe(0);
    }
  });

  it('a mask still fits: the part masks are one 32-bit word', () => {
    expect(BONE_COUNT).toBeLessThanOrEqual(32);
  });
});

describe('the outfits', () => {
  it('every outfit is a whole look: colours that are colours, and at least one colourway', () => {
    const hex = (c: unknown): boolean => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c <= 0xffffff;
    for (const t of ZOMBIE_TYPES) {
      const def = CONFIG.zombies[t];
      expect(def.outfits.length, t).toBeGreaterThan(0);
      for (const o of def.outfits) {
        const at = `${t} ${o.name}`;
        expect(o.weight, at).toBeGreaterThan(0);
        expect(o.top.length, at).toBeGreaterThan(0);
        for (const c of o.top) expect(hex(c), at).toBe(true);
        for (const p of [o.bottom, o.shin, o.shoes, o.hair, o.accent, o.coat]) {
          if (p === undefined || p === 'top' || p === 'skin' || p === 'bottom' || p === 'natural') continue;
          expect(hex(p), `${at}: ${String(p)}`).toBe(true);
        }
      }
    }
    for (const c of CONFIG.hair) expect(hex(c)).toBe(true);
  });

  it('no cloth is RED: red is the breach line\'s and the eyes\'', () => {
    // a colour whose red channel dominates both others by half again is red
    const red = (c: number): boolean => {
      const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
      return r > 90 && r > g * 1.5 && r > b * 1.5;
    };
    for (const t of ZOMBIE_TYPES) {
      for (const o of CONFIG.zombies[t].outfits) {
        for (const c of [...o.top, o.bottom, o.shin, o.shoes, o.hair, o.accent, o.coat]) {
          if (typeof c === 'number') expect(red(c), `${t} ${o.name}: ${c.toString(16)}`).toBe(false);
        }
      }
    }
  });

  it('the looks fit the per-block index (a byte)', () => {
    let looks = 0;
    for (const t of ZOMBIE_TYPES) for (const o of CONFIG.zombies[t].outfits) looks += o.top.length;
    expect(looks).toBeLessThan(256);
    expect(CONFIG.hair.length).toBeLessThan(256);
  });

  it('every slot a bone names is a slot', () => {
    for (const [name, d] of Object.entries(BONES)) {
      if (typeof d.color === 'string' && d.color !== 'eye' && d.color !== 'mouth') expect(SLOTS, name).toContain(d.color);
    }
    expect(SLOT.skin).toBe(0);
  });
});

describe('the builds', () => {
  const people = (['masc', 'fem'] as const).flatMap((body) => everyBuild(body));

  it('meets every build a person\'s body may have', () => {
    for (const body of ['masc', 'fem'] as const) {
      const builds = new Set(people.filter((p) => p.body === body).map((p) => featuresOf(p).build));
      for (const [b, w] of Object.entries(CONFIG.people.bodies[body].builds)) if (w) expect(builds.has(b as BuildKind), `${body} ${b}`).toBe(true);
    }
  });

  it('keeps every limb jointed: an arm still meets its elbow and a thigh its knee, however the build scales them', () => {
    for (const p of people) {
      const sk = bearerSkeleton(lookOf(p));
      const at = `${p.body} ${featuresOf(p).build}`;
      for (const [limb, joint] of [[B.armL, B.foreArmL], [B.armR, B.foreArmR], [B.thighL, B.shinL], [B.thighR, B.shinR]]) {
        const end = sk.offset[limb * 3 + 1] - sk.size[limb * 3 + 1] / 2;
        expect(Math.abs(end - sk.pivot[joint * 3 + 1]), `${at}: bone ${limb} short of its joint`).toBeLessThan(1e-6);
      }
    }
  });

  it('hangs the arms off the chest\'s sides: a broad or heavy chest carries them out', () => {
    for (const p of people) {
      const look = lookOf(p);
      const sk = bearerSkeleton(look);
      const kx = look.build.frame?.chest?.[0] ?? 1;
      const plain = compileSkeleton(look.build.height, look.build.girth, look.morph, look.build.bevel ?? 1);
      expect(sk.pivot[B.armR * 3] / plain.pivot[B.armR * 3], `${p.body} ${featuresOf(p).build}`).toBeCloseTo(kx, 6);
      expect(sk.pivot[B.shoulderL * 3] / plain.pivot[B.shoulderL * 3]).toBeCloseTo(kx, 6);
    }
  });

  it('an arm hanging easy clears the belly, or meets it no deeper than its own rounded edge', () => {
    /** how far the arms' inner edges at the elbow stand off the belly's side, in the belly's frame */
    const clear = (sk: Skeleton, a: Pose): number => {
      const w = composeBones(sk, a);
      const inv = new Matrix4().copy(w[B.belly]).invert();
      const half = sk.size[B.belly * 3] / 2;
      let min = Infinity;
      for (const [arm, sgn] of [[B.armL, -1], [B.armR, 1]]) {
        const p = new Vector3(sk.offset[arm * 3] - sgn * sk.size[arm * 3] / 2, sk.offset[arm * 3 + 1] - sk.size[arm * 3 + 1] / 2, 0)
          .applyMatrix4(w[arm]).applyMatrix4(inv);
        min = Math.min(min, Math.abs(p.x) - half);
      }
      return min;
    };
    for (const p of people) {
      const look = lookOf(p);
      const sk = bearerSkeleton(look);
      for (const [name, pose] of [['show', showPose], ['rest', restPose]] as const) {
        const a = makePose();
        pose(a, 0, look.motion);
        expect(clear(sk, a), `${p.body} ${featuresOf(p).build} (${name})`).toBeGreaterThan(-sk.shape[B.armL * 3 + 2]);
      }
    }
  });
});

describe('the bearer\'s colours', () => {
  const role = (r: Person['role'], at = 0): Person => person(mix(0xc01, at), { kind: 'human', role: r });

  it('lights as skin what is skin: the face, bare arms, the nape; a collar and steel as cloth', () => {
    const surfaces = (who: Person): Record<string, number> => {
      const look = lookOf(who);
      const sk = bearerSkeleton(look);
      const slots = bearerSlots(look);
      return Object.fromEntries(['head', 'neck', 'armL', 'foreArmL', 'foreArmR', 'chest'].map((b) => [b, bearerSurface(look, sk, slots, B[b])]));
    };
    const brawler = surfaces(role('brawler'));
    expect(brawler.head).toBe(2);
    expect([brawler.armL, brawler.foreArmL], 'a vest\'s bare arms').toEqual([2, 2]);
    // the Brawler's vest has a collar; the Keeper's and the Scout's necks are bare
    expect(brawler.neck).toBe(1);
    expect(surfaces(role('keeper')).neck, 'the nape').toBe(2);
    expect(surfaces(role('scout')).neck).toBe(2);
    expect(surfaces(role('sentry')).neck, 'the vest\'s collar').toBe(1);
    expect(surfaces(role('sentry')).chest).toBe(1);
    // a cyborg's steel forearm is no skin, on a bare-armed body or not
    for (let i = 0; i < 400; i++) {
      const p = person(mix(0xa7, i), { kind: 'cyborg', role: 'brawler' });
      if (p.augment !== 'arm') continue;
      const look = lookOf(p);
      const steel = look.morph?.foreArmL?.color !== undefined && look.morph.foreArmL.color !== look.skin ? 'foreArmL' : 'foreArmR';
      const flesh = steel === 'foreArmL' ? 'foreArmR' : 'foreArmL';
      const s = surfaces(p);
      expect([s[steel], s[flesh]], p.id).toEqual([1, 2]);
    }
    // a machine has no skin at all
    const unit = lookOf(person(3, { kind: 'robot', body: 'unit' }));
    const sk = bearerSkeleton(unit);
    const slots = bearerSlots(unit);
    for (let i = 0; i < BONE_COUNT; i++) expect(bearerSurface(unit, sk, slots, i)).toBe(1);
  });

  it('the fallen wear what the bearer wore, in the horde\'s skin: boots, and a vest\'s bare arms', () => {
    const walker = CONFIG.zombies.walker;
    const horde = { c: walker.skin, skin: true };
    for (const who of [role('brawler'), role('keeper'), role('sentry'), role('scout')]) {
      const look = lookOf(who);
      const bearer = bearerSlots(look);
      const fallen = clothesOf(look, horde, { c: walker.hands, skin: true });
      for (const slot of ['top', 'bottom', 'shin', 'hand', 'shoes'] as const) expect(fallen[slot], `${who.role}: ${slot}`).toEqual(bearer[slot]);
      expect(fallen.arm.skin, `${who.role}: arms`).toBe(bearer.arm.skin);
      expect(fallen.sleeve.skin, `${who.role}: forearms`).toBe(bearer.sleeve.skin);
      if (look.bareArms) expect(fallen.arm.c).toBe(walker.skin);
    }
  });
});

describe('the survivors\' cloth', () => {
  it('a look swings only a cloth bone it has sized', () => {
    for (const who of SAMPLE_PEOPLE) {
      const k = who.id;
      const row = lookOf(who);
      for (const bone of Object.keys(row.cloth ?? {})) {
        expect(['hair', 'strap', 'tail'], `${k}: ${bone}`).toContain(bone);
        expect(row.morph?.[bone]?.size, `${k} swings ${bone} but never sized it`).toBeDefined();
      }
    }
  });
});

describe('the cloth spring', () => {
  it('a piece that hangs hangs PLUMB under a folded trunk — straight down in the world', () => {
    // rotations add down the chain, so the child takes the negative of the
    // fold above it (`plumbOf`)
    const sk = compileSkeleton();
    const a = makePose();
    a[B.pelvis * 3] = -0.1;
    a[B.belly * 3] = -0.25;
    a[B.chest * 3] = -0.35;
    a[B.neck * 3] = 0.2;
    a[B.head * 3] = 0.3;
    for (const bone of [B.strap, B.tail, B.hair]) {
      const st = new Float32Array(4);
      for (let i = 0; i < 600; i++) swingPiece(a, st, 0, bone, 1, true, 0, 0, 1 / 60);
      const e = composeBones(sk, a)[bone].elements;
      // the bone's +Y in the world, normalised: plumb is straight up
      const up = e[5] / Math.hypot(e[4], e[5], e[6]);
      expect(up, `bone ${bone}`).toBeGreaterThan(Math.cos(0.01));
    }
  });

  it('a piece that stands on its base rides its parent, and one with no swing is rigid', () => {
    const a = makePose();
    a[B.chest * 3] = -0.4;
    const st = new Float32Array(4);
    for (let i = 0; i < 300; i++) swingPiece(a, st, 0, B.strap, 1, false, 0, 0, 1 / 60);
    expect(a[B.strap * 3]).toBeCloseTo(0, 3);
    a[B.strap * 3] = 0.7;
    swingPiece(a, new Float32Array(4), 0, B.strap, 0, false, 0.5, 0.5, 1 / 60);
    expect(a[B.strap * 3]).toBe(0);
    expect(a[B.strap * 3 + 2]).toBe(0);
  });

  it('settles on its target, overshooting on the way — a stop rocks past and back', () => {
    const st = new Float32Array(4);
    let peak = 0;
    for (let i = 0; i < 240; i++) {
      clothSpring(st, 0, 0.5, -0.3, 1 / 60);
      peak = Math.max(peak, st[0]);
    }
    expect(peak).toBeGreaterThan(0.5);
    expect(st[0]).toBeCloseTo(0.5, 3);
    expect(st[2]).toBeCloseTo(-0.3, 3);
  });

  it('a hitch in the frame cannot kick it out of true', () => {
    const st = new Float32Array(4);
    for (const dt of [1 / 60, 0.5, 2, 1 / 120, 1, 1 / 60]) clothSpring(st, 0, 0.4, 0.2, dt);
    expect(Math.abs(st[0])).toBeLessThan(1);
    expect(Math.abs(st[2])).toBeLessThan(1);
    for (let i = 0; i < 400; i++) clothSpring(st, 0, 0.4, 0.2, 1 / 60);
    expect(st[0]).toBeCloseTo(0.4, 3);
    expect(CONFIG.render.cloth.zeta).toBeLessThan(1);
  });

  it('a zero or negative step does nothing', () => {
    const st = new Float32Array([0.2, 1, -0.1, -1]);
    clothSpring(st, 0, 0, 0, 0);
    clothSpring(st, 0, 0, 0, -1);
    expect(Array.from(st)).toEqual([0.2, 1, -0.1, -1].map((x) => Math.fround(x)));
  });
});

describe('the packs', () => {
  it('fit whoever wears one: the harness lies on the front of every survivor\'s chest, a deep one or a slim one', () => {
    const at: V3 = [0, 0, 0];
    for (const who of SAMPLE_PEOPLE) {
      const kind = `${who.kind} ${who.body} ${who.id}`;
      const row = lookOf(who);
      const sk = bearerSkeleton(row);
      const g = sk.scale * row.build.girth;
      const front = sk.offset[B.chest * 3 + 2] - sk.size[B.chest * 3 + 2] / 2;
      for (const tier of ['backpack', 'rucksack'] as const) {
        for (const box of CONFIG.render.paddle.packs.tiers[tier].boxes) {
          if ((box.bone ?? 'chest') !== 'chest' || box.offset[2] >= 0) continue;
          onBox(sk, B.chest, box.offset, at);
          // its back face on the chest's front, sunk no more than a strap's depth
          const back = at[2] + (box.size[2] * g) / 2;
          expect(Math.abs(back - front), `${kind} · ${tier}: a strap off the chest by ${(back - front).toFixed(3)}`).toBeLessThan(0.01);
        }
      }
    }
  });

  it('stand clear of a machine\'s antenna, which stands on its shoulder', () => {
    let seen = 0;
    for (let i = 0; i < 200; i++) {
      const who = person(mix(0xa11, i), { kind: 'robot' });
      const row = lookOf(who);
      if (!row.morph?.strap) continue;
      seen++;
      const sk = bearerSkeleton(row);
      const g = sk.scale * row.build.girth;
      // the antenna's box in the chest's frame, standing straight up from its base
      const s = B.strap;
      const lo = [0, 1, 2].map((a) => sk.pivot[s * 3 + a] + sk.offset[s * 3 + a] - sk.size[s * 3 + a] / 2);
      const hi = [0, 1, 2].map((a) => sk.pivot[s * 3 + a] + sk.offset[s * 3 + a] + sk.size[s * 3 + a] / 2);
      const at: V3 = [0, 0, 0];
      for (const tier of Object.keys(CONFIG.render.paddle.packs.tiers) as (keyof typeof CONFIG.render.paddle.packs.tiers)[]) {
        const pack = CONFIG.render.paddle.packs.tiers[tier];
        for (const box of pack.boxes) {
          if ((box.bone ?? pack.bone) !== 'chest' || box.rot) continue;
          onBox(sk, B.chest, box.offset, at);
          const half = [box.size[0] * g / 2, box.size[1] * sk.scale / 2, box.size[2] * g / 2];
          const apart = [0, 1, 2].some((a) => hi[a] <= at[a] - half[a] || lo[a] >= at[a] + half[a]);
          expect(apart, `${who.body} ${who.id} · ${tier}: a box at ${box.offset.join(', ')}`).toBe(true);
        }
      }
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('the fit is the table\'s own layout on the table\'s body', () => {
    const sk = compileSkeleton();
    const at: V3 = [0, 0, 0];
    onBox(sk, B.chest, [0.1, 0.2, 0.3], at);
    expect(at[0]).toBeCloseTo(0.1);
    expect(at[1]).toBeCloseTo(0.2);
    expect(at[2]).toBeCloseTo(0.3);
  });
});

describe('a body\'s look, rolled as it walks on', () => {
  it('is its kind\'s signature before it has walked on, and every look is rolled by some slot and tick', () => {
    for (const type of ZOMBIE_TYPES) {
      expect(rolledLook(type, 6, -1)).toBe(0);
      const seen = new Set<number>();
      for (let enter = 0; enter < 4000; enter++) seen.add(rolledLook(type, (enter * 7) % CONFIG.pools.zombies, enter));
      expect(seen.size, type).toBe(looksOf(type).length);
      for (const look of seen) expect(look).toBeLessThan(looksOf(type).length);
    }
  });

  it('rolls every hair colour, and its hair apart from its look', () => {
    const hairs = new Set<number>();
    for (let enter = 0; enter < 2000; enter++) hairs.add(rolledHair(6, enter));
    expect(hairs.size).toBe(CONFIG.hair.length);
    // the same look in more than one colour of hair on one slot
    const office = new Set<number>();
    for (let enter = 0; enter < 20_000; enter++) if (rolledLook('walker', 6, enter) === 0) office.add(rolledHair(6, enter));
    expect(office.size).toBe(CONFIG.hair.length);
  });
});

describe('the horde\'s faces and wear', () => {
  it('a face is two eyes over a mouth, under a brow, on the front of the head, for every kind', () => {
    for (const t of ZOMBIE_TYPES) {
      const sk = kindSkeleton(CONFIG.zombies[t]);
      // in the head's frame: an anchored bone's centre is its pivot plus offset
      const y = (b: number): number => sk.pivot[b * 3 + 1] + sk.offset[b * 3 + 1];
      const half = (b: number): number => sk.size[b * 3 + 1] / 2;
      for (const eye of [B.eyeL, B.eyeR]) {
        expect(y(eye) - half(eye), `${t}: an eye clear of the mouth`).toBeGreaterThan(y(B.maw) + half(B.maw));
        expect(y(B.brow), `${t}: the brow over the eyes`).toBeGreaterThan(y(eye));
        expect(sk.slot[eye], t).toBe(-2);
      }
      expect(sk.slot[B.maw], `${t}: the mouth is lit`).toBe(-3);
      expect(Math.sign(sk.pivot[B.eyeL * 3]), t).toBe(-1);
      expect(Math.sign(sk.pivot[B.eyeR * 3]), t).toBe(1);
    }
  });

  it('wear is rolled per body, never on the signature, and tears or wraps only a limb', () => {
    const limbs = new Set([B.shoulderL, B.shoulderR, B.armL, B.armR, B.foreArmL, B.foreArmR, B.shinL, B.shinR,
      B.handL, B.handR, B.fingersL, B.fingersR, B.thumbL, B.thumbR]);
    for (const t of ZOMBIE_TYPES) {
      expect(rolledWear(t, 5, -1), `${t}'s signature`).toBe(0);
      const W = CONFIG.zombies[t].wear;
      let sleeves = 0, shins = 0, wraps = 0;
      const n = 20_000;
      for (let enter = 0; enter < n; enter++) {
        const code = rolledWear(t, enter % 60, enter);
        const bare = wornSkin(code), wrap = wornWrap(code);
        expect(bare & wrap, `${t}: a bone bare and wrapped`).toBe(0);
        for (let b = 0; b < 32; b++) if ((bare | wrap) & (1 << b)) expect(limbs.has(b), `${t}: ${BONE_NAMES[b]}`).toBe(true);
        if (code & 1) sleeves++;
        if (code & 8) shins++;
        if (code & 32) wraps++;
      }
      // the rolls land near their chances
      expect(sleeves / n, `${t}: sleeves`).toBeCloseTo(W.sleeve, 1);
      expect(shins / n, `${t}: shins`).toBeCloseTo(W.shin, 1);
      expect(wraps / n, `${t}: wraps`).toBeCloseTo(W.wrap, 1);
    }
  });

  it('a shoulder cap takes its share of a low swing, and more of a raise at one steady rate, whole at a half-turn', () => {
    const J = CONFIG.render.character.joints;
    const w = (angle: number): number => Math.cos(angle / 2);
    const capTurn = (angle: number): number => capShare(w(angle)) * angle;
    expect(capShare(w(0))).toBeCloseTo(J.follow, 9);
    expect(capShare(w(J.raise.from))).toBeCloseTo(J.follow, 9);
    // past the threshold the share climbs toward one, and the sign of w says nothing
    let last = J.follow;
    for (let a = J.raise.from; a <= Math.PI; a += 0.05) {
      const share = capShare(w(a));
      expect(share).toBeGreaterThanOrEqual(last - 1e-9);
      expect(share).toBeLessThanOrEqual(1);
      expect(capShare(-w(a))).toBeCloseTo(share, 9);
      last = share;
    }
    // the cap's own turn grows at one rate past the threshold, just fast
    // enough to be the arm's whole turn at a half-turn
    const most = J.follow + (1 - J.follow) * Math.PI / (Math.PI - J.raise.from);
    for (let a = 0.05; a < Math.PI; a += 0.05) {
      const slope = (capTurn(Math.min(Math.PI, a + 0.01)) - capTurn(a)) / (Math.min(Math.PI, a + 0.01) - a);
      expect(slope, `at ${a.toFixed(2)} rad`).toBeLessThanOrEqual(most + 1e-6);
    }
    expect(most).toBeLessThan(1.3);
    expect(capShare(w(Math.PI))).toBeCloseTo(1, 9);
    // and an arm over the head wears its cap near enough along it
    expect(capTurn(150 * Math.PI / 180)).toBeGreaterThan(130 * Math.PI / 180);
  });

  it('a shoulder cap is where it was as its arm sways across a half-turn', () => {
    // a turn read the short way round flips its axis at a half-turn: just short of
    // it one way is just short of it the other, and the cap's share of each must
    // land in one place, or both caps pop as bare hands carry the ball over the head
    const capOf = (q: Quaternion): Quaternion => new Quaternion().slerp(q, capShare(q.w));
    for (const axis of [new Vector3(1, 0, 0), new Vector3(0, 0, 1), new Vector3(0.6, 0.3, -0.74).normalize()]) {
      for (const off of [0.002, 0.01, 0.03]) {
        const before = new Quaternion().setFromAxisAngle(axis, Math.PI - off);
        const after = new Quaternion().setFromAxisAngle(axis, Math.PI + off);
        const arm = 2 * Math.acos(Math.min(1, Math.abs(before.dot(after))));
        const cap = 2 * Math.acos(Math.min(1, Math.abs(capOf(before).dot(capOf(after)))));
        expect(cap, `${off} rad either side`).toBeLessThanOrEqual(1.3 * arm + 1e-6);
      }
    }
  });
});
