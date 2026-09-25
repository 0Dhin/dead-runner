/**
 * The horde's rows: the bestiary's words, the sim's numbers, and the look.
 * The kind is the body (plan, skin, eyes) and the person is the cloth, muted
 * so the kind reads first. See docs/systems/horde.md.
 */
export type ZombieType = 'walker' | 'runner' | 'brute';

/** A body's shape by bone name (`render/body.ts`), metres at scale 1. */
export interface BoneMorph {
  size?: [number, number, number];
  offset?: [number, number, number];
  pivot?: [number, number, number];
  taper?: [number, number];
  bevel?: number;
  /** where an anchored bone's pivot is stated from; `pivot` then nudges it */
  anchor?: [number, number, number];
  /** a survivor bone's own colour; the horde colours through its look's slots */
  color?: number;
  hide?: true;
}

/** morphs layered bone by bone, the later layer winning field by field */
export function mergeMorph(...layers: (Record<string, BoneMorph> | undefined)[]): Record<string, BoneMorph> {
  const out: Record<string, BoneMorph> = {};
  for (const layer of layers) {
    if (!layer) continue;
    for (const [bone, m] of Object.entries(layer)) out[bone] = { ...out[bone], ...m };
  }
  return out;
}

/** a cloth colour, or the colour of something the body already has */
export type Paint = number | 'top' | 'skin';

/** How one hanging piece moves (`swingPiece`): how freely it swings, and
 *  whether it hangs plumb. A band round the chest is { 0, false }. */
export interface ClothPiece { swing: number; hang: boolean }

/** What a body was wearing: slot colours (`SLOTS`) and the cloth bones — a
 *  hood or hat is `hair`, a tie or apron `strap`, a coat's tail `tail`. Each
 *  colour in `top` is a colourway. */
export interface Outfit {
  /** for these notes, never the player */
  name: string;
  weight: number;
  top: number[];
  bottom: Paint;
  /** the lower leg: the trousers (`'bottom'`), bare, or a colour — socks */
  shin: Paint | 'bottom';
  sleeve: 'top' | 'skin';
  /** the upper arm; the top's unless it says */
  arm?: 'top' | 'skin';
  shoes: Paint;
  /** `'natural'` is a colour of `HAIR` rolled per body */
  hair?: Paint | 'natural';
  accent?: Paint;
  coat?: Paint;
  morph?: Record<string, BoneMorph>;
  /** a sized strap or tail that says nothing hangs and swings freely */
  cloth?: Partial<Record<'strap' | 'tail', ClothPiece>>;
}

/** a row that works against a body, and why, linked from the horde's page */
export interface Counter {
  kind: 'ball' | 'paddle' | 'drop' | 'perk';
  id: string;
  why: string;
}

export interface ZombieDef {
  // ── the bestiary's words ──
  name: string;
  role: string;
  line: string;
  tell: string;
  counter: string;
  counters: Counter[];
  /** a question mark on the horde's page until one is put down */
  hidden?: boolean;
  // ── the sim's numbers ──
  /** collision radius — the one hit shape the ball ever sees */
  r: number;
  hp: number;
  /** forward walking pace, units/s */
  speed: number;
  /** hard cap on lateral drift, units/s — what keeps it a fair target */
  drift: number;
  /** 0..1 — share of its time spent standing */
  idleFrac: number;
  /** seconds between re-decisions */
  decideMin: number;
  decideMax: number;
  /** how far either side of its entry lane it may wander */
  spread: number;
  /** 0..1 — how much a new drift target is pulled toward the paddle */
  track: number;
  /** a separation is split by the inverse of this, so a brute barely notices a walker */
  mass: number;
  /** sideways drive while advancing, units/s, so it arcs in. Bounded by
   *  `drift`: cut one and cut the other with it. */
  orbit: number;
  orbitFlip: number;
  /** the band a body draws its hold line in; kept narrow, or no mass forms */
  holdNear: number;
  holdFar: number;
  /** chance per decision while holding that it presses on */
  pressChance: number;
  /** …and the seconds after which it presses regardless, so a board cannot stall */
  holdSeconds: number;
  paceVary: number;
  /** seconds a non-lethal hit freezes it */
  stagger: number;
  /** units/s the hit shoves it at (decays at `HORDE.knockDecay`) */
  knock: number;
  score: number;
  // ── presentation ──
  /** height in arena units (the rig is 1.75 at scale 1), and a width multiplier */
  height: number;
  girth: number;
  /** the skin a kind is read by, and its hands a step lighter */
  skin: number;
  hands: number;
  eyes: number;
  /** bones reshaped by name; the root stands on the legs and the stride scales with them */
  plan: Record<string, BoneMorph>;
  /** the first outfit's first colourway is the kind's signature, the portrait's */
  outfits: Outfit[];
}

