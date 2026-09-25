// The people (docs/systems/survivors.md): a person drawn from a seed, the look
// drawn from the same seed, what a rank grows them into, and what a save may
// say about them. Every person any seed can draw must be one the rig can
// wear and the roster can keep.

import { describe, expect, it } from 'vitest';
import { CONFIG, KINDS, TRAIT_IDS, type BuildKind, type RunMods } from '../src/config.ts';
import { B } from '../src/render/body.ts';
import { featuresOf, lookOf } from '../src/meta/look.ts';
import { bearerOf, cleanName, crew, fullName, grown, livesOf, mix, person, personFrom, rankOf, rememberedFrom, traitPool, type Person } from '../src/meta/people.ts';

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

  it('what is worn on a bone moves out with it: a heavy build buries nothing', () => {
    for (let i = 0; i < 300; i++) {
      const p = person(mix(0xfab, i), { kind: 'human' });
      const look = lookOf(p);
      for (const g of look.gear) {
        if (g.bone !== 'pelvis' && g.bone !== 'chest') continue;
        const d = look.morph?.[g.bone]?.size?.[2];
        // a patch on the front or the back stands proud of it
        if (d !== undefined && Math.abs(g.offset[2]) > d * 0.4) expect(Math.abs(g.offset[2]) + g.size[2] / 2, `${p.id} (${featuresOf(p).build}): ${g.bone} at z ${g.offset[2]}`).toBeGreaterThan(d / 2);
      }
    }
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

  it('two people are rarely dressed alike', () => {
    const outfits = new Set(people.slice(0, 60).map((p) => lookOf(p).palette.join(',')));
    expect(outfits.size).toBeGreaterThan(20);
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
