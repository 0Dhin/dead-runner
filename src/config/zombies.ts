export type ZombieType = 'walker' | 'runner' | 'brute';

/** A BODY'S SHAPE BY BONE NAME (`render/body.ts`): a box size, a box
 *  offset, a pivot, a taper, a bevel, an anchor, a colour of its own, or hidden — each
 *  in metres at scale 1. A zombie's body PLAN is one (`ZombieDef.plan`), an
 *  outfit's cloth another (`Outfit.morph`), a survivor's build a third
 *  (`SurvivorDef.morph`). */
export interface BoneMorph {
  size?: [number, number, number];
  offset?: [number, number, number];
  pivot?: [number, number, number];
  taper?: [number, number];
  bevel?: number;
  /** where an anchored bone's pivot is stated from (`render/body.ts`
   *  `BoneDef.anchor`); its `pivot` is then the nudge from there */
  anchor?: [number, number, number];
  /** a bone's own colour — a SURVIVOR's (`render/paddle.ts` relights it);
   *  the horde colours every bone through its look's slots */
  color?: number;
  hide?: true;
}

/** a cloth colour, or the colour of something the body already has */
export type Paint = number | 'top' | 'skin';

/** HOW ONE HANGING PIECE MOVES (`gait.ts` `swingPiece`): how freely it
 *  swings on its spring, and whether it HANGS plumb or stands on its base.
 *  A tie is { 1, true }, an apron { 0.5, true }, an antenna { 1, false },
 *  and a vest's band — wrapped round the chest, not hanging — { 0, false },
 *  riding its parent like a box of it. The horde's outfits and the
 *  survivors say it the same way. */
export interface ClothPiece { swing: number; hang: boolean }

/**
 * WHAT A BODY WAS WEARING WHEN IT TURNED (2026-09-23, the character pass).
 * Halloway Street was an evacuation corridor, so the horde is the people who
 * did not make it out: office shirts and ties, hoodies, hospital gowns,
 * pyjamas, a cook's apron, a lab coat — and on the brutes, the cordon that
 * failed. BotW's rule for a family of monsters, turned round: the KIND is
 * the body (its plan, its skin, its eyes) and the PERSON is the cloth, muted
 * so the kind still reads first. A row is the slot colours
 * (`render/body.ts` `SLOTS`) and the shapes of the three cloth bones.
 * Every colour in `top` is a colourway, and a look of its own.
 */
export interface Outfit {
  /** what it is — for these notes, never the player */
  name: string;
  /** how often, against the kind's other outfits */
  weight: number;
  top: number[];
  bottom: Paint;
  /** the lower leg: the trousers (`'bottom'`), bare, or a colour — socks */
  shin: Paint | 'bottom';
  /** the forearm: a long sleeve or a bare arm */
  sleeve: 'top' | 'skin';
  /** the shoulder and upper arm: the top's (a shirt, a tee) or bare (a
   *  vest) — the top's unless it says */
  arm?: 'top' | 'skin';
  shoes: Paint;
  /** hair, a hood, a hat — or `'natural'`: a head of hair, its colour one
   *  of `HAIR` rolled per body, so a crowd in one outfit is not one barber */
  hair?: Paint | 'natural';
  accent?: Paint;
  coat?: Paint;
  /** the cloth bones (`hair`, `strap`, `tail`) and anything else it reshapes */
  morph?: Record<string, BoneMorph>;
  /** how each hanging piece moves (`ClothPiece`); a sized strap or tail
   *  that says nothing hangs and swings freely, a tie's way */
  cloth?: Partial<Record<'strap' | 'tail', ClothPiece>>;
}

/** WHAT WORKS AGAINST A BODY: a row of another table and why, in the
 *  player's words. The horde's page draws these as rows that open the
 *  row named, so the bestiary teaches by pointing at the collection. */
export interface Counter {
  kind: 'ball' | 'paddle' | 'drop' | 'perk';
  id: string;
  why: string;
}

