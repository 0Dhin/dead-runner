/**
 * The horde's rows: the bestiary's words, the sim's numbers, and the look.
 * The kind is the body (plan, skin, eyes) and the person is the cloth, muted
 * so the kind reads first. See docs/systems/horde.md.
 */
/** in the order the table is read: the mass first, the dearest last (`board.cost`) */
export type ZombieType = 'walker' | 'runner' | 'brute' | 'warden';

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
  /** GUARD: a shield held up the lane. A ball whose contact normal points
   *  down the lane by at least `cone` (the cosine of the shield's half-width)
   *  lands on it: `points` of the guard are spent by the hit's damage and
   *  nothing else is hurt, until it is gone. A blow from the flank or behind,
   *  a blast, a fire, an arc and a bar that hurts all pass it. The guard is
   *  the sim's (`Sim.chip`); the shield the renderer hangs is the look's. */
  guard?: { points: number; cone: number };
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
  /** the chance a body walks on in a sleeve torn off one arm (and, a third of
   *  those, to the shoulder), a trouser leg torn to the knee, a hand bandaged */
  wear: { sleeve: number; shin: number; wrap: number };
}

// ── the body plans; the face is anchored to the head, so a plan never restates it

// Cartoon bodies, each read by its silhouette at forty pixels. The face is
// anchored to the head, so a plan sizes it and never places it.

// a big head on a thin neck with an underbite and a wide mouth, sloped shoulders
// over a paunch, long skinny arms ending in big mitts, and clown feet
const WALKER_PLAN: Record<string, BoneMorph> = {
  head: { size: [0.34, 0.31, 0.32], offset: [0, 0.145, 0], taper: [-0.06, -0.03], bevel: 0.07 },
  eyeL: { size: [0.085, 0.09, 0.02] },
  eyeR: { size: [0.085, 0.09, 0.02] },
  brow: { size: [0.27, 0.04, 0.06] },
  maw: { size: [0.19, 0.07, 0.02] },
  jaw: { size: [0.26, 0.085, 0.2], offset: [0, -0.04, -0.035], bevel: 0.03 },
  neck: { size: [0.09, 0.1, 0.1] },
  chest: { size: [0.33, 0.25, 0.22], taper: [0.1, 0.02] },
  belly: { size: [0.37, 0.21, 0.3], offset: [0, 0.1, -0.035], bevel: 0.07 },
  shoulderL: { size: [0.12, 0.1, 0.12], pivot: [-0.185, 0.17, 0] },
  shoulderR: { size: [0.12, 0.1, 0.12], pivot: [0.185, 0.17, 0] },
  armL: { size: [0.085, 0.39, 0.095], pivot: [-0.185, 0.17, 0], offset: [0, -0.195, 0] },
  armR: { size: [0.085, 0.39, 0.095], pivot: [0.185, 0.17, 0], offset: [0, -0.195, 0] },
  foreArmL: { size: [0.08, 0.31, 0.085], pivot: [0, -0.39, 0], offset: [0, -0.155, 0] },
  foreArmR: { size: [0.08, 0.31, 0.085], pivot: [0, -0.39, 0], offset: [0, -0.155, 0] },
  handL: { size: [0.135, 0.13, 0.075], pivot: [0, -0.31, 0], offset: [0, -0.065, 0], bevel: 0.03 },
  handR: { size: [0.135, 0.13, 0.075], pivot: [0, -0.31, 0], offset: [0, -0.065, 0], bevel: 0.03 },
  fingersL: { size: [0.125, 0.1, 0.065], pivot: [0, -0.13, 0.003], offset: [0, -0.05, 0], bevel: 0.025 },
  fingersR: { size: [0.125, 0.1, 0.065], pivot: [0, -0.13, 0.003], offset: [0, -0.05, 0], bevel: 0.025 },
  thighL: { size: [0.12, 0.43, 0.135] },
  thighR: { size: [0.12, 0.43, 0.135] },
  shinL: { size: [0.095, 0.4, 0.11] },
  shinR: { size: [0.095, 0.4, 0.11] },
  footL: { size: [0.15, 0.1, 0.34], offset: [0, -0.04, -0.08], bevel: 0.04 },
  footR: { size: [0.15, 0.1, 0.34], offset: [0, -0.04, -0.08], bevel: 0.04 },
};

