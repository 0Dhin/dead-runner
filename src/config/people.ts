/**
 * The people (docs/systems/survivors.md): what a survivor is drawn from. A
 * person is a seed, a kind, a body and a role on the roster; everything here
 * is a pool the seed draws from (`meta/people.ts` for who they are,
 * `meta/look.ts` for how they look), so a person is the same on every read
 * and a save keeps a number. The rules of the roster — bunks, recruits,
 * wounds, the road, ranks — live here too, as numbers.
 */
import type { BoneMorph } from './zombies.ts';
import type { GarmentGear, RoleKind, Tone } from './roles.ts';

/** what a survivor is made of */
export type Kind = 'human' | 'cyborg' | 'robot';
/** the body a look is built on: a person's two, or a machine's two — a riot
 *  unit, and a bare endoskeleton */
export type Body = 'masc' | 'fem' | 'unit' | 'endo';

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
  /** the heads it may have, by weight */
  heads: { shape: HeadShape; weight: number }[];
  /** the trunk, arms and legs at their base sizes: a build scales them
   *  (`BuildDef.scale`), and the role's garment goes over them */
  morph: Record<string, BoneMorph>;
  /** the builds it may have, by weight */
  builds: Partial<Record<BuildKind, number>>;
  /** what a machine is built with, and its bones' colours, tones of the
   *  role's palette */
  gear?: GarmentGear[];
  tint?: Record<string, Tone>;
  /** a machine's head (`meta/look.ts`); absent, a person's face and hair */
  chassis?: 'unit' | 'endo';
  /** height and a width multiplier, each a range the seed picks in, before
   *  the build's */
  height: [number, number];
  girth: [number, number];
  /** its first names */
  names: string[];
  /** hair styles it may draw, by weight */
  hair: Partial<Record<HairStyle, number>>;
  /** the brows it is drawn with: thickness range, and how they tilt (+ stern, − arched) */
  brow: { thick: [number, number]; tilt: [number, number] };
  /** facial hair it may draw, by weight, `none` among them */
  facial: Partial<Record<FacialHair | 'none', number>>;
  /** the chance of a scar, and of glasses */
  scar: number;
  glasses: number;
}

/** a body's frame: a height and a girth on the body's, and each part scaled
 *  (x, y, z) about its joint, carrying what hangs from it — broad in the
 *  shoulders, heavy in the belly */
export type BuildKind = 'average' | 'lean' | 'broad' | 'heavy' | 'stocky';
/** what a build may scale: the trunk's three bones by name, a limb's on both sides */
export type BuildPart = 'chest' | 'belly' | 'pelvis' | 'shoulder' | 'arm' | 'foreArm' | 'thigh' | 'shin';
export interface BuildDef {
  height: number;
  girth: number;
  /** how heavily they move (`Manner.weight`): 1 average, over it slower and planted */
  weight: number;
  scale: Partial<Record<BuildPart, [number, number, number]>>;
}

/** how hair is built round a head (`meta/look.ts`) */
export type HairStyle =
  | 'crew' | 'buzz' | 'curly' | 'bald' | 'balding' | 'mohawk' | 'slick' | 'long' | 'topknot' | 'afro'
  | 'ponytail' | 'bun' | 'braid' | 'pixie';
/** every style, in the order a body's weights are read */
export const HAIR_STYLES: HairStyle[] = [
  'crew', 'buzz', 'curly', 'bald', 'balding', 'mohawk', 'slick', 'long', 'topknot', 'afro', 'ponytail', 'bun', 'braid', 'pixie',
];

/** what grows on a face below the eyes */
export type FacialHair = 'stubble' | 'moustache' | 'goatee' | 'beard' | 'full';
export const FACIAL_HAIR: (FacialHair | 'none')[] = ['none', 'stubble', 'moustache', 'goatee', 'beard', 'full'];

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
// natural hair, dark to fair, then a warm grey (a cool one reads as steel).
// Held under the ball at noon: nothing pale
const HAIR = [0x1c1714, 0x2f261f, 0x4a3222, 0x6a4a2a, 0x7a4424, 0x9a7446, 0x77706a];