export interface ZombieDef {
  // ── the bestiary (W14, 2026-09-17): what the collection says of it. The
  // words live on the row so a new body is a row and its page is free ──
  name: string;
  /** its place in the crowd, three or four words: "the mass of the horde" */
  role: string;
  /** how it behaves, as the player sees it — not how the sim decides it */
  line: string;
  /** how to spot it: build, colour, eyes, gait */
  tell: string;
  /** how to hold the line against it */
  counter: string;
  /** the rows that work against it, each opening its own page */
  counters: Counter[];
  /** an unknown body until one is put down: a question mark and a hint on
   *  the horde's page, never a dashed box */
  hidden?: boolean;
  // ── the sim's numbers ──
  /** collision radius — the ONE hit shape the ball ever sees (plan §2) */
  r: number;
  hp: number;
  /** forward walking pace, arena units/s. Its own speed, not a formation's. */
  speed: number;
  /** hard cap on lateral drift, units/s — the bound that keeps it a fair target */
  drift: number;
  /** 0..1 — how much of its time this type spends standing rather than walking */
  idleFrac: number;
  /** seconds between re-decisions (pause or walk, and where to drift next) */
  decideMin: number;
  decideMax: number;
  /** how far either side of its entry lane it may wander */
  spread: number;
  /** 0..1 — how much a new drift target is pulled toward the paddle. Small:
   *  intent, not pathfinding (plan §2 guardrail). */
  track: number;
  /** How heavily it leans on anything it walks into. A separation is split
   *  between the pair by the INVERSE of this, so a brute barely notices a
   *  walker and the walker is shoved out of its way. */
  mass: number;
  /** A sideways drive carried while advancing, units/s, sign per body and
   *  flipped now and then — it arcs in rather than marching straight down.
   *  Bounded by `drift` like everything else lateral. */
  orbit: number;
  /** chance, per decision, that the arc reverses */
  orbitFlip: number;
  /** Where this type stops advancing and MILLS: a body draws its own hold
   *  line in this band, walks to it, and joins the crowd there. The band is
   *  narrow on purpose — wide, and the "crowd" is just bodies scattered down
   *  the alley; narrow, and a real mass forms that separation then spreads
   *  sideways. Brutes draw near the line and are the vanguard; walkers hang
   *  back in the mass. */
  holdNear: number;
  holdFar: number;
  /** chance, per decision while holding, that it gives up holding and presses
   *  on toward the line by itself */
  pressChance: number;
  /** …and the seconds after which it presses whether it rolled one or not.
   *  The guarantee that a board cannot stall. */
  holdSeconds: number;
  /** ±fraction of `speed` a given body of this type may be off by */
  paceVary: number;
  /** seconds a non-lethal hit freezes it */
  stagger: number;
  /** velocity, units/s, the hit shoves it at (decays — see horde.knockDecay) */
  knock: number;
  score: number;
  /** presentation: body height in arena units (the prim rig is 1.75 at scale 1) */
  height: number;
  /** presentation: width multiplier on the rig's boxes */
  girth: number;
  /** presentation: the kind's SKIN — the head, the brow, the jaw, bare legs
   *  — and its HANDS, a step lighter: the hands, and a bare forearm. The
   *  colour a kind is read by, which is why the cloth over it is muted */
  skin: number;
  hands: number;
  /** presentation: eye glow */
  eyes: number;
  /** presentation: THE BODY PLAN (2026-09-23) — the bones reshaped by name
   *  (`render/body.ts`). The kinds were one mannequin at three sizes; BotW's
   *  families are three bodies, and this is where a kind says which */
  plan: Record<string, BoneMorph>;
  /** presentation: what the bodies of this kind were wearing. The first
   *  outfit's first colourway is the kind's SIGNATURE — the portrait's */
  outfits: Outfit[];
}

// ── THE BODY PLANS (2026-09-23, the character pass) ──────────────────────
//
// BotW's families are told apart by BODY before colour — a Bokoblin, a
// Moblin and a Lizalfos are three silhouettes — and until this pass the
// horde's three kinds were one mannequin at three sizes. Each plan reshapes
// the table's bones by name (metres at scale 1; the row's `height` and
// `girth` scale them after), and says the kind in the one thing forty
// pixels can carry: the outline.
//
//   The walker   a big hung head with a slack jaw, a sunken chest over a
//                paunch, and ARMS TOO LONG — the hanging hands reach the
//                knee — on thin legs. The shambler, read from its arms.
//   The runner   long legs under a short trunk, a V of a chest over a
//                narrow waist, a small head craned forward on a long neck.
//                Built to cover ground.
//   The brute    a gorilla: traps and shoulders that swallow the neck, a
//                small head sunk low and forward under a heavy brow,
//                forearms that WIDEN to the wrist, fists like blocks, and
//                short thick legs. The knuckles hang near the knees.
//
// The legs are the one change with a consequence past the picture: the root
// stands on them (`Skeleton.root`) and the stride scales with them
// (`Skeleton.leg`), so a short-legged brute neither floats nor slides. The
// FACE is not restated here: it is anchored to the head's front
// (`BoneDef.anchor`), so a plan that resizes the head carries it along.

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