// a gremlin: a big wedge of a head with huge eyes and a pointed chin on a long neck,
// a V of a trunk, long wiry arms with claws, long legs and long feet
const RUNNER_PLAN: Record<string, BoneMorph> = {
  pelvis: { size: [0.26, 0.14, 0.18] },
  belly: { size: [0.22, 0.16, 0.17], pivot: [0, 0.13, 0], offset: [0, 0.08, 0] },
  chest: { size: [0.36, 0.23, 0.22], pivot: [0, 0.16, 0], offset: [0, 0.115, 0], taper: [-0.25, -0.1] },
  neck: { size: [0.08, 0.13, 0.09], pivot: [0, 0.205, -0.01], offset: [0, 0.055, 0] },
  head: { size: [0.32, 0.29, 0.32], pivot: [0, 0.1, -0.03], offset: [0, 0.14, 0], taper: [-0.24, -0.1], bevel: 0.065 },
  eyeL: { size: [0.1, 0.1, 0.02] },
  eyeR: { size: [0.1, 0.1, 0.02] },
  brow: { size: [0.26, 0.035, 0.05], anchor: [0, 0.26, -0.5] },
  maw: { size: [0.14, 0.05, 0.02] },
  jaw: { size: [0.14, 0.05, 0.13], offset: [0, -0.025, -0.02] },
  shoulderL: { size: [0.12, 0.11, 0.12], pivot: [-0.2, 0.165, 0] },
  shoulderR: { size: [0.12, 0.11, 0.12], pivot: [0.2, 0.165, 0] },
  armL: { size: [0.1, 0.36, 0.105], pivot: [-0.2, 0.165, 0], offset: [0, -0.18, 0] },
  armR: { size: [0.1, 0.36, 0.105], pivot: [0.2, 0.165, 0], offset: [0, -0.18, 0] },
  foreArmL: { size: [0.09, 0.3, 0.095], pivot: [0, -0.36, 0], offset: [0, -0.15, 0] },
  foreArmR: { size: [0.09, 0.3, 0.095], pivot: [0, -0.36, 0], offset: [0, -0.15, 0] },
  handL: { size: [0.12, 0.11, 0.07], pivot: [0, -0.3, 0], offset: [0, -0.05, 0] },
  handR: { size: [0.12, 0.11, 0.07], pivot: [0, -0.3, 0], offset: [0, -0.05, 0] },
  fingersL: { size: [0.1, 0.115, 0.055], pivot: [0, -0.1, 0.003], offset: [0, -0.0575, 0], taper: [0.35, 0.3] },
  fingersR: { size: [0.1, 0.115, 0.055], pivot: [0, -0.1, 0.003], offset: [0, -0.0575, 0], taper: [0.35, 0.3] },
  thighL: { size: [0.16, 0.5, 0.17], pivot: [-0.09, 0.02, 0], offset: [0, -0.25, 0] },
  thighR: { size: [0.16, 0.5, 0.17], pivot: [0.09, 0.02, 0], offset: [0, -0.25, 0] },
  shinL: { size: [0.125, 0.48, 0.135], pivot: [0, -0.5, 0], offset: [0, -0.24, 0] },
  shinR: { size: [0.125, 0.48, 0.135], pivot: [0, -0.5, 0], offset: [0, -0.24, 0] },
  footL: { size: [0.12, 0.08, 0.33], pivot: [0, -0.5, 0.02], offset: [0, -0.035, -0.085] },
  footR: { size: [0.12, 0.08, 0.33], pivot: [0, -0.5, 0.02], offset: [0, -0.035, -0.085] },
};

