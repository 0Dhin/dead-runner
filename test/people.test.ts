// The people (docs/systems/survivors.md): a person drawn from a seed, the look
// drawn from the same seed and fitted to their body, the portrait the rig
// sits for, what a rank grows them into, and what a save may say about them.
// Every person any seed can draw must be one the rig can wear and the roster
// can keep.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUILD_KINDS, CONFIG, FACIAL_HAIR, HAIR_STYLES, KINDS, ROLE_KINDS, TRAIT_IDS, type BuildKind, type Gear, type RunMods } from '../src/config.ts';
import { B, bearerSkeleton, gearOn, type V3 } from '../src/render/body.ts';
import { EXTRAS, featuresOf, lookOf, PART_COUNT, PARTS, type PartKind } from '../src/meta/look.ts';
import { bearerOf, cleanName, crew, fullName, grown, livesOf, mix, person, personFrom, rankOf, rememberedFrom, traitPool, type Person } from '../src/meta/people.ts';
import { faceOf, paintFaces, type Held } from '../src/ui/faces.ts';
import { SAMPLE_PEOPLE } from './helpers.ts';

const P = CONFIG.people;
/** a spread of seeds wide enough to meet every kind, body and style */
const SEEDS = Array.from({ length: 400 }, (_, i) => mix(0xabc, i));
const people = SEEDS.map((s) => person(s));

describe('a person drawn from a seed', () => {
  it('is the same person on every read', () => {
    for (const s of SEEDS.slice(0, 40)) expect(person(s)).toEqual(person(s));
    expect(person(SEEDS[0]).id).toBe(SEEDS[0].toString(36));
  });

  it('meets every kind, and each kind in a body and a role it may have', () => {
    for (const kind of KINDS) expect(people.some((p) => p.kind === kind), kind).toBe(true);
    for (const p of people) {
      expect(P.kinds[p.kind].bodies, p.id).toContain(p.body);
      expect(CONFIG.roles[p.role].kinds, p.id).toContain(p.kind);
    }
    // a machine is always the Relief
    expect(people.filter((p) => p.kind === 'robot').every((p) => p.role === 'relief')).toBe(true);
  });

  it('a cyborg carries one augment and its trait first; nobody else has either', () => {
    for (const p of people) {
      if (p.kind === 'cyborg') {
        expect(p.augment, p.id).not.toBeNull();
        expect(CONFIG.traits[p.traits[0]].augment).toBe(p.augment);
      } else {
        expect(p.augment, p.id).toBeNull();
        expect(p.traits.some((t) => CONFIG.traits[t].augment), p.id).toBe(false);
      }
      for (const t of p.traits) expect(CONFIG.traits[t].kinds ?? KINDS, `${p.id}: ${t}`).toContain(p.kind);
    }
  });

  it('a draw may be told the kind, the role or the body, and the seed does the rest', () => {
    const k = person(7, { role: 'keeper' });
    expect(k.role).toBe('keeper');
    expect(k.kind).not.toBe('robot');
    expect(person(7, { kind: 'robot' }).role).toBe('relief');
    expect(person(7, { kind: 'human', body: 'fem' }).body).toBe('fem');
  });

  it('never wears a name already taken', () => {
    const taken: string[] = [];
    for (const s of SEEDS.slice(0, 120)) taken.push(person(s, {}, taken).name);
    expect(new Set(taken).size).toBe(taken.length);
    // a crew is three different people
    const c = crew(12345);
    expect(c.map((x) => x.role)).toEqual(P.start);
    expect(new Set(c.map((x) => x.name)).size).toBe(c.length);
  });

  it('is handed to the run as a role and traits, never a name', () => {
    const p = person(SEEDS[3]);
    expect(bearerOf(p)).toEqual({ id: p.id, role: p.role, traits: p.traits });
    expect(Object.values(bearerOf(p))).not.toContain(p.name);
  });
});

