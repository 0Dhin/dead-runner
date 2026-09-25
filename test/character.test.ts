// The characters, held in four places: the shaped box (a box that bevels and
// tapers in the vertex shader is a box when it does neither), the body plans
// (a reshaped kind still stands on the road with every bone it names), the
// outfits (every look is a complete set of colours and cloth), and the
// cloth's spring (it settles, overshoots, and a hitch cannot kick it out of
// true), and the packs (fitted to whoever wears one). The picture is
// `npm run studio`'s and `npm run shots`'.

import { describe, expect, it } from 'vitest';
import { CONFIG, ZOMBIE_TYPES } from '../src/config.ts';
import { lookOf } from '../src/meta/look.ts';
import { SAMPLE_PEOPLE } from './helpers.ts';
import { B, BONES, BONE_COUNT, SLOT, SLOTS, compileSkeleton, kindSkeleton, onBox, type V3 } from '../src/render/body.ts';
import { clothSpring, makePose, swingPiece } from '../src/render/gait.ts';
import { composeBones } from './bones.ts';
import { shapedBoxGeometry } from '../src/render/shapebox.ts';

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
      if (typeof d.color === 'string' && d.color !== 'eye') expect(SLOTS, name).toContain(d.color);
    }
    expect(SLOT.skin).toBe(0);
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
      const sk = compileSkeleton(row.build.height, row.build.girth, row.morph, row.build.bevel ?? 1);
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

  it('the fit is the table\'s own layout on the table\'s body', () => {
    const sk = compileSkeleton();
    const at: V3 = [0, 0, 0];
    onBox(sk, B.chest, [0.1, 0.2, 0.3], at);
    expect(at[0]).toBeCloseTo(0.1);
    expect(at[1]).toBeCloseTo(0.2);
    expect(at[2]).toBeCloseTo(0.3);
  });
});