// a hulk: a small head sunk forward between the shoulders under a heavy brow, a
// jutting jaw, a barrel of a chest, and the left arm half again the right, dragged
// low; short thick legs on big feet
const BRUTE_PLAN: Record<string, BoneMorph> = {
  pelvis: { size: [0.36, 0.18, 0.26] },
  belly: { size: [0.38, 0.21, 0.3], bevel: 0.06 },
  chest: { size: [0.52, 0.36, 0.34], offset: [0, 0.18, 0], taper: [-0.3, -0.15], bevel: 0.06 },
  neck: { size: [0.22, 0.05, 0.2], pivot: [0, 0.3, 0.02], offset: [0, 0.025, 0] },
  head: { size: [0.24, 0.22, 0.26], pivot: [0, 0.05, -0.08], offset: [0, 0.11, 0], taper: [0.06, 0.02], bevel: 0.05 },
  eyeL: { size: [0.065, 0.045, 0.02] },
  eyeR: { size: [0.065, 0.045, 0.02] },
  brow: { size: [0.27, 0.07, 0.07], anchor: [0, 0.24, -0.5] },
  maw: { size: [0.17, 0.06, 0.02] },
  jaw: { size: [0.27, 0.11, 0.22], offset: [0, -0.05, -0.045], bevel: 0.035 },
  shoulderL: { size: [0.26, 0.2, 0.25], pivot: [-0.29, 0.27, 0], offset: [0, 0.02, 0], bevel: 0.07 },
  shoulderR: { size: [0.2, 0.15, 0.2], pivot: [0.27, 0.27, 0], offset: [0, 0.01, 0], bevel: 0.06 },
  armL: { size: [0.18, 0.38, 0.19], pivot: [-0.3, 0.26, 0], offset: [0, -0.19, 0] },
  armR: { size: [0.13, 0.32, 0.14], pivot: [0.28, 0.26, 0], offset: [0, -0.16, 0] },
  // wider at the wrist: a positive taper on a hanging limb
  foreArmL: { size: [0.21, 0.34, 0.22], pivot: [0, -0.38, 0], offset: [0, -0.17, 0], taper: [0.28, 0.22] },
  foreArmR: { size: [0.14, 0.28, 0.15], pivot: [0, -0.32, 0], offset: [0, -0.14, 0], taper: [0.22, 0.18] },
  handL: { size: [0.2, 0.17, 0.14], pivot: [0, -0.34, 0], offset: [0, -0.085, 0], bevel: 0.045 },
  handR: { size: [0.13, 0.12, 0.09], pivot: [0, -0.28, 0], offset: [0, -0.06, 0], bevel: 0.03 },
  fingersL: { size: [0.18, 0.12, 0.12], pivot: [0, -0.17, 0.006], offset: [0, -0.06, 0], bevel: 0.035 },
  fingersR: { size: [0.12, 0.085, 0.08], pivot: [0, -0.12, 0.004], offset: [0, -0.0425, 0], bevel: 0.025 },
  thumbL: { size: [0.07, 0.11, 0.085], pivot: [-0.105, -0.08, -0.018], offset: [0, -0.055, 0] },
  thumbR: { size: [0.045, 0.075, 0.055], pivot: [0.07, -0.055, -0.012], offset: [0, -0.037, 0] },
  thighL: { size: [0.21, 0.32, 0.23], pivot: [-0.115, 0.023, 0], offset: [0, -0.16, 0], taper: [-0.1, -0.08] },
  thighR: { size: [0.21, 0.32, 0.23], pivot: [0.115, 0.023, 0], offset: [0, -0.16, 0], taper: [-0.1, -0.08] },
  shinL: { size: [0.18, 0.3, 0.2], pivot: [0, -0.32, 0], offset: [0, -0.15, 0], taper: [-0.06, -0.06] },
  shinR: { size: [0.18, 0.3, 0.2], pivot: [0, -0.32, 0], offset: [0, -0.15, 0], taper: [-0.06, -0.06] },
  footL: { size: [0.17, 0.11, 0.34], pivot: [0, -0.32, 0.02], offset: [0, -0.045, -0.08], bevel: 0.04 },
  footR: { size: [0.17, 0.11, 0.34], pivot: [0, -0.32, 0.02], offset: [0, -0.045, -0.08], bevel: 0.04 },
};