// ── the body plans; the face is anchored to the head, so a plan never restates it

// a big hung head, a paunch, hands that reach the knee, thin legs
const WALKER_PLAN: Record<string, BoneMorph> = {
  head: { size: [0.3, 0.29, 0.31], offset: [0, 0.14, 0], taper: [-0.12, -0.05], bevel: 0.055 },
  brow: { size: [0.26, 0.05, 0.065] },
  maw: { size: [0.13, 0.05, 0.02] },
  jaw: { size: [0.21, 0.07, 0.17], offset: [0, -0.04, 0] },
  chest: { size: [0.36, 0.25, 0.23], taper: [-0.1, -0.05] },
  belly: { size: [0.33, 0.2, 0.27], offset: [0, 0.095, -0.025], bevel: 0.06 },
  shoulderL: { size: [0.14, 0.11, 0.14], pivot: [-0.2, 0.18, 0] },
  shoulderR: { size: [0.14, 0.11, 0.14], pivot: [0.2, 0.18, 0] },
  armL: { size: [0.1, 0.38, 0.11], pivot: [-0.2, 0.18, 0], offset: [0, -0.19, 0] },
  armR: { size: [0.1, 0.38, 0.11], pivot: [0.2, 0.18, 0], offset: [0, -0.19, 0] },
  foreArmL: { size: [0.09, 0.3, 0.1], pivot: [0, -0.38, 0], offset: [0, -0.15, 0] },
  foreArmR: { size: [0.09, 0.3, 0.1], pivot: [0, -0.38, 0], offset: [0, -0.15, 0] },
  handL: { size: [0.11, 0.11, 0.065], pivot: [0, -0.305, 0], offset: [0, -0.055, 0] },
  handR: { size: [0.11, 0.11, 0.065], pivot: [0, -0.305, 0], offset: [0, -0.055, 0] },
  fingersL: { size: [0.1, 0.095, 0.055], pivot: [0, -0.11, 0.003], offset: [0, -0.0475, 0] },
  fingersR: { size: [0.1, 0.095, 0.055], pivot: [0, -0.11, 0.003], offset: [0, -0.0475, 0] },
  thighL: { size: [0.13, 0.43, 0.15] },
  thighR: { size: [0.13, 0.43, 0.15] },
  shinL: { size: [0.105, 0.4, 0.125] },
  shinR: { size: [0.105, 0.4, 0.125] },
};

// long legs under a short trunk, a V of a chest, a small head craned forward
const RUNNER_PLAN: Record<string, BoneMorph> = {
  pelvis: { size: [0.29, 0.15, 0.2] },
  belly: { size: [0.25, 0.17, 0.19], pivot: [0, 0.13, 0], offset: [0, 0.085, 0] },
  chest: { size: [0.37, 0.23, 0.22], pivot: [0, 0.17, 0], offset: [0, 0.115, 0], taper: [-0.22, -0.1] },
  neck: { size: [0.095, 0.13, 0.1], pivot: [0, 0.215, -0.01], offset: [0, 0.055, 0] },
  head: { size: [0.24, 0.24, 0.27], pivot: [0, 0.1, -0.02], offset: [0, 0.12, 0], taper: [-0.12, -0.05], bevel: 0.045 },
  brow: { size: [0.21, 0.04, 0.05] },
  jaw: { size: [0.17, 0.05, 0.14] },
  shoulderL: { size: [0.14, 0.12, 0.14], pivot: [-0.21, 0.175, 0] },
  shoulderR: { size: [0.14, 0.12, 0.14], pivot: [0.21, 0.175, 0] },
  armL: { size: [0.105, 0.34, 0.11], pivot: [-0.21, 0.175, 0], offset: [0, -0.17, 0] },
  armR: { size: [0.105, 0.34, 0.11], pivot: [0.21, 0.175, 0], offset: [0, -0.17, 0] },
  foreArmL: { size: [0.095, 0.27, 0.1], pivot: [0, -0.34, 0], offset: [0, -0.135, 0] },
  foreArmR: { size: [0.095, 0.27, 0.1], pivot: [0, -0.34, 0], offset: [0, -0.135, 0] },
  handL: { pivot: [0, -0.275, 0] },
  handR: { pivot: [0, -0.275, 0] },
  thighL: { size: [0.165, 0.5, 0.175], pivot: [-0.09, 0.02, 0], offset: [0, -0.25, 0] },
  thighR: { size: [0.165, 0.5, 0.175], pivot: [0.09, 0.02, 0], offset: [0, -0.25, 0] },
  shinL: { size: [0.14, 0.47, 0.15], pivot: [0, -0.5, 0], offset: [0, -0.235, 0] },
  shinR: { size: [0.14, 0.47, 0.15], pivot: [0, -0.5, 0], offset: [0, -0.235, 0] },
  footL: { pivot: [0, -0.5, 0.02] },
  footR: { pivot: [0, -0.5, 0.02] },
};