/** the whole of `CONFIG.people` */
export interface PeopleConfig {
  kinds: Record<Kind, KindDef>;
  bodies: Record<Body, BodyDef>;
  /** the frames a body is built on (`BodyDef.builds`) */
  builds: Record<BuildKind, BuildDef>;
  surnames: string[];
  series: string[];
  skins: [number, number][];
  irises: number[];
  hairColours: number[];
  /** a crest dyed now and then, never pale, red or teal */
  dyes: number[];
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
  /** …and how many of those may be lights (`Gear.glow`) */
  glowMax: number;
  /** a name's longest, as typed */
  nameMax: number;
}

export const PEOPLE: PeopleConfig = {
  kinds: {
    human: { name: 'Human', bodies: ['masc', 'fem'], weight: 7, price: 120, heals: true, mend: 60, turns: true },
    cyborg: { name: 'Cyborg', bodies: ['masc', 'fem'], weight: 2, price: 320, heals: true, mend: 60, turns: true },
    robot: { name: 'Robot', bodies: ['unit', 'endo'], weight: 1, price: 520, heals: false, mend: 80, turns: false },
  },

  bodies: {
    masc: {
      heads: [
        { shape: { size: [0.27, 0.305, 0.29], offset: [0, 0.11, 0], taper: -0.14, bevel: 0.05 }, weight: 3 },
        // long, narrow and a sharper jaw
        { shape: { size: [0.255, 0.32, 0.285], offset: [0, 0.115, 0], taper: -0.18, bevel: 0.045 }, weight: 2 },
        // round and soft
        { shape: { size: [0.285, 0.295, 0.29], offset: [0, 0.108, 0], taper: -0.08, bevel: 0.06 }, weight: 2 },
        // a block, the jaw as wide as the brow
        { shape: { size: [0.28, 0.3, 0.29], offset: [0, 0.11, 0], taper: -0.04, bevel: 0.04 }, weight: 1 },
      ],
      morph: {
        pelvis: { size: [0.34, 0.17, 0.23] },
        belly: { size: [0.34, 0.19, 0.24] },
        chest: { size: [0.43, 0.27, 0.28], taper: [-0.05, -0.02] },
        shoulderL: { size: [0.16, 0.13, 0.16] }, shoulderR: { size: [0.16, 0.13, 0.16] },
        armL: { size: [0.115, 0.33, 0.125] }, armR: { size: [0.115, 0.33, 0.125] },
        foreArmL: { size: [0.105, 0.25, 0.11] }, foreArmR: { size: [0.105, 0.25, 0.11] },
        thighL: { size: [0.155, 0.43, 0.175] }, thighR: { size: [0.155, 0.43, 0.175] },
        shinL: { size: [0.125, 0.4, 0.145] }, shinR: { size: [0.125, 0.4, 0.145] },
      },
      builds: { average: 4, lean: 2, broad: 2, heavy: 2, stocky: 1 },
      height: [1.7, 1.86],
      girth: [1.0, 1.05],
      names: ['Dan', 'Tom', 'Pete', 'Sam', 'Joe', 'Lee', 'Ravi', 'Kofi', 'Marek', 'Tariq', 'Callum', 'Owen', 'Rhys', 'Jamal',
        'Hugh', 'Nathan', 'Ali', 'Declan', 'Ben', 'Femi', 'Stefan', 'Kieran', 'Ash', 'Jonah', 'Liam', 'Rafe', 'Eddie', 'Arjun', 'Mo', 'Isaac'],
      hair: { crew: 4, buzz: 3, curly: 2, bald: 2, balding: 1, mohawk: 1, slick: 2, long: 1, topknot: 1, afro: 1 },
      brow: { thick: [0.017, 0.021], tilt: [0.03, 0.1] },
      facial: { none: 5, stubble: 3, moustache: 1, goatee: 1.5, beard: 2, full: 2 },
      scar: 0.12,
      glasses: 0.08,
    },
    fem: {
      heads: [
        { shape: { size: [0.265, 0.295, 0.285], offset: [0, 0.115, 0], taper: -0.2, bevel: 0.04 }, weight: 3 },
        // a heart: a wide brow and a narrow chin
        { shape: { size: [0.27, 0.3, 0.285], offset: [0, 0.115, 0], taper: -0.27, bevel: 0.04 }, weight: 2 },
        { shape: { size: [0.275, 0.29, 0.285], offset: [0, 0.112, 0], taper: -0.12, bevel: 0.055 }, weight: 2 },
        { shape: { size: [0.255, 0.31, 0.28], offset: [0, 0.118, 0], taper: -0.2, bevel: 0.04 }, weight: 1 },
      ],
      morph: {
        pelvis: { size: [0.35, 0.17, 0.23] },
        belly: { size: [0.27, 0.19, 0.22] },
        chest: { size: [0.41, 0.25, 0.235], taper: [-0.24, -0.1] },
        shoulderL: { size: [0.17, 0.13, 0.16] }, shoulderR: { size: [0.17, 0.13, 0.16] },
        armL: { size: [0.105, 0.33, 0.115] }, armR: { size: [0.105, 0.33, 0.115] },
        foreArmL: { size: [0.095, 0.25, 0.1] }, foreArmR: { size: [0.095, 0.25, 0.1] },
        thighL: { size: [0.15, 0.43, 0.17] }, thighR: { size: [0.15, 0.43, 0.17] },
        shinL: { size: [0.118, 0.4, 0.138] }, shinR: { size: [0.118, 0.4, 0.138] },
      },
      builds: { average: 4, lean: 2, broad: 1, heavy: 1, stocky: 1 },
      height: [1.64, 1.82],
      girth: [0.95, 1.0],
      names: ['Nia', 'Jess', 'Beth', 'Priya', 'Aisha', 'Sian', 'Hannah', 'Zara', 'Megan', 'Chloe', 'Imani', 'Freya', 'Leah', 'Rosa',
        'Tamsin', 'Nadia', 'Carys', 'Ellie', 'Amara', 'Grace', 'Maya', 'Roisin', 'Yasmin', 'Kate', 'Lucy', 'Ines', 'Joy', 'Harriet', 'Ada', 'Seren'],
      hair: { ponytail: 4, bun: 3, braid: 2, pixie: 2, long: 3, afro: 1, curly: 1, buzz: 1, mohawk: 0.5 },
      brow: { thick: [0.011, 0.014], tilt: [-0.14, -0.06] },
      facial: { none: 1 },
      scar: 0.08,
      glasses: 0.08,
    },
    // a riot unit: plated, square, a visor for eyes
    unit: {
      heads: [{ shape: { size: [0.21, 0.23, 0.21], offset: [0, 0.12, 0], taper: 0, bevel: 0.05 }, weight: 1 }],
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
      gear: [
        // a hydraulic spine down the waist's back
        { bone: 'belly', offset: [0, 0.085, 0.115], size: [0.06, 0.15, 0.025], color: 'gloves' },
        // unit bands on the pauldrons, painted, never lit
        { bone: 'shoulderL', offset: [0, 0.08, 0], size: [0.2, 0.02, 0.2], color: 'trim' },
        { bone: 'shoulderR', offset: [0, 0.08, 0], size: [0.2, 0.02, 0.2], color: 'trim' },
        // the elbow and knee actuators
        { bone: 'foreArmL', offset: [0, 0.01, 0], size: [0.14, 0.06, 0.14], color: 0x1f2329 },
        { bone: 'foreArmR', offset: [0, 0.01, 0], size: [0.14, 0.06, 0.14], color: 0x1f2329 },
        { bone: 'shinL', offset: [0, 0.01, 0], size: [0.17, 0.08, 0.19], color: 0x1f2329 },
        { bone: 'shinR', offset: [0, 0.01, 0], size: [0.17, 0.08, 0.19], color: 0x1f2329 },
        // the rams on the back of each thigh, and the calf plates
        { bone: 'thighL', offset: [0, -0.2, 0.095], size: [0.05, 0.3, 0.05], color: 'gloves' },
        { bone: 'thighR', offset: [0, -0.2, 0.095], size: [0.05, 0.3, 0.05], color: 'gloves' },
        { bone: 'shinL', offset: [0, -0.21, 0.085], size: [0.13, 0.3, 0.03], color: 'jacket' },
        { bone: 'shinR', offset: [0, -0.21, 0.085], size: [0.13, 0.3, 0.03], color: 'jacket' },
      ],
      chassis: 'unit',
      builds: { average: 3, heavy: 1 },
      height: [1.7, 1.8],
      girth: [1.0, 1.06],
      names: [],
      hair: {},
      brow: { thick: [0, 0], tilt: [0, 0] },
      facial: { none: 1 },
      scar: 0,
      glasses: 0,
    },
    // a bare endoskeleton: a steel skull and rods, a ribcage over a dark
    // core, pistons down the backs of the limbs, and two eyes that burn
    endo: {
      heads: [{ shape: { size: [0.2, 0.235, 0.22], offset: [0, 0.12, 0], taper: -0.3, bevel: 0.035 }, weight: 1 }],
      morph: {
        // the hips a dark block, their crests steel (`gear`)
        pelvis: { size: [0.2, 0.08, 0.12] },
        // the belly is the lumbar column
        belly: { size: [0.075, 0.19, 0.075] },
        chest: { size: [0.3, 0.24, 0.17], taper: [-0.2, -0.1] },
        neck: { size: [0.055, 0.085, 0.055] },
        eyeL: { hide: true }, eyeR: { hide: true }, maw: { hide: true }, brow: { hide: true },
        jaw: { size: [0.14, 0.035, 0.11], taper: [-0.25, 0] },
        shoulderL: { size: [0.095, 0.085, 0.095] }, shoulderR: { size: [0.095, 0.085, 0.095] },
        armL: { size: [0.048, 0.33, 0.048] }, armR: { size: [0.048, 0.33, 0.048] },
        foreArmL: { size: [0.042, 0.25, 0.045] }, foreArmR: { size: [0.042, 0.25, 0.045] },
        handL: { size: [0.08, 0.08, 0.034] }, handR: { size: [0.08, 0.08, 0.034] },
        fingersL: { size: [0.075, 0.08, 0.026] }, fingersR: { size: [0.075, 0.08, 0.026] },
        thumbL: { size: [0.022, 0.055, 0.026] }, thumbR: { size: [0.022, 0.055, 0.026] },
        thighL: { size: [0.058, 0.43, 0.058] }, thighR: { size: [0.058, 0.43, 0.058] },
        shinL: { size: [0.05, 0.4, 0.05] }, shinR: { size: [0.05, 0.4, 0.05] },
        footL: { size: [0.1, 0.045, 0.26] }, footR: { size: [0.1, 0.045, 0.26] },
      },
      tint: {
        pelvis: 'trousers', belly: 'trousers', chest: 'trousers', neck: 'gloves', jaw: 'gloves',
        shoulderL: 'trousers', shoulderR: 'trousers', armL: 'gloves', armR: 'gloves', foreArmL: 'gloves', foreArmR: 'gloves',
        handL: 'gloves', handR: 'gloves', fingersL: 'gloves', fingersR: 'gloves', thumbL: 'gloves', thumbR: 'gloves',
        thighL: 'gloves', thighR: 'gloves', shinL: 'gloves', shinR: 'gloves', footL: 'gloves', footR: 'gloves',
      },
      gear: [
        // the ribcage: four ribs round the dark core, a collarbone, a
        // sternum before and a spine behind
        { bone: 'chest', offset: [0, 0.05, 0], size: [0.31, 0.02, 0.2], color: 'gloves', bevel: 0.006 },
        { bone: 'chest', offset: [0, 0.1, 0], size: [0.33, 0.02, 0.205], color: 'gloves', bevel: 0.006 },
        { bone: 'chest', offset: [0, 0.15, 0], size: [0.33, 0.02, 0.205], color: 'gloves', bevel: 0.006 },
        { bone: 'chest', offset: [0, 0.2, 0], size: [0.31, 0.02, 0.2], color: 'gloves', bevel: 0.006 },
        { bone: 'chest', offset: [0, 0.238, -0.02], size: [0.36, 0.022, 0.07], color: 'gloves', bevel: 0.008 },
        { bone: 'chest', offset: [0, 0.13, -0.092], size: [0.034, 0.22, 0.014], color: 'gloves', bevel: 0.005 },
        { bone: 'chest', offset: [0, 0.13, 0.09], size: [0.045, 0.26, 0.03], color: 'trim', bevel: 0.006 },
        // the hips' crests, angled out from the column
        { bone: 'pelvis', offset: [-0.085, 0.07, 0], size: [0.1, 0.028, 0.13], color: 'gloves', bevel: 0.01, rot: [0, 0, 0.35] },
        { bone: 'pelvis', offset: [0.085, 0.07, 0], size: [0.1, 0.028, 0.13], color: 'gloves', bevel: 0.01, rot: [0, 0, -0.35] },
        // a piston down the back of each upper arm, the elbow's ball
        { bone: 'armL', offset: [0, -0.17, 0.034], size: [0.022, 0.2, 0.022], color: 'trim' },
        { bone: 'armR', offset: [0, -0.17, 0.034], size: [0.022, 0.2, 0.022], color: 'trim' },
        { bone: 'armL', offset: [0, -0.33, 0], size: [0.062, 0.058, 0.062], color: 'trousers', bevel: 0.02 },
        { bone: 'armR', offset: [0, -0.33, 0], size: [0.062, 0.058, 0.062], color: 'trousers', bevel: 0.02 },
        // the forearm's second bone, and the wrist
        { bone: 'foreArmL', offset: [0.03, -0.125, 0], size: [0.026, 0.22, 0.028], color: 'gloves' },
        { bone: 'foreArmR', offset: [-0.03, -0.125, 0], size: [0.026, 0.22, 0.028], color: 'gloves' },
        { bone: 'foreArmL', offset: [0, -0.25, 0], size: [0.052, 0.03, 0.05], color: 'trousers' },
        { bone: 'foreArmR', offset: [0, -0.25, 0], size: [0.052, 0.03, 0.05], color: 'trousers' },
        // the hip's ball, a ram down the back of the thigh, the knee
        { bone: 'thighL', offset: [0, -0.01, 0], size: [0.08, 0.075, 0.08], color: 'trousers', bevel: 0.025 },
        { bone: 'thighR', offset: [0, -0.01, 0], size: [0.08, 0.075, 0.08], color: 'trousers', bevel: 0.025 },
        { bone: 'thighL', offset: [0, -0.21, 0.045], size: [0.03, 0.28, 0.03], color: 'trim' },
        { bone: 'thighR', offset: [0, -0.21, 0.045], size: [0.03, 0.28, 0.03], color: 'trim' },
        { bone: 'thighL', offset: [0, -0.43, 0], size: [0.074, 0.068, 0.074], color: 'trousers', bevel: 0.022 },
        { bone: 'thighR', offset: [0, -0.43, 0], size: [0.074, 0.068, 0.074], color: 'trousers', bevel: 0.022 },
        // a calf ram, and the ankle
        { bone: 'shinL', offset: [0, -0.17, 0.04], size: [0.026, 0.24, 0.026], color: 'trim' },
        { bone: 'shinR', offset: [0, -0.17, 0.04], size: [0.026, 0.24, 0.026], color: 'trim' },
        { bone: 'shinL', offset: [0, -0.4, 0], size: [0.056, 0.04, 0.056], color: 'trousers' },
        { bone: 'shinR', offset: [0, -0.4, 0], size: [0.056, 0.04, 0.056], color: 'trousers' },
      ],
      chassis: 'endo',
      builds: { average: 2, lean: 1 },
      height: [1.72, 1.84],
      girth: [1.0, 1.03],
      names: [],
      hair: {},
      brow: { thick: [0, 0], tilt: [0, 0] },
      facial: { none: 1 },
      scar: 0,
      glasses: 0,
    },
  },

  builds: {
    average: { height: 1, girth: 1, weight: 1, scale: {} },
    // tall and spare
    lean: {
      height: 1.04, girth: 0.9, weight: 0.85,
      scale: { chest: [0.9, 1, 0.86], belly: [0.8, 1, 0.8], pelvis: [0.92, 1, 0.92], shoulder: [0.9, 1, 0.9], arm: [0.86, 1, 0.86], foreArm: [0.86, 1, 0.86], thigh: [0.86, 1, 0.86], shin: [0.86, 1, 0.86] },
    },
    // big in the shoulders and the arms, narrow at the waist
    broad: {
      height: 1.02, girth: 1.03, weight: 1.1,
      scale: { chest: [1.2, 1.04, 1.08], shoulder: [1.3, 1.14, 1.2], arm: [1.18, 1, 1.14], foreArm: [1.14, 1, 1.1], belly: [0.92, 1, 0.94], pelvis: [0.96, 1, 0.96] },
    },
    // a belly, a deep chest, heavy legs
    heavy: {
      height: 0.99, girth: 1.08, weight: 1.3,
      scale: { belly: [1.38, 1.1, 1.6], chest: [1.14, 1.02, 1.24], pelvis: [1.18, 1, 1.2], shoulder: [1.1, 1, 1.1], arm: [1.14, 1, 1.14], foreArm: [1.08, 1, 1.08], thigh: [1.2, 1, 1.16], shin: [1.1, 1, 1.1] },
    },
    // short and solid
    stocky: {
      height: 0.9, girth: 1.08, weight: 1.15,
      scale: { chest: [1.1, 0.95, 1.1], belly: [1.1, 0.95, 1.12], shoulder: [1.12, 1, 1.12], arm: [1.14, 0.93, 1.14], foreArm: [1.1, 0.93, 1.1], thigh: [1.14, 0.92, 1.1], shin: [1.1, 0.92, 1.08] },
    },
  },

  surnames: ['Mercer', 'Brennan', 'Okoro', 'Adeyemi', 'Harlow', 'Carney', 'Reid', 'Hale', 'Nair', 'Kowalski', 'Byrne', 'Doyle',
    'Shah', 'Mensah', 'Hughes', 'Price', 'Ward', 'Quinn', 'Rahman', 'Evans', 'Walsh', 'Achebe', 'Novak', 'Lloyd', 'Sharma',
    'Boateng', 'Fraser', 'Kaur', 'Duffy', 'Moreno', 'Clarke', 'Osei', 'Pearce', 'Hart', 'Iqbal', 'Flynn', 'Reyes', 'Marsh',
    'Kane', 'Abbott', 'Cole', 'Obi', 'Frost', 'Lowe', 'Maddox', 'Nwosu', 'Rowe', 'Stone', 'Tate', 'Vance'],
  series: ['RL', 'RX', 'WD', 'HX', 'KT', 'MU'],

  skins: SKINS,
  irises: IRISES,
  hairColours: HAIR,
  dyes: [0x2e4a8a, 0x2f6a3a, 0x5a2a7a, 0x8a5a1a],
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
  gearMax: 88,
  glowMax: 6,
};