// a shield-bearer of the other side: square and stocky, a helmeted head set low on a
// thick neck, a barrel chest, and the riot shield a slab hung down the front from
// the chest to the thighs with the eyes over its rim. The slab rides the rigid
// `back` bone, anchored to the chest's front, so the hunch leans it into the lane.
const WARDEN_PLAN: Record<string, BoneMorph> = {
  pelvis: { size: [0.38, 0.18, 0.25] },
  belly: { size: [0.4, 0.2, 0.28], bevel: 0.05 },
  chest: { size: [0.46, 0.3, 0.3], offset: [0, 0.15, 0], taper: [-0.16, -0.08], bevel: 0.05 },
  neck: { size: [0.16, 0.07, 0.15], pivot: [0, 0.29, 0.01], offset: [0, 0.03, 0] },
  head: { size: [0.28, 0.26, 0.29], pivot: [0, 0.06, -0.02], offset: [0, 0.125, 0], bevel: 0.05 },
  eyeL: { size: [0.08, 0.06, 0.02] },
  eyeR: { size: [0.08, 0.06, 0.02] },
  brow: { size: [0.26, 0.05, 0.06] },
  maw: { size: [0.14, 0.05, 0.02] },
  jaw: { size: [0.2, 0.07, 0.17], offset: [0, -0.03, -0.02] },
  shoulderL: { size: [0.2, 0.15, 0.2], pivot: [-0.26, 0.24, 0], bevel: 0.06 },
  shoulderR: { size: [0.2, 0.15, 0.2], pivot: [0.26, 0.24, 0], bevel: 0.06 },
  armL: { size: [0.14, 0.32, 0.15], pivot: [-0.26, 0.23, 0], offset: [0, -0.16, 0] },
  armR: { size: [0.14, 0.32, 0.15], pivot: [0.26, 0.23, 0], offset: [0, -0.16, 0] },
  foreArmL: { size: [0.12, 0.26, 0.13], pivot: [0, -0.32, 0], offset: [0, -0.13, 0] },
  foreArmR: { size: [0.12, 0.26, 0.13], pivot: [0, -0.32, 0], offset: [0, -0.13, 0] },
  handL: { size: [0.12, 0.11, 0.08], pivot: [0, -0.26, 0], offset: [0, -0.055, 0] },
  handR: { size: [0.12, 0.11, 0.08], pivot: [0, -0.26, 0], offset: [0, -0.055, 0] },
  fingersL: { size: [0.11, 0.08, 0.06], pivot: [0, -0.11, 0.003], offset: [0, -0.04, 0] },
  fingersR: { size: [0.11, 0.08, 0.06], pivot: [0, -0.11, 0.003], offset: [0, -0.04, 0] },
  thighL: { size: [0.18, 0.4, 0.2], pivot: [-0.105, 0.023, 0], offset: [0, -0.2, 0], taper: [-0.12, -0.1] },
  thighR: { size: [0.18, 0.4, 0.2], pivot: [0.105, 0.023, 0], offset: [0, -0.2, 0], taper: [-0.12, -0.1] },
  shinL: { size: [0.15, 0.38, 0.17], pivot: [0, -0.4, 0], offset: [0, -0.19, 0], taper: [-0.1, -0.08] },
  shinR: { size: [0.15, 0.38, 0.17], pivot: [0, -0.4, 0], offset: [0, -0.19, 0], taper: [-0.1, -0.08] },
  footL: { size: [0.15, 0.1, 0.32], pivot: [0, -0.38, 0.02], offset: [0, -0.04, -0.075], bevel: 0.035 },
  footR: { size: [0.15, 0.1, 0.32], pivot: [0, -0.38, 0.02], offset: [0, -0.04, -0.075], bevel: 0.035 },
  // the shield: hung from the chest's top front edge, its rim under the chin and
  // its foot at the thigh, held a forearm's reach out so the hands fit behind it
  back: { size: [0.96, 1.12, 0.05], anchor: [0, 0.5, -0.5], pivot: [0, 0, 0], offset: [0, -0.4, -0.27], bevel: 0.03 },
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
const WARDEN_HEAD = WARDEN_PLAN.head.size!;
/** the shield's polycarbonate, smoked: the `coat` slot on a warden is the slab */
const SHIELD = 0x56606e;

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
  // the signature: the hood up over the back and top of the head, the face open, in mustard
  {
    name: 'hood up', weight: 2, top: [0x9a7a34, 0x4f6d73, 0x5a4a66], bottom: 0x383b44, shin: 'bottom', sleeve: 'top', shoes: 0x2a2a2a,
    hair: 'top',
    morph: { hair: { size: [0.35, 0.27, 0.34], anchor: [0, 0.1, 0.12], bevel: 0.075 } },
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
  // the signature: a doorman's vest, teal, over bare bruised arms and a bald head
  {
    name: 'door', weight: 2, top: [0x2c5256, 0x4a3b2c], bottom: 0x23262d, shin: 'bottom', sleeve: 'skin', arm: 'skin', shoes: 0x151517,
  },
  {
    name: 'site', weight: 3, top: [0x5a5e62, 0x4a4238], bottom: 0x3a4660, shin: 'bottom', sleeve: 'skin', shoes: 0x3a2e22,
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

const WARDEN_OUTFITS: Outfit[] = [
  // the signature: the cordon that fell — the Sentry's own riot line, turned,
  // helmet on and the vest's plates under the shield
  {
    name: 'riot', weight: 3, top: [0x252c3a, 0x2a2e33], bottom: 0x232833, shin: 'bottom', sleeve: 'top', shoes: 0x1a1c20,
    hair: 0x1b1f27, accent: 0x2f3746, coat: SHIELD,
    morph: {
      hair: { size: [0.32, 0.15, 0.33], anchor: [0, 0.32, 0.03], bevel: 0.06 },
      strap: { size: [0.42, 0.22, 0.06], offset: [0, -0.12, -0.01], bevel: 0.03 },
    },
    cloth: { strap: { swing: 0, hang: false } },
  },
  // the deck's attendant, who took a shield off the cordon: a hi-vis band
  {
    name: 'attendant', weight: 2, top: [0x3a4048, 0x4a4238], bottom: 0x2b2f38, shin: 'bottom', sleeve: 'top', shoes: 0x25262a,
    hair: 'natural', accent: 0xa6a03a, coat: SHIELD,
    morph: {
      hair: CROWN(WARDEN_HEAD),
      strap: { size: [0.48, 0.08, 0.34], anchor: [0, 0.25, 0], pivot: [0, 0, 0], offset: [0, 0, 0] },
    },
    cloth: { strap: { swing: 0, hang: false } },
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
    tell: 'Green and stooped, with red eyes and a head that lolls. It stops more than it walks, and most of any crowd is these.',
    counter: 'Let it come. It stands more than it walks, so aim where it is rather than where it is going. Two hits, and the first one takes an arm off it.',
    counters: [
      { kind: 'drop', id: 'pierce', why: 'Threads a whole rank of them in one flight.' },
      { kind: 'ball', id: 'frost', why: 'Chills the crowd it stands in.' },
      { kind: 'ball', id: 'wildfire', why: 'One alight, and the crowd it stands in catches.' },
    ],
    r: 0.42, hp: 2, speed: 0.51, drift: 0.22, idleFrac: 0.3, decideMin: 1.8, decideMax: 4.6,
    spread: 1.5, track: 0.12, paceVary: 0.18, stagger: 0.45, knock: 2.2, score: 50,
    mass: 1, orbit: 0.05, orbitFlip: 0.4, holdNear: 5.2, holdFar: 9.8, pressChance: 0.24, holdSeconds: 12,
    height: 1.6, girth: 1, skin: 0x86ad68, hands: 0x9cc27e, eyes: 0xff2a2a,
    plan: WALKER_PLAN, outfits: WALKER_OUTFITS, wear: { sleeve: 0.4, shin: 0.3, wrap: 0.2 },
  },
  // rarely stops, comes in on a curve, and actually comes for you
  runner: {
    name: 'Runner',
    role: 'The fast one',
    line: 'Fast, and comes in on a curve. Flinches away from a ball that nearly hits it.',
    tell: 'Small, pale and quick, with big amber eyes. It cuts across the lane and rarely stands still.',
    counter: 'It gives up waiting early and curves in. Catch it wide and early; a near miss startles it, which buys a moment.',
    counters: [
      { kind: 'ball', id: 'frost', why: 'What it puts down shatters and chills the runners round it.' },
      { kind: 'paddle', id: 'blade', why: 'A fast ball for a fast body.' },
      { kind: 'paddle', id: 'net', why: 'Hold the ball, and serve it to where the runner is going to be.' },
    ],
    r: 0.32, hp: 1, speed: 1.23, drift: 1.17, idleFrac: 0.1, decideMin: 0.9, decideMax: 2.2,
    spread: 2.6, track: 0.42, paceVary: 0.22, stagger: 0.3, knock: 3.0, score: 80,
    mass: 0.7, orbit: 0.9, orbitFlip: 0.55, holdNear: 4.0, holdFar: 7.0, pressChance: 0.55, holdSeconds: 5,
    height: 1.35, girth: 0.85, skin: 0xa3a6c9, hands: 0xb9bcdc, eyes: 0xffb02a,
    plan: RUNNER_PLAN, outfits: RUNNER_OUTFITS, wear: { sleeve: 0.3, shin: 0.35, wrap: 0.12 },
  },
  // never stops, never swerves, goes to the front; the crowd queues behind it
  brute: {
    name: 'Brute',
    role: 'The heavy',
    line: 'Heavy. Holds near the front and takes four hits; the crowd parts around it.',
    tell: 'A head taller and broader, bruise-purple, one arm far bigger than the other, with orange eyes. It never swerves, and everything queues behind it.',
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
    height: 2.05, girth: 1.4, skin: 0x75668b, hands: 0x8e80a4, eyes: 0xff5a2a,
    plan: BRUTE_PLAN, outfits: BRUTE_OUTFITS, wear: { sleeve: 0.2, shin: 0.3, wrap: 0.3 },
  },
  // comes straight on behind a shield: what it is sent from the front rings
  // off; a bank shot lands. A question mark on the horde's page until met
  warden: {
    name: 'Warden',
    role: 'The cordon that fell',
    line: 'Comes on behind a riot shield. A ball off the front of it rings and chips it; from the side or behind, it lands.',
    tell: 'Stocky, in the black of the riot line, a shield up to its chin and pale eyes over the rim. It walks straight at you and takes what you send at it.',
    counter: 'Do not plink it. Bank the ball off a mast or the far end so it comes down behind. Three straight hits crack the shield, and then it is two more.',
    counters: [
      { kind: 'ball', id: 'ember', why: 'Breaks the shield in one hit.' },
      { kind: 'drop', id: 'blast', why: 'A shield is no use against a blast.' },
      { kind: 'ball', id: 'rift', why: 'In through the side wall, and onto its flank.' },
      { kind: 'paddle', id: 'net', why: 'Hold the ball, and serve it wide to come down behind.' },
    ],
    hidden: true,
    r: 0.48, hp: 2, speed: 0.44, drift: 0.18, idleFrac: 0.12, decideMin: 2.5, decideMax: 5,
    spread: 1.0, track: 0.25, paceVary: 0.1, stagger: 0.4, knock: 1.4, score: 150,
    mass: 1.8, orbit: 0, orbitFlip: 0, holdNear: 4.2, holdFar: 7.0, pressChance: 0.5, holdSeconds: 6,
    // 0.57 is the cosine of 55°: a shield a little wider than the body
    guard: { points: 3, cone: 0.57 },
    height: 1.7, girth: 1.15, skin: 0xa89858, hands: 0xbcae6e, eyes: 0xa8f0ff,
    plan: WARDEN_PLAN, outfits: WARDEN_OUTFITS, wear: { sleeve: 0.15, shin: 0.2, wrap: 0.25 },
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