// a gorilla: traps to the ears, forearms wider at the wrist, short thick legs
const BRUTE_PLAN: Record<string, BoneMorph> = {
  pelvis: { size: [0.34, 0.17, 0.25] },
  belly: { size: [0.36, 0.2, 0.28], bevel: 0.05 },
  chest: { size: [0.46, 0.33, 0.31], offset: [0, 0.165, 0], taper: [-0.28, -0.15], bevel: 0.05 },
  neck: { size: [0.2, 0.06, 0.18], pivot: [0, 0.3, 0.02], offset: [0, 0.03, 0] },
  head: { size: [0.25, 0.245, 0.27], pivot: [0, 0.045, -0.05], offset: [0, 0.12, 0], taper: [-0.08, -0.04], bevel: 0.045 },
  brow: { size: [0.25, 0.065, 0.075] },
  jaw: { size: [0.23, 0.085, 0.18] },
  shoulderL: { size: [0.22, 0.16, 0.22], pivot: [-0.25, 0.26, 0], offset: [0, 0.01, 0], bevel: 0.06 },
  shoulderR: { size: [0.22, 0.16, 0.22], pivot: [0.25, 0.26, 0], offset: [0, 0.01, 0], bevel: 0.06 },
  armL: { size: [0.14, 0.34, 0.15], pivot: [-0.275, 0.25, 0], offset: [0, -0.17, 0] },
  armR: { size: [0.14, 0.34, 0.15], pivot: [0.275, 0.25, 0], offset: [0, -0.17, 0] },
  // wider at the wrist: a positive taper on a hanging limb
  foreArmL: { size: [0.16, 0.3, 0.17], pivot: [0, -0.34, 0], offset: [0, -0.15, 0], taper: [0.28, 0.22] },
  foreArmR: { size: [0.16, 0.3, 0.17], pivot: [0, -0.34, 0], offset: [0, -0.15, 0], taper: [0.28, 0.22] },
  handL: { size: [0.14, 0.13, 0.095], pivot: [0, -0.3, 0], offset: [0, -0.065, 0], bevel: 0.03 },
  handR: { size: [0.14, 0.13, 0.095], pivot: [0, -0.3, 0], offset: [0, -0.065, 0], bevel: 0.03 },
  fingersL: { size: [0.13, 0.09, 0.085], pivot: [0, -0.13, 0.004], offset: [0, -0.045, 0], bevel: 0.025 },
  fingersR: { size: [0.13, 0.09, 0.085], pivot: [0, -0.13, 0.004], offset: [0, -0.045, 0], bevel: 0.025 },
  thumbL: { size: [0.05, 0.08, 0.06], pivot: [-0.075, -0.06, -0.012], offset: [0, -0.04, 0] },
  thumbR: { size: [0.05, 0.08, 0.06], pivot: [0.075, -0.06, -0.012], offset: [0, -0.04, 0] },
  thighL: { size: [0.2, 0.36, 0.22], pivot: [-0.11, 0.023, 0], offset: [0, -0.18, 0], taper: [-0.1, -0.08] },
  thighR: { size: [0.2, 0.36, 0.22], pivot: [0.11, 0.023, 0], offset: [0, -0.18, 0], taper: [-0.1, -0.08] },
  shinL: { size: [0.17, 0.34, 0.19], pivot: [0, -0.36, 0], offset: [0, -0.17, 0], taper: [-0.06, -0.06] },
  shinR: { size: [0.17, 0.34, 0.19], pivot: [0, -0.36, 0], offset: [0, -0.17, 0], taper: [-0.06, -0.06] },
  footL: { size: [0.15, 0.1, 0.3], pivot: [0, -0.36, 0.02], offset: [0, -0.04, -0.07] },
  footR: { size: [0.15, 0.1, 0.3], pivot: [0, -0.36, 0.02], offset: [0, -0.04, -0.07] },
};

