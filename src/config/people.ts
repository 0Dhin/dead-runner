/**
 * The people (docs/systems/survivors.md): what a survivor is drawn from. A
 * person is a seed, a kind, a body and a role on the roster; everything here
 * is a pool the seed draws from (`meta/people.ts` for who they are,
 * `meta/look.ts` for how they look), so a person is the same on every read
 * and a save keeps a number. The rules of the roster — bunks, recruits,
 * wounds, the road, ranks — live here too, as numbers.
 */
import type { BoneMorph } from './zombies.ts';
import type { RoleKind } from './roles.ts';

/** what a survivor is made of */
export type Kind = 'human' | 'cyborg' | 'robot';
/** the body a look is built on: a person's two, or a machine's chassis */
export type Body = 'masc' | 'fem' | 'unit';

export interface KindDef {
  /** 'Human' — a chip on a person's page */
  name: string;
  bodies: Body[];
  /** how often a recruit or a shelter draws it, against the others */
  weight: number;
  /** a recruit's price at the Camp, scrap */
  price: number;
  /** rest heals it a wound a night; a machine only mends for scrap */
  heals: boolean;
  /** scrap a wound is mended for at the Camp, at once (a machine's repair) */
  mend: number;
  /** a machine is not turned when its nights pass: it is scrapped, and its
   *  core can be rebuilt */
  turns: boolean;
}

/** a head as a box on the head bone, at scale 1: the face sits on its front
 *  plane (no taper in depth), and hair is it grown by the hair's depth */
export interface HeadShape {
  size: [number, number, number];
  offset: [number, number, number];
  /** narrower toward the chin, x only */
  taper: number;
  /** the head's bevel, metres at scale 1 before the role's multiplier */
  bevel: number;
}

export interface BodyDef {
  head: HeadShape;
  /** the trunk and arms of this body, the role's garment over it */
  morph: Record<string, BoneMorph>;
  /** height and a width multiplier, each a range the seed picks in */
  height: [number, number];
  girth: [number, number];
  /** its first names */
  names: string[];
  /** hair styles it may draw (`HairStyle`), by weight */
  hair: Partial<Record<HairStyle, number>>;
  /** the brows it is drawn with: thickness range, and how they tilt (+ stern, − arched) */
  brow: { thick: [number, number]; tilt: [number, number] };
  /** a chance of a beard or a moustache */
  beard: number;
}

/** how hair is built round a head (`meta/look.ts`) */
export type HairStyle = 'crew' | 'buzz' | 'curly' | 'bald' | 'ponytail' | 'bun' | 'braid' | 'pixie';
/** every style, in the order a body's weights are read */
export const HAIR_STYLES: HairStyle[] = ['crew', 'buzz', 'curly', 'bald', 'ponytail', 'bun', 'braid', 'pixie'];

/** a cyborg's one replaced part, and the trait it carries */
export type Augment = 'arm' | 'optic' | 'core';

export interface Rank {
  name: string;
  /** dawns survived to reach it */
  dawns: number;
  /** trait slots held from it on */
  traits: number;
}

// a face's colours: skin (and a neck a shade down), irises, hair
const SKINS: [number, number][] = [
  [0xf1d3bc, 0xdcbba3], [0xe2bfa2, 0xc9a68b], [0xd4a88a, 0xbb9275], [0xc08f6d, 0xa87a5a],
  [0xa8785a, 0x906449], [0x9a7a62, 0x8a6c56], [0x7a563f, 0x684836], [0x5a3d2c, 0x4c3325],
];
const IRISES = [0x2e1d14, 0x1e1611, 0x3b2a18, 0x2a3a4a, 0x2f4a6a, 0x2e4030];
// natural hair, dark to fair, then grey. Held under the ball at noon: nothing pale
const HAIR = [0x1c1714, 0x2f261f, 0x4a3222, 0x6a4a2a, 0x7a4424, 0x9a7446, 0x6e6a66];