describe('a look drawn from the same seed', () => {
  it('fits the rig: gear inside its capacity, on bones that exist, morphs of bones that exist', () => {
    for (const p of people) {
      const look = lookOf(p);
      expect(look.gear.length, p.id).toBeLessThanOrEqual(P.gearMax);
      for (const g of look.gear) expect(B[g.bone], `${p.id}: gear on "${g.bone}"`).toBeDefined();
      for (const bone of Object.keys(look.morph ?? {})) expect(B[bone], `${p.id}: morph of "${bone}"`).toBeDefined();
      expect(look.palette.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('is the same object on every read, so the rig dresses once', () => {
    expect(lookOf(people[0])).toBe(lookOf(people[0]));
    expect(lookOf({ ...people[0] })).toBe(lookOf(people[0]));
    // …however many others are drawn meanwhile, while it is read now and then
    // (a long memorial listed while the rig wears someone)
    const worn = lookOf(people[1]);
    for (let i = 0; i < 1500; i++) {
      lookOf(person(mix(0xfee, i)));
      if (i % 100 === 0) expect(lookOf(people[1]), `after ${i} others`).toBe(worn);
    }
    expect(lookOf(people[1])).toBe(worn);
  });

  it('a person wears a face of their own, never the horde’s, and every iris sits on an eye it can look across', () => {
    for (const p of people.filter((x) => x.kind !== 'robot')) {
      const look = lookOf(p);
      for (const bone of ['maw', 'brow', 'jaw']) expect(look.morph?.[bone]?.hide, `${p.id}: the horde's ${bone}`).toBe(true);
      // the horde's eyes hidden, but for an optic's one lens, drawn lit
      const lenses = ['eyeL', 'eyeR'].filter((bone) => !look.morph?.[bone]?.hide);
      expect(lenses.length, `${p.id}: the horde's eyes`).toBe(p.augment === 'optic' ? 1 : 0);
      if (lenses.length) expect(look.visor, `${p.id}: the lens is lit`).toBeDefined();
      const face = look.gear.filter((g) => g.face);
      const irises = face.filter((g) => g.face === 'iris');
      expect(irises.length, `${p.id}: two irises`).toBe(2);
      for (const iris of irises) {
        const eye = face.find((g) => g.face === 'eye' && g.bone === iris.bone
          && Math.sign(g.offset[0]) === Math.sign(iris.offset[0])
          && Math.abs(g.offset[1] - iris.offset[1]) < g.size[1] / 2);
        expect(eye, `${p.id}: an eye under the iris at x ${iris.offset[0]}`).toBeDefined();
        expect(eye!.size[0], `${p.id}: room to look`).toBeGreaterThan(iris.size[0]);
      }
    }
  });

  it('draws every build, style and beard its body weights, and nothing it does not', () => {
    for (const body of ['masc', 'fem'] as const) {
      const def = P.bodies[body];
      const drawn = Array.from({ length: 700 }, (_, i) => featuresOf(person(mix(0xdef, i), { kind: 'human', body })));
      for (const [key, weights] of [['build', def.builds], ['hair', def.hair], ['facial', def.facial]] as const) {
        const seen = new Set<string>(drawn.map((f) => f[key] ?? 'none'));
        for (const [k, w] of Object.entries(weights)) if (w) expect(seen.has(k), `${body} draws ${key} ${k}`).toBe(true);
        for (const k of seen) expect((weights as Record<string, number>)[k], `${body} never draws ${key} ${k}`).toBeGreaterThan(0);
      }
    }
    for (const body of P.kinds.robot.bodies) {
      const seen = new Set(Array.from({ length: 60 }, (_, i) => featuresOf(person(mix(0xdef, i), { kind: 'robot', body })).build));
      for (const [k, w] of Object.entries(P.bodies[body].builds)) if (w) expect(seen.has(k as BuildKind), `${body} draws ${k}`).toBe(true);
    }
  });

  it('a garment\'s patch lies on whoever wears it, neither buried nor floating, on either body at every build', () => {
    const pos: V3 = [0, 0, 0];
    const size: V3 = [0, 0, 0];
    const under: V3 = [0, 0, 0];
    const span: V3 = [0, 0, 0];
    for (const body of ['masc', 'fem'] as const) {
      for (const role of ROLE_KINDS.filter((r) => CONFIG.roles[r].kinds.includes('human'))) {
        const seen = new Set<BuildKind>();
        for (let i = 0; i < 600 && seen.size < BUILD_KINDS.length; i++) {
          const p = person(mix(0xfab, i), { kind: 'human', body, role });
          const build = featuresOf(p).build;
          if (seen.has(build)) continue;
          seen.add(build);
          const look = lookOf(p);
          const sk = bearerSkeleton(look);
          // the role's own patches, on a front or a back (a band round a bone is no patch)
          const patches = look.gear.filter((g) => CONFIG.roles[role].garment.gear.some((r) => r.offset === g.offset && Math.abs(g.offset[2]) > 0.04));
          for (const g of patches) {
            const i = B[g.bone];
            const cut = look.cut?.[g.bone] ?? look.morph?.[g.bone]?.size;
            if (!cut || Math.abs(g.offset[2]) < cut[2] * 0.4) continue;
            gearOn(sk, look, g, pos, size);
            // the bone's face at the patch's height, tapered as the rig draws it…
            const t = look.morph?.[g.bone]?.taper?.[1] ?? 0;
            const u = (pos[1] - (sk.offset[i * 3 + 1] - sk.size[i * 3 + 1] / 2)) / sk.size[i * 3 + 1];
            let face = (sk.size[i * 3 + 2] / 2) * (1 + Math.min(t, 0) - t * u);
            const inner = Math.abs(pos[2]) - size[2] / 2;
            const outer = Math.abs(pos[2]) + size[2] / 2;
            // …or what else is worn under it there (a buckle on its belt)
            for (const o of look.gear) {
              if (o === g || o.bone !== g.bone) continue;
              gearOn(sk, look, o, under, span);
              if (Math.abs(under[0] - pos[0]) > span[0] / 2 || Math.abs(under[1] - pos[1]) > span[1] / 2) continue;
              const top = Math.sign(pos[2]) * under[2] + span[2] / 2;
              if (top < outer) face = Math.max(face, top);
            }
            const at = `${body} ${build} ${role}: ${g.bone} at ${g.offset.join(', ')}`;
            expect(inner - face, `${at} floats`).toBeLessThan(0.003);
            expect(outer - face, `${at} is buried`).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('a steel forearm wears only its own parts, on the rod; the flesh one keeps the role\'s', () => {
    let seen = 0;
    for (let i = 0; i < 2000; i++) {
      const p = person(mix(0xa4, i), { kind: 'cyborg' });
      if (p.augment !== 'arm') continue;
      const look = lookOf(p);
      // the steel one is the forearm coloured other than the skin (a rolled sleeve bares the other)
      const steel = look.morph?.foreArmL?.color !== undefined && look.morph.foreArmL.color !== look.skin ? 'foreArmL' : 'foreArmR';
      const flesh = steel === 'foreArmL' ? 'foreArmR' : 'foreArmL';
      const role = CONFIG.roles[p.role].garment.gear;
      const own = (g: Gear): boolean => role.some((r) => r.offset === g.offset);
      expect(look.gear.filter((g) => g.bone === steel && own(g)), `${p.id} (${p.role})`).toEqual([]);
      expect(look.gear.filter((g) => g.bone === flesh && own(g)).length).toBe(role.filter((r) => r.bone === flesh).length);
      // the rod's parts are laid out on the rod, not the arm a garment was cut for
      expect(look.cut?.[steel]).toBeUndefined();
      // the steel hand replaces a keeper's glove, fitted to the wrist as the table's hand is
      expect(look.morph?.[`hand${steel.slice(-1)}`]?.offset).toBeUndefined();
      seen++;
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('a cyborg\'s plate is let into what covers the crown: sunk a little, never floating or lost in it', () => {
    const METAL = 0x7c828a;
    let seen = 0;
    for (let i = 0; i < 3000; i++) {
      const p = person(mix(0x9a7e, i), { kind: 'cyborg' });
      const f = featuresOf(p);
      if (!f.plate) continue;
      seen++;
      expect(['afro', 'curly', 'slick'], `${p.id}: a plate under ${f.hair}`).not.toContain(f.hair);
      const look = lookOf(p);
      const plate = look.gear.find((g) => g.bone === 'head' && g.color === METAL && g.size[1] === 0.012)!;
      expect(plate, p.id).toBeDefined();
      // what lies under the plate's middle: the head and every box of hair over it
      const [x, , z] = plate.offset;
      const head = look.morph!.head!;
      let under = head.offset![1] + head.size![1] / 2;
      for (const g of look.gear) {
        if (g === plate || g.bone !== 'head' || g.rot || g.face) continue;
        if (Math.abs(x - g.offset[0]) > g.size[0] / 2 || Math.abs(z - g.offset[2]) > g.size[2] / 2) continue;
        if (g.offset[1] + g.size[1] / 2 > plate.offset[1]) continue;
        under = Math.max(under, g.offset[1] + g.size[1] / 2);
      }
      const bottom = plate.offset[1] - plate.size[1] / 2;
      expect(bottom, `${p.id} (${f.hair}): floats`).toBeLessThan(under);
      expect(under - bottom, `${p.id} (${f.hair}): sunk`).toBeLessThan(0.004);
    }
    expect(seen).toBeGreaterThan(30);
  });

  it('a machine is steel: the riot unit behind a visor, the endoskeleton with a jaw and two lit eyes', () => {
    for (let i = 0; i < 40; i++) {
      const unit = lookOf(person(mix(0xcab, i), { kind: 'robot', body: 'unit' }));
      expect(unit.visor, 'a unit\'s visor').toBeDefined();
      const endo = lookOf(person(mix(0xcab, i), { kind: 'robot', body: 'endo' }));
      expect(endo.visor, 'the endoskeleton\'s eyes').toBeDefined();
      expect(endo.morph?.jaw?.hide, 'the endoskeleton\'s jaw').not.toBe(true);
      for (const bone of ['eyeL', 'eyeR']) expect(endo.morph?.[bone]?.hide, `its ${bone}`).not.toBe(true);
    }
  });

  it('a person adds a few extras of their own: one a place, only what their role wears, never on steel', () => {
    for (const p of people) {
      const f = featuresOf(p);
      if (p.kind === 'robot') {
        expect(f.extras, p.id).toEqual([]);
        continue;
      }
      expect(f.extras.length, p.id).toBeGreaterThanOrEqual(1);
      expect(f.extras.length, p.id).toBeLessThanOrEqual(3);
      expect(new Set(f.extras.map((k) => EXTRAS[k].at)).size, `${p.id}: one a place`).toBe(f.extras.length);
      for (const k of f.extras) expect(EXTRAS[k].roles, `${p.id} (${p.role}) in ${k}`).toContain(p.role);
      // a chest with a window in it shows it
      if (p.augment === 'core') expect(f.extras.filter((k) => k === 'vest' || k === 'tags'), p.id).toEqual([]);
    }
    // a wrap, a pad or a rolled sleeve lies on the flesh forearm and leaves the steel one be
    let seen = 0;
    for (let i = 0; i < 400 && seen < 10; i++) {
      const p = person(mix(0xa4, i), { kind: 'cyborg' });
      if (p.augment !== 'arm') continue;
      const bare = lookOf(p, { extras: [] });
      const steel = bare.morph?.foreArmL?.color !== undefined && bare.morph.foreArmL.color !== bare.skin ? 'foreArmL' : 'foreArmR';
      const on = (look: typeof bare): number => look.gear.filter((g) => g.bone === steel).length;
      for (const k of ['wraps', 'elbows', 'sleeves'] as const) {
        const worn = lookOf(p, { extras: [k] });
        expect(on(worn), `${p.id} in ${k}`).toBe(on(bare));
        expect(worn.morph?.[steel]?.color, `${p.id} in ${k}`).toBe(bare.morph?.[steel]?.color);
      }
      seen++;
    }
    expect(seen).toBe(10);
  });

  it('a machine is built up with a few parts off its chassis\' table, never one twice; a person with none', () => {
    for (let i = 0; i < 200; i++) {
      for (const body of ['unit', 'endo'] as const) {
        const p = person(mix(0x9a7, i), { kind: 'robot', body });
        const f = featuresOf(p);
        const [lo, hi] = PART_COUNT[body];
        expect(f.parts.length, p.id).toBeGreaterThanOrEqual(lo);
        expect(f.parts.length, p.id).toBeLessThanOrEqual(hi);
        expect(new Set(f.parts).size, `${p.id}: a part twice`).toBe(f.parts.length);
        for (const k of f.parts) expect(PARTS[body][k], `${body} with ${k}`).toBeGreaterThan(0);
        expect(f.extras, p.id).toEqual([]);
      }
    }
    for (const p of people) if (p.kind !== 'robot') expect(featuresOf(p).parts, p.id).toEqual([]);
  });

  it('every light fits the rig\'s glow slots and every box its capacity, a machine with the most parts it can draw', () => {
    const lights = (look: ReturnType<typeof lookOf>): number => look.gear.filter((g) => g.glow !== undefined).length;
    for (const p of people) expect(lights(lookOf(p)), p.id).toBeLessThanOrEqual(P.glowMax);
    // every set of as many parts as a chassis draws at most
    const sets = (keys: PartKind[], n: number): PartKind[][] =>
      n === 0 ? [[]] : keys.flatMap((k, i) => sets(keys.slice(i + 1), n - 1).map((rest) => [k, ...rest]));
    for (const body of ['unit', 'endo'] as const) {
      const p = person(mix(0x9a8, 1), { kind: 'robot', body });
      for (const parts of sets(Object.keys(PARTS[body]) as PartKind[], PART_COUNT[body][1])) {
        const look = lookOf(p, { parts });
        expect(lights(look), `${body} with ${parts.join(', ')}`).toBeLessThanOrEqual(P.glowMax);
        expect(look.gear.length, `${body} with ${parts.join(', ')}`).toBeLessThanOrEqual(P.gearMax);
      }
    }
  });

  it('two people are rarely dressed alike', () => {
    const outfits = new Set(people.slice(0, 60).map((p) => lookOf(p).palette.join(',')));
    expect(outfits.size).toBeGreaterThan(20);
  });
});

describe('a person\'s portrait', () => {
  // a plate is DOM: a node that keeps its attributes and children stands in
  class Plate {
    kids: unknown[] = [];
    attrs: Record<string, string> = {};
    className = '';
    setAttribute(k: string, v: string): void { this.attrs[k] = v; }
    removeAttribute(k: string): void { delete this.attrs[k]; }
    append(...k: unknown[]): void { this.kids.push(...k); }
    addEventListener(): void {}
    querySelector(): Plate | null { return (this.kids.find((k) => k instanceof Plate && k.attrs.class === 'ld-portrait__shot') as Plate | undefined) ?? null; }
  }
  const g = globalThis as Record<string, unknown>;
  beforeAll(() => { g.Node = Plate; g.document = { createElement: () => new Plate() }; });
  afterAll(() => { delete g.Node; delete g.document; });

  const shot = (plate: HTMLElement): string | undefined => (plate as unknown as Plate).querySelector()?.attrs.src;
  /** the sittings asked for, each answered by the test */
  const asked: { who: Person; held: Held; done: (url: string | null) => void }[] = [];
  let holding: Held = { paddle: 'cordon', paint: null };
  const sit = (): void => paintFaces((who, held, done) => { asked.push({ who, held, done }); }, () => holding);

  it('sits once for everyone waiting on them, and fills every plate when the still lands', () => {
    sit();
    const who = people[20];
    const a = faceOf(who);
    const b = faceOf(who, true);
    expect(asked.length).toBe(1);
    asked[0].done('blob:a');
    expect([shot(a), shot(b)]).toEqual(['blob:a', 'blob:a']);
    // …and a plate asked for after comes filled, with no sitting
    expect(shot(faceOf(who))).toBe('blob:a');
    expect(asked.length).toBe(1);
  });

  it('a sitting that would not come out leaves the plates empty, and the next ask sits again', () => {
    asked.length = 0;
    const who = people[21];
    const a = faceOf(who);
    faceOf(who);
    expect(asked.length).toBe(1);
    asked[0].done(null);
    expect(shot(a)).toBeUndefined();
    const again = faceOf(who);
    expect(asked.length, 'asked again').toBe(2);
    asked[1].done('blob:b');
    expect(shot(again)).toBe('blob:b');
    // the plates of the sitting that failed are not the ones filled
    expect(shot(a)).toBeUndefined();
  });

  it('sits with the shield they carry, and sits again when it is another or repainted', () => {
    asked.length = 0;
    const who = people[22];
    holding = { paddle: 'barrier', paint: null };
    faceOf(who);
    expect(asked[0].held).toEqual(holding);
    asked[0].done('blob:barrier');
    holding = { paddle: 'barrier', paint: 0xb0442e };
    faceOf(who);
    holding = { paddle: 'hands', paint: null };
    faceOf(who);
    expect(asked.map((x) => x.held.paddle)).toEqual(['barrier', 'barrier', 'hands']);
    expect(asked[1].held.paint).toBe(0xb0442e);
  });
});

describe('what a rank grows them into', () => {
  const at = (p: Person, dawns: number): Person => grown({ ...p, record: { ...p.record, dawns } });

  it('a trait slot at each rank that opens one, drawn off the seed, never twice', () => {
    for (const p of people.slice(0, 60)) {
      for (const [i, rank] of P.ranks.entries()) {
        const g = at(p, rank.dawns);
        expect(rankOf(g)).toBe(i);
        expect(g.traits.length, `${p.id} at ${rank.name}`).toBe(Math.min(rank.traits, p.traits.length + traitPool(p.kind, p.traits).length));
        expect(new Set(g.traits).size).toBe(g.traits.length);
        expect(at(p, rank.dawns)).toEqual(g);
      }
    }
  });

  it('a nickname comes at its rank, and is kept', () => {
    const p = people[5];
    expect(at(p, 0).nickname).toBe('');
    const vet = at(p, P.ranks[P.nicknameAt].dawns);
    expect(vet.nickname).not.toBe('');
    expect(CONFIG.roles[p.role].nicknames).toContain(vet.nickname);
    expect(fullName(vet)).toContain(`“${vet.nickname}”`);
    expect(grown(vet)).toBe(vet);
  });

  it('a wound is a life short, never under one', () => {
    const p = people[0];
    expect(livesOf(p, 3)).toBe(3);
    expect(livesOf({ ...p, wounds: 1 }, 3)).toBe(2);
    expect(livesOf({ ...p, wounds: 9 }, 3)).toBe(1);
    expect(livesOf({ ...p, wounds: 2 }, 2)).toBe(1);
  });
});

describe('the traits', () => {
  const PLUS: (keyof RunMods)[] = ['blast', 'pierce', 'arc', 'charges'];
  /** +1 for a field past the bag with nothing in it, −1 short of it */
  const lean = (m: Partial<RunMods>): number[] =>
    Object.entries(m).map(([k, v]) => (PLUS.includes(k as keyof RunMods) ? Math.sign(v!) : Math.sign(v! - 1)));

  it('every trait is a sidegrade: a plus with a price', () => {
    for (const id of TRAIT_IDS) {
      const t = CONFIG.traits[id];
      // an hour's trait is its price at the other hours
      if (t.hours) {
        expect(lean(t.hours.before).concat(lean(t.hours.after)).sort(), id).toEqual([-1, 1]);
        continue;
      }
      const signs = lean(t.mods ?? {});
      expect(signs, `${id}: a price on the board`).toContain(-1);
      expect(signs.includes(1) || t.roster !== undefined, `${id}: a plus`).toBe(true);
    }
  });

  it('never the pips, which a perk sets outright', () => {
    for (const id of TRAIT_IDS) {
      const t = CONFIG.traits[id];
      for (const m of [t.mods, t.hours?.before, t.hours?.after]) expect(m?.shield, id).toBeUndefined();
    }
  });
});

describe('a person off a disk', () => {
  it('comes back as they were', () => {
    const p = grown({ ...people[9], wounds: 1, name: 'Ada Crane', nickname: 'Flint', record: { nights: 9, dawns: 6, boards: 40, kills: 300, best: 9000 } });
    expect(personFrom(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('is refused without a seed, and salvaged field by field with one', () => {
    for (const bad of [null, 'x', {}, { seed: -1 }, { seed: 0 }, { seed: 2 ** 33 }]) expect(personFrom(bad)).toBeNull();
    const p = people[11];
    const back = personFrom({ seed: p.seed, kind: 'dragon', role: 'emperor', name: '', wounds: 99, traits: ['nope', 'broad', 'broad'], record: 'x', kit: { paddle: 'wand' } })!;
    // what the save cannot say is drawn again from the seed
    expect(back.kind).toBe(p.kind);
    expect(back.name).toBe(p.name);
    expect(back.wounds).toBe(P.wounds);
    expect(back.record.nights).toBe(0);
    expect(back.kit.paddle).toBe('hands');
    // a trait only once, and only one the kind may hold
    expect(new Set(back.traits).size).toBe(back.traits.length);
    // a role the kind may not take is the seed's
    const robot = people.find((x) => x.kind === 'robot')!;
    expect(personFrom({ seed: robot.seed, kind: 'robot', role: 'sentry' })!.role).toBe('relief');
  });

  it('a name as typed is trimmed, folded, short, and never the nickname’s quotes', () => {
    expect(cleanName('  Ada   "the"  Crane ')).toBe('Ada the Crane');
    expect(cleanName('x'.repeat(60)).length).toBe(P.nameMax);
    expect(cleanName('   ')).toBe('');
  });

  it('a name on the memorial is whole or not at all: only a machine is scrapped', () => {
    const human = people.find((x) => x.kind === 'human')!;
    const robot = people.find((x) => x.kind === 'robot')!;
    expect(rememberedFrom({ who: human, end: 'lost', place: 'street', hour: 1.5, night: 3 })?.end).toBe('lost');
    expect(rememberedFrom({ who: human, end: 'scrapped', place: 'street', hour: 1.5, night: 3 })).toBeNull();
    expect(rememberedFrom({ who: robot, end: 'rest', place: 'street', hour: 1.5, night: 3 })).toBeNull();
    expect(rememberedFrom({ who: robot, end: 'scrapped', place: 'nowhere', hour: 1, night: 1 })).toBeNull();
  });
});

describe('a pin (the line-up)', () => {
  const people = SAMPLE_PEOPLE.filter((p) => p.kind !== 'robot').slice(0, 10);

  it('sets its feature, and every other the seed chose is the seed\'s', () => {
    for (const p of people) {
      const own = featuresOf(p);
      for (const build of BUILD_KINDS) expect(featuresOf(p, { build })).toEqual({ ...own, build });
      for (const facial of FACIAL_HAIR) expect(featuresOf(p, { facial })).toEqual({ ...own, facial });
      // a plate sits on the hair's top, and an afro or a slick has none to sit on
      for (const hair of HAIR_STYLES) {
        const f = featuresOf(p, { hair });
        expect({ ...f, plate: own.plate }).toEqual({ ...own, hair });
      }
      for (const extras of [[], ['boots'], ['bandana', 'knees']] as const) expect(featuresOf(p, { extras: [...extras] })).toEqual({ ...own, extras });
    }
    const robot = person(mix(0x9a8, 2), { kind: 'robot', body: 'endo' });
    expect(featuresOf(robot, { parts: ['hose'] })).toEqual({ ...featuresOf(robot), parts: ['hose'] });
  });

  it('left empty, is the person as drawn', () => {
    for (const p of people) expect(JSON.stringify(lookOf(p, {}))).toBe(JSON.stringify(lookOf(p)));
  });
});