// ── the outfits: muted, and no red (red is the breach line's and the eyes')

/** hair colours, lifted off black: near-black crowns read from above as top hats */
export const HAIR: number[] = [0x4a3a2c, 0x6a5038, 0x8a847a, 0x8c7a54, 0x6e4430, 0x35302c, 0xa39d92];

/** receding hair on the crown of a `head`-sized head: a full head hides the kind's skin */
const CROWN = (head: readonly number[], h = 0.06, grow = 0.01): BoneMorph => {
  const d = (head[2] + grow) * 0.62;
  return {
    size: [(head[0] + grow) * 0.94, h, d],
    offset: [0, 0.016 - 0.5 * h, head[2] / 2 + 0.01 - d / 2],
    taper: [0.2, 0.16], bevel: 0.03,
  };
};
const WALKER_HEAD = WALKER_PLAN.head.size!;
const RUNNER_HEAD = RUNNER_PLAN.head.size!;

const WALKER_OUTFITS: Outfit[] = [
  {
    name: 'office', weight: 3, top: [0xa9a697, 0x8a98a4, 0xa3957f], bottom: 0x3f4249, shin: 'bottom', sleeve: 'top',
    shoes: 0x2a2724, hair: 'natural', accent: 0x2b3552,
    morph: { hair: CROWN(WALKER_HEAD), strap: { size: [0.055, 0.24, 0.022], offset: [0, -0.12, -0.012] } },
  },
  {
    name: 'hoodie', weight: 3, top: [0x4d6466, 0x76693c, 0x3d4047, 0x5b4a5e], bottom: 0x34405a, shin: 'bottom', sleeve: 'top',
    shoes: 0x96968e, hair: 'top',
    // the hood down, bunched at the nape
    morph: { hair: { size: [0.27, 0.13, 0.12], anchor: [0, -0.38, 0.5], pivot: [0, 0, 0.005], bevel: 0.045 } },
  },
  {
    name: 'patient', weight: 2, top: [0x87a39d, 0x98a1b2], bottom: 'top', shin: 'skin', sleeve: 'skin', shoes: 'skin', coat: 'top',
    // the gown's open back, hanging to the knee
    morph: { tail: { size: [0.3, 0.42, 0.03], offset: [0, -0.21, 0.025] } },
  },
  {
    name: 'pyjamas', weight: 2, top: [0x6b6182, 0x5d7784], bottom: 'top', shin: 'bottom', sleeve: 'top', shoes: 0x75675a,
    hair: 0x98938a,
    morph: { hair: CROWN(WALKER_HEAD, 0.08, 0.02) },
  },
  {
    name: 'cook', weight: 1, top: [0x8a8274], bottom: 0x2f3136, shin: 'bottom', sleeve: 'skin', shoes: 0x26262a,
    hair: 'natural', accent: 0xbfb6a1,
    // the apron clears the paunch
    morph: { hair: CROWN(WALKER_HEAD), strap: { size: [0.3, 0.44, 0.025], anchor: [0, 0.12, -0.5], pivot: [0, 0, -0.055], offset: [0, -0.22, 0] } },
    cloth: { strap: { swing: 0.5, hang: true } },
  },
  {
    name: 'doctor', weight: 1, top: [0xb3b7b1], bottom: 0x393c43, shin: 'bottom', sleeve: 'top', shoes: 0x2a2a2d,
    hair: 0x69655f, coat: 'top',
    morph: { hair: CROWN(WALKER_HEAD), tail: { size: [0.34, 0.48, 0.035], offset: [0, -0.24, 0.03] } },
  },
];