/** the whole of `CONFIG.people` */
export interface PeopleConfig {
  kinds: Record<Kind, KindDef>;
  bodies: Record<Body, BodyDef>;
  surnames: string[];
  series: string[];
  /** a veteran's nickname, by role, drawn once and yours to change */
  nicknames: Record<RoleKind, string[]>;
  skins: [number, number][];
  irises: number[];
  hairColours: number[];
  sclera: number;
  /** the lips, this share of the skin */
  lip: number;
  /** how deep hair stands off the head, metres at scale 1 */
  hairDepth: [number, number];
  augments: Augment[];
  /** bunks the Camp holds, and what each step up costs */
  bunks: number[];
  bunkPrice: number[];
  /** who a new game begins with: people, in these roles */
  start: RoleKind[];
  /** recruits a day waits at the Camp */
  recruits: number;
  /** nights a survivor left on the road holds out, before they turn */
  missing: number;
  /** a wound a life lost, never past this many (they go out with at least one) */
  wounds: number;
  /** scrap a scrapped machine's core is rebuilt for */
  rebuild: number;
  /** the chance a shelter cleared by hand has someone in it */
  shelter: number;
  ranks: Rank[];
  /** the rank (an index into `ranks`) a nickname comes with */
  nicknameAt: number;
  /** the rig's gear capacity: every look drawn fits it (`test/people.test.ts`) */
  gearMax: number;
  /** a name's longest, as typed */
  nameMax: number;
}