const BRUTE_PLAN: Record<string, BoneMorph> = {
  pelvis: { size: [0.34, 0.17, 0.25] },
  belly: { size: [0.36, 0.2, 0.28], bevel: 0.05 },
  chest: { size: [0.46, 0.33, 0.31], offset: [0, 0.165, 0], taper: [-0.28, -0.15], bevel: 0.05 },
  neck: { size: [0.2, 0.06, 0.18], pivot: [0, 0.3, 0.02], offset: [0, 0.03, 0] },
  head: { size: [0.25, 0.245, 0.27], pivot: [0, 0.045, -0.05], offset: [0, 0.12, 0], taper: [-0.08, -0.04], bevel: 0.045 },
  brow: { size: [0.25, 0.065, 0.075] },
  jaw: { size: [0.23, 0.085, 0.18] },
  // the traps: the shoulders rise to the ears
  shoulderL: { size: [0.22, 0.16, 0.22], pivot: [-0.25, 0.26, 0], offset: [0, 0.01, 0], bevel: 0.06 },
  shoulderR: { size: [0.22, 0.16, 0.22], pivot: [0.25, 0.26, 0], offset: [0, 0.01, 0], bevel: 0.06 },
  armL: { size: [0.14, 0.34, 0.15], pivot: [-0.275, 0.25, 0], offset: [0, -0.17, 0] },
  armR: { size: [0.14, 0.34, 0.15], pivot: [0.275, 0.25, 0], offset: [0, -0.17, 0] },
  // Popeye's: WIDER at the wrist, which is a positive taper on a hanging limb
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

// ── WHAT THEY WERE WEARING ────────────────────────────────────────────────
//
// Muted and mostly dark, so the kind's skin, its eyes and its outline stay
// the loudest things about it; no red anywhere (red is the breach line's and
// the eyes'). A hood, a cap, a helmet is `hair`; a tie, an apron, a vest's
// band is `strap`; a coat's tail or a gown's open back is `tail`.

/** THE HEADS OF HAIR a body is rolled one of (`Outfit.hair` 'natural'):
 *  lifted a step off black on purpose — from forty units up the top of a
 *  head is the most of it anybody sees, and a crowd of near-black crowns
 *  read as a crowd in top hats (2026-09-23) */
export const HAIR: number[] = [0x4a3a2c, 0x6a5038, 0x8a847a, 0x8c7a54, 0x6e4430, 0x35302c, 0xa39d92];

/** hair on the crown, RECEDING, for a head of `head` size (a plan's own):
 *  a patch over the back of the top, half sunk in and rounded, its back
 *  edge flush with the back of the skull and the forehead left bare. From
 *  this camera the top of a head is as tall on screen as the face, so a
 *  full head of hair hid the kind's skin — a crowd of hats — and a dead
 *  head's hair is thinning anyway (2026-09-23). Stated from the hair bone's
 *  anchor, the middle of the top of the head. */
const CROWN = (head: readonly number[], h = 0.06, grow = 0.01): BoneMorph => {
  const d = (head[2] + grow) * 0.62;
  return {
    size: [(head[0] + grow) * 0.94, h, d],
    offset: [0, 0.016 - 0.5 * h, head[2] / 2 + 0.01 - d / 2],
    taper: [0.2, 0.16], bevel: 0.03,
  };
};
/** the heads the crowns sit on */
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
  // THE SIGNATURE: the hood up — the fast one's outline, and the face in it
  {
    name: 'hood up', weight: 2, top: [0x6a6d74, 0x3a3c42, 0x4a3f36], bottom: 0x383b44, shin: 'bottom', sleeve: 'top', shoes: 0x2a2a2a,
    hair: 'top',
    // the hood up: the back and the top of the head, the face left open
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
  // THE SIGNATURE: a doorman's vest over bare grey arms and a bald head —
  // the grey the kind is known by, on show
  {
    name: 'door', weight: 2, top: [0x222328, 0x2f2a26], bottom: 0x1e1f24, shin: 'bottom', sleeve: 'skin', arm: 'skin', shoes: 0x151517,
  },
  {
    // THE CORDON THAT FELL: the Sentry's own riot line, turned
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

/** What a body does between decisions, shared by every type.
 *  The skins are the dead kit's zombie / tiny / tank rot palettes'
 *  leading colours: sallow green, rust-brown, charcoal.
 *
 *  PACE, 2026-09-13: `speed` is down 15 % on every type and
 *  `breach.commitSpeed` with it — forward travel is the only thing that
 *  reaches the line, so it is the only dial that buys the player time.
 *  `drift` and `orbit` came down 10 %, and together: `orbit` is measured
 *  against the `drift` cap, so cutting the cap alone lets a runner's arc
 *  saturate it and clamps its steering out entirely. 25 % was tried first
 *  and broke the crowd — the hold bands sit at fixed depths, so pace and
 *  whether a mass forms at all are the same dial.
 *
 *  HITS AND PACE, 2026-09-19 — the two dials pull opposite ways, and it
 *  is worth knowing which is which. HP IS THE DIFFICULTY: taking the
 *  walker to 2 and the brute to 4 took street Hard from clearing all ten
 *  levels at 0.3 lives to losing three of them at 1.0 (measured with the
 *  reference player over every level of both places). PACE IS THE LENGTH,
 *  AND IT GIVES DIFFICULTY BACK: the breach line is where lives go, so a
 *  slower body arrives later and breaches less — at −40 % the same boards
 *  ran 62 → 73 s and every one of those three losses turned back into a
 *  clear. So the walker and the brute are down 25 % here, which is the
 *  most that leaves the board's opening alone (first contact 6–16 s →
 *  7–18 s; the horde walks in from `spawn.at` above the ceiling and that
 *  wait is dead air), and the RUNNER is untouched: a slow mass with fast
 *  things in it is the read, and the runner is what the lives are spent
 *  on now. `drift` and `orbit` came down with the pace for 2026-09-13's
 *  reason — a walker whose sideways travel keeps its old cap against a
 *  slower forward one is a walker sliding left and right, which is the
 *  read that cut was made to kill. */
export const ZOMBIES: Record<ZombieType, ZombieDef> = {
  // The shambler. Slow, stops often, barely tracks — the horde's body.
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
  // The runner. Rarely stops, cuts across lanes, and actually comes for you.
  runner: {
    name: 'Runner',
    role: 'The fast one',
    line: 'Fast, and comes in on a curve. Flinches away from a ball that nearly hits it.',
    tell: 'Lighter and quicker than the rest, with amber eyes. It cuts across the lane and rarely stands still.',
    counter: 'It gives up waiting early and curves in. Catch it wide and early; a near miss startles it, which buys a moment.',
    counters: [
      { kind: 'ball', id: 'frost', why: 'Half pace for two seconds is a runner caught.' },
      { kind: 'paddle', id: 'blade', why: 'A fast ball for a fast body.' },
      { kind: 'paddle', id: 'net', why: 'Hold the ball, and serve it to where the runner is going to be.' },
    ],
    r: 0.32, hp: 1, speed: 1.23, drift: 1.17, idleFrac: 0.1, decideMin: 0.9, decideMax: 2.2,
    spread: 2.6, track: 0.42, paceVary: 0.22, stagger: 0.3, knock: 3.0, score: 80,
    // light, and it comes in on a curve rather than straight down the alley
    mass: 0.7, orbit: 0.9, orbitFlip: 0.55, holdNear: 4.0, holdFar: 7.0, pressChance: 0.55, holdSeconds: 5,
    height: 1.35, girth: 0.85, skin: 0x8b7355, hands: 0xb8956a, eyes: 0xffb02a,
    plan: RUNNER_PLAN, outfits: RUNNER_OUTFITS,
  },
  // The brute. Never stops, never swerves, and everything queues behind it.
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
    // heavy, straight, and it goes to the front — the crowd parts around it
    mass: 3.4, orbit: 0, orbitFlip: 0, holdNear: 3.4, holdFar: 5.2, pressChance: 0.8, holdSeconds: 3,
    // the kit's charcoal, lifted a step: its moonlit yard had more fill than this black stage
    height: 2.05, girth: 1.4, skin: 0x5c5d63, hands: 0x7c7d84, eyes: 0xff5a2a,
    plan: BRUTE_PLAN, outfits: BRUTE_OUTFITS,
  },
};

export const HORDE = {
  /** 1/s at which a body's forward speed eases toward what it wants */
  speedEase: 2.6,
  /** …and its lateral speed. Slower, so a change of mind reads as a turn. */
  latEase: 3.4,
  /** how hard it steers at its drift target (1/s, before the drift cap) */
  steer: 1.6,
  /** A standing body still shuffles sideways, but only at this fraction of
   *  its drift. It used to be 0.35, which put most of a paused walker's
   *  motion into sliding sideways with no forward travel at all — the
   *  "they just walk left and right" read, in its last hiding place. */
  idleDrift: 0.22,
  /** a body that has given up holding walks this much faster — it has
   *  decided, and the change of pace is what says so */
  pressBoost: 1.18,
  /** How close the ball has to pass for a body to notice and shrink from
   *  it. Presentation and a small cower only: it never changes the ball. */
  nearRadius: 0.8,
  nearCooldown: 0.55,
  /** …and the sideways velocity that cower is worth, units/s */
  nearCower: 1.0,
  /** 1/s the shove from a hit bleeds off */
  knockDecay: 3.5,
  /** …and the cap on accumulated shove velocity, units/s */
  knockMax: 4.5,
  /** 1/s at which overlapping bodies push apart. Bodies are solid to each
   *  other and to nothing else: the ball's rebound never sees this (plan §3).
   *  It is what turns 24 separate walkers into a crowd — and what makes the
   *  slow brute a wall the walkers behind it queue up against. */
  separate: 11,
};