const RUNNER_OUTFITS: Outfit[] = [
  // the signature: the hood up over the back and top of the head, the face open
  {
    name: 'hood up', weight: 2, top: [0x6a6d74, 0x3a3c42, 0x4a3f36], bottom: 0x383b44, shin: 'bottom', sleeve: 'top', shoes: 0x2a2a2a,
    hair: 'top',
    morph: { hair: { size: [0.27, 0.22, 0.28], anchor: [0, 0.08, 0.13], bevel: 0.06 } },
  },
  {
    name: 'jogger', weight: 3, top: [0x4a5d80, 0x684a63, 0x5c6949], bottom: 0x2a2b31, shin: 'skin', sleeve: 'skin',
    shoes: 0xa3a39b, hair: 'natural',
    morph: { hair: CROWN(RUNNER_HEAD, 0.06, 0.02) },
  },
  {
    name: 'courier', weight: 2, top: [0x2e3238], bottom: 0x2f3440, shin: 'bottom', sleeve: 'top', shoes: 0x1f2024,
    hair: 'natural', accent: 0xa3b03c,
    // the vest's band, wrapped round the chest: it does not swing
    morph: { hair: CROWN(RUNNER_HEAD, 0.06, 0.02), strap: { size: [0.4, 0.06, 0.25], anchor: [0, -0.13, 0], pivot: [0, 0, 0], offset: [0, 0, 0] } },
    cloth: { strap: { swing: 0, hang: false } },
  },
  {
    name: 'football', weight: 1, top: [0x2f5d8c, 0x6d3a4a, 0xcbc4b3], bottom: 0x22242a, shin: 0xcbc4b3, sleeve: 'skin',
    shoes: 0x1c1c1f, hair: 'natural',
    morph: { hair: CROWN(RUNNER_HEAD, 0.06, 0.02) },
  },
];

const BRUTE_OUTFITS: Outfit[] = [
  // the signature: a doorman's vest over bare grey arms and a bald head
  {
    name: 'door', weight: 2, top: [0x222328, 0x2f2a26], bottom: 0x1e1f24, shin: 'bottom', sleeve: 'skin', arm: 'skin', shoes: 0x151517,
  },
  {
    // the cordon that fell: the Sentry's own riot line, turned
    name: 'riot', weight: 3, top: [0x252c3a], bottom: 0x232833, shin: 'bottom', sleeve: 'top', shoes: 0x1a1c20,
    hair: 0x1b1f27, accent: 0x2f3746,
    morph: {
      hair: { size: [0.3, 0.15, 0.3], anchor: [0, 0.31, 0.09], bevel: 0.06 },
      strap: { size: [0.46, 0.24, 0.07], offset: [0, -0.13, -0.01], bevel: 0.03 },
    },
    cloth: { strap: { swing: 0, hang: false } },
  },
  {
    name: 'site', weight: 2, top: [0x5a5e62, 0x4a4238], bottom: 0x3a4660, shin: 'bottom', sleeve: 'skin', shoes: 0x3a2e22,
    hair: 0xa88f3a, accent: 0xa6953a,
    morph: {
      // a hard hat, and the vest's band round the chest
      hair: { size: [0.3, 0.1, 0.33], anchor: [0, 0.45, 0.02], bevel: 0.04 },
      strap: { size: [0.48, 0.08, 0.35], anchor: [0, 0.29, 0], pivot: [0, 0, 0], offset: [0, 0, 0] },
    },
    cloth: { strap: { swing: 0, hang: false } },
  },
  {
    name: 'butcher', weight: 1, top: [0x6c6860], bottom: 0x2d2e33, shin: 'bottom', sleeve: 'skin', shoes: 0x202022,
    accent: 0xb7ad98,
    morph: { strap: { size: [0.42, 0.52, 0.03], offset: [0, -0.26, 0] } },
    cloth: { strap: { swing: 0.5, hang: true } },
  },
];

/** HP is the difficulty and pace the length: a slower body breaches less.
 *  The hold bands sit at fixed depths, so pace also decides whether a mass forms. */