export const PEOPLE: PeopleConfig = {
  kinds: {
    human: { name: 'Human', bodies: ['masc', 'fem'], weight: 7, price: 120, heals: true, mend: 60, turns: true },
    cyborg: { name: 'Cyborg', bodies: ['masc', 'fem'], weight: 2, price: 320, heals: true, mend: 60, turns: true },
    robot: { name: 'Robot', bodies: ['unit'], weight: 1, price: 520, heals: false, mend: 80, turns: false },
  },

  bodies: {
    masc: {
      head: { size: [0.27, 0.305, 0.29], offset: [0, 0.11, 0], taper: -0.14, bevel: 0.05 },
      morph: {
        chest: { size: [0.43, 0.27, 0.28], taper: [-0.05, -0.02] },
        belly: { size: [0.34, 0.19, 0.24] },
      },
      height: [1.7, 1.86],
      girth: [1.0, 1.07],
      names: ['Dan', 'Tom', 'Pete', 'Sam', 'Joe', 'Lee', 'Ravi', 'Kofi', 'Marek', 'Tariq', 'Callum', 'Owen', 'Rhys', 'Jamal',
        'Hugh', 'Nathan', 'Ali', 'Declan', 'Ben', 'Femi', 'Stefan', 'Kieran', 'Ash', 'Jonah', 'Liam', 'Rafe', 'Eddie', 'Arjun', 'Mo', 'Isaac'],
      hair: { crew: 4, buzz: 3, curly: 2, bald: 1 },
      brow: { thick: [0.017, 0.021], tilt: [0.03, 0.1] },
      beard: 0.35,
    },
    fem: {
      head: { size: [0.265, 0.295, 0.285], offset: [0, 0.115, 0], taper: -0.2, bevel: 0.04 },
      morph: {
        chest: { size: [0.41, 0.25, 0.235], taper: [-0.24, -0.1] },
        belly: { size: [0.27, 0.19, 0.22] },
        shoulderL: { size: [0.17, 0.13, 0.16] }, shoulderR: { size: [0.17, 0.13, 0.16] },
      },
      height: [1.64, 1.82],
      girth: [0.95, 1.0],
      names: ['Nia', 'Jess', 'Beth', 'Priya', 'Aisha', 'Sian', 'Hannah', 'Zara', 'Megan', 'Chloe', 'Imani', 'Freya', 'Leah', 'Rosa',
        'Tamsin', 'Nadia', 'Carys', 'Ellie', 'Amara', 'Grace', 'Maya', 'Roisin', 'Yasmin', 'Kate', 'Lucy', 'Ines', 'Joy', 'Harriet', 'Ada', 'Seren'],
      hair: { ponytail: 4, bun: 3, braid: 2, pixie: 2 },
      brow: { thick: [0.011, 0.014], tilt: [-0.14, -0.06] },
      beard: 0,
    },
    unit: {
      head: { size: [0.21, 0.23, 0.21], offset: [0, 0.12, 0], taper: 0, bevel: 0.05 },
      morph: {
        // a plated trunk over a waist joint
        pelvis: { size: [0.34, 0.18, 0.26] },
        belly: { size: [0.26, 0.17, 0.22] },
        chest: { size: [0.42, 0.27, 0.28] },
        neck: { size: [0.13, 0.09, 0.13] },
        // the eyes are two bars, across its face and across its back — the
        // side this camera sees — so the lit visor can be read
        eyeL: { size: [0.19, 0.05, 0.02], anchor: [0, 0, -0.5], pivot: [0, -0.002, -0.005] },
        eyeR: { size: [0.19, 0.05, 0.02], anchor: [0, 0, 0.5], pivot: [0, -0.002, 0.005] },
        maw: { hide: true }, jaw: { hide: true }, brow: { hide: true },
        shoulderL: { size: [0.19, 0.15, 0.19] }, shoulderR: { size: [0.19, 0.15, 0.19] },
        armL: { size: [0.09, 0.33, 0.09] }, armR: { size: [0.09, 0.33, 0.09] },
        foreArmL: { size: [0.12, 0.25, 0.12] }, foreArmR: { size: [0.12, 0.25, 0.12] },
        handL: { size: [0.09, 0.09, 0.055] }, handR: { size: [0.09, 0.09, 0.055] },
        // piston legs on flat rubber feet
        thighL: { size: [0.14, 0.43, 0.16] }, thighR: { size: [0.14, 0.43, 0.16] },
        shinL: { size: [0.12, 0.4, 0.14] }, shinR: { size: [0.12, 0.4, 0.14] },
        footL: { size: [0.13, 0.07, 0.3], color: 0x1a1d22 }, footR: { size: [0.13, 0.07, 0.3], color: 0x1a1d22 },
      },
      height: [1.7, 1.8],
      girth: [1.0, 1.06],
      names: [],
      hair: {},
      brow: { thick: [0, 0], tilt: [0, 0] },
      beard: 0,
    },
  },

  surnames: ['Mercer', 'Brennan', 'Okoro', 'Adeyemi', 'Harlow', 'Carney', 'Reid', 'Hale', 'Nair', 'Kowalski', 'Byrne', 'Doyle',
    'Shah', 'Mensah', 'Hughes', 'Price', 'Ward', 'Quinn', 'Rahman', 'Evans', 'Walsh', 'Achebe', 'Novak', 'Lloyd', 'Sharma',
    'Boateng', 'Fraser', 'Kaur', 'Duffy', 'Moreno', 'Clarke', 'Osei', 'Pearce', 'Hart', 'Iqbal', 'Flynn', 'Reyes', 'Marsh',
    'Kane', 'Abbott', 'Cole', 'Obi', 'Frost', 'Lowe', 'Maddox', 'Nwosu', 'Rowe', 'Stone', 'Tate', 'Vance'],
  series: ['RL', 'RX', 'WD', 'HX', 'KT', 'MU'],
  nicknames: {
    sentry: ['Brick', 'Anvil', 'Iron', 'Bulwark', 'Tank', 'Stoic', 'Gate', 'Flint'],
    keeper: ['Gloves', 'Cat', 'Spider', 'Safe Hands', 'Fingertips', 'Sweeper', 'Wall', 'Magnet'],
    relief: ['Old Faithful', 'Tin', 'Clockwork', 'Patience', 'Sparky', 'Tick'],
  },

  skins: SKINS,
  irises: IRISES,
  hairColours: HAIR,
  sclera: 0xe4ddd0,
  lip: 0.64,
  hairDepth: [0.011, 0.014],

  augments: ['arm', 'optic', 'core'],

  // ── the rules of the roster ──────────────────────────────────────────
  bunks: [4, 6, 8, 12],
  bunkPrice: [0, 300, 700, 1400],
  start: ['sentry', 'sentry', 'keeper'],
  recruits: 3,
  missing: 2,
  wounds: 2,
  rebuild: 400,
  shelter: 0.4,
  ranks: [
    { name: 'Recruit', dawns: 0, traits: 1 },
    { name: 'Regular', dawns: 2, traits: 1 },
    { name: 'Veteran', dawns: 5, traits: 2 },
    { name: 'Hardened', dawns: 10, traits: 2 },
    { name: 'Legend', dawns: 18, traits: 3 },
  ],
  nicknameAt: 2,
  nameMax: 22,
  gearMax: 44,
};