export const ZOMBIES: Record<ZombieType, ZombieDef> = {
  // the shambler: slow, stops often, barely tracks — the horde's body
  walker: {
    name: 'Walker',
    role: 'The mass of the horde',
    line: 'Slow, and in no hurry. Hangs back in the crowd, then comes on when it decides to.',
    tell: 'Sallow and stooped, with red eyes. It stops more than it walks, and most of any crowd is these.',
    counter: 'Let it come. It stands more than it walks, so aim where it is rather than where it is going. Two hits, and the first one takes an arm off it.',
    counters: [
      { kind: 'drop', id: 'pierce', why: 'Threads a whole rank of them in one flight.' },
      { kind: 'ball', id: 'frost', why: 'Chills the crowd it stands in.' },
      { kind: 'ball', id: 'wildfire', why: 'One alight, and the crowd it stands in catches.' },
    ],
    r: 0.42, hp: 2, speed: 0.51, drift: 0.22, idleFrac: 0.3, decideMin: 1.8, decideMax: 4.6,
    spread: 1.5, track: 0.12, paceVary: 0.18, stagger: 0.45, knock: 2.2, score: 50,
    mass: 1, orbit: 0.05, orbitFlip: 0.4, holdNear: 5.2, holdFar: 9.8, pressChance: 0.24, holdSeconds: 12,
    height: 1.6, girth: 1, skin: 0x7c8a5a, hands: 0x93a56f, eyes: 0xff2a2a,
    plan: WALKER_PLAN, outfits: WALKER_OUTFITS,
  },
  // rarely stops, comes in on a curve, and actually comes for you
  runner: {
    name: 'Runner',
    role: 'The fast one',
    line: 'Fast, and comes in on a curve. Flinches away from a ball that nearly hits it.',
    tell: 'Lighter and quicker than the rest, with amber eyes. It cuts across the lane and rarely stands still.',
    counter: 'It gives up waiting early and curves in. Catch it wide and early; a near miss startles it, which buys a moment.',
    counters: [
      { kind: 'ball', id: 'frost', why: 'What it puts down shatters and chills the runners round it.' },
      { kind: 'paddle', id: 'blade', why: 'A fast ball for a fast body.' },
      { kind: 'paddle', id: 'net', why: 'Hold the ball, and serve it to where the runner is going to be.' },
    ],
    r: 0.32, hp: 1, speed: 1.23, drift: 1.17, idleFrac: 0.1, decideMin: 0.9, decideMax: 2.2,
    spread: 2.6, track: 0.42, paceVary: 0.22, stagger: 0.3, knock: 3.0, score: 80,
    mass: 0.7, orbit: 0.9, orbitFlip: 0.55, holdNear: 4.0, holdFar: 7.0, pressChance: 0.55, holdSeconds: 5,
    height: 1.35, girth: 0.85, skin: 0x8b7355, hands: 0xb8956a, eyes: 0xffb02a,
    plan: RUNNER_PLAN, outfits: RUNNER_OUTFITS,
  },
  // never stops, never swerves, goes to the front; the crowd queues behind it
  brute: {
    name: 'Brute',
    role: 'The heavy',
    line: 'Heavy. Holds near the front and takes four hits; the crowd parts around it.',
    tell: 'A head taller and broader, grey, with orange eyes. It never swerves, and everything queues behind it.',
    counter: 'Four hits, or one that hits for four. Do not let it reach the shield: it leans, and the crowd behind it follows.',
    counters: [
      { kind: 'ball', id: 'ember', why: 'Hits for a whole brute. One in one.' },
      { kind: 'ball', id: 'bowling', why: 'Ploughs through it and on into what queues behind.' },
      { kind: 'drop', id: 'blast', why: 'Takes everything around the hit.' },
      { kind: 'paddle', id: 'barrier', why: 'Hurts a body leaning on it.' },
    ],
    r: 0.6, hp: 4, speed: 0.33, drift: 0.15, idleFrac: 0.04, decideMin: 3.5, decideMax: 7,
    spread: 0.9, track: 0, paceVary: 0.1, stagger: 0.6, knock: 1.1, score: 200,
    mass: 3.4, orbit: 0, orbitFlip: 0, holdNear: 3.4, holdFar: 5.2, pressChance: 0.8, holdSeconds: 3,
    height: 2.05, girth: 1.4, skin: 0x5c5d63, hands: 0x7c7d84, eyes: 0xff5a2a,
    plan: BRUTE_PLAN, outfits: BRUTE_OUTFITS,
  },
};

/** What a body does between decisions, shared by every kind. */
export const HORDE = {
  /** 1/s a body's forward speed eases toward what it wants */
  speedEase: 2.6,
  /** …and its lateral speed; slower, so a change of mind reads as a turn */
  latEase: 3.4,
  /** how hard it steers at its drift target (1/s, before the drift cap) */
  steer: 1.6,
  /** a standing body's sideways shuffle, as a fraction of its drift */
  idleDrift: 0.22,
  /** a body that has given up holding walks this much faster */
  pressBoost: 1.18,
  /** how close the ball passes for a body to cower; it never changes the ball */
  nearRadius: 0.8,
  nearCooldown: 0.55,
  /** …and the sideways velocity that cower is worth, units/s */
  nearCower: 1.0,
  /** 1/s the shove from a hit bleeds off */
  knockDecay: 3.5,
  /** …and the cap on accumulated shove velocity, units/s */
  knockMax: 4.5,
  /** 1/s overlapping bodies push apart; the ball's rebound never sees it */
  separate: 11,
};
