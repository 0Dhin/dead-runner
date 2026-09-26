/**
 * The roles: how a survivor plays (docs/systems/survivors.md). A role is a
 * SIDEGRADE — it changes what the bearer does, never the player's strength —
 * measured against the Sentry (`npm run levels -- --role <id>`). It carries
 * at most ONE verb (`RoleVerb`), played where `VERBS` says, and what the
 * verb costs on the board as a bag of `RunMods`, folded where a trait's are.
 * It also carries how its bearer moves and the garment everyone in it wears:
 * the gear and colours it is known by, tokens a person's look resolves
 * (`meta/look.ts`). Who they are is the person's (`people.ts`).
 *
 * A new role is a row here: its words, a verb of a kind that exists with its
 * own numbers, its price, its motion, garment and palettes, its nicknames, and
 * its footstep (`audio.STEPS`). A new KIND of verb is a decision first, then a
 * member of `RoleVerb`, a row in `VERBS`, and its code where that row says.
 */
import type { Gear, Motion } from './look.ts';
import type { RunMods } from './perks.ts';
import type { BoneMorph, ClothPiece } from './zombies.ts';
import type { Kind } from './people.ts';

export type RoleKind = 'sentry' | 'keeper' | 'relief' | 'brawler' | 'scout';

/** A role's one verb. Its numbers are copied where it is played, at a
 *  board's opening or a road's preview, never looked up by name after. */
export type RoleVerb =
  /** a ball about to miss the shield's edge by up to `reach`, with the
   *  shield swinging toward it at `speed` or more (`paddle.swing`), is caught
   *  at the edge; the bearer is then down for `down` s — frozen, blocking no body */
  | { kind: 'dive'; reach: number; speed: number; down: number }
  /** every body leaning on the shield is shoved up the lane at `force`
   *  through a hit's knockback channel and staggered for `stagger` s; then
   *  the bash waits `every` s for the next body to lean */
  | { kind: 'bash'; every: number; force: number; stagger: number }
  /** on a board the player has cleared by hand at that difficulty
   *  (`heldByHand`), the reference player holds the shield. A board it holds
   *  banks nothing (`Run.finish`) */
  | { kind: 'relief' }
  /** a road's preview says what it holds (`Run.ahead`): the find or the
   *  cache, the trader's wares, someone sheltering */
  | { kind: 'scout' };

export type VerbKind = RoleVerb['kind'];

/** where each kind of verb is played — the sim's tick, the hand's input or
 *  the night's map — and whether it has anything to do on a siege, which is
 *  never cleared and has no map. A role whose verb does not is never the
 *  day's (`kitPool`). */
export const VERBS: Record<VerbKind, { home: 'sim' | 'input' | 'map'; siege: boolean }> = {
  dive: { home: 'sim', siege: true },
  bash: { home: 'sim', siege: true },
  relief: { home: 'input', siege: false },
  scout: { home: 'map', siege: false },
};

/** a garment's colour: a number, or one of the palette's four (`RoleDef.palettes`) */
export type Tone = number | 'jacket' | 'trousers' | 'gloves' | 'trim';

/** a gear box of a garment, its colour a tone */
export type GarmentGear = Omit<Gear, 'color'> & { color: Gear['color'] | Tone };

export interface RoleDef {
  /** 'The Sentry' — the eyebrow over a person's name */
  name: string;
  /** 'Sentry' — the bare word: a Sentry, your Sentry */
  word: string;
  /** what they bring, in five words or fewer — the slot's and the tile's line */
  hook: string;
  /** what the role is, in the player's words — at most two sentences */
  line: string;
  /** its line is a slot row's subtitle: one sentence, the page says the rest */
  ability?: { name: string; line: string };
  /** who may take it */
  kinds: Kind[];
  motion: Motion;
  /** the one verb; absent, nothing but nerve */
  verb?: RoleVerb;
  /** what the role costs (or gives) on the board, folded with the traits'
   *  (`Run.mods`) — and on a siege too, where the role is the day's */
  mods?: Partial<RunMods>;
  /** a veteran's nickname, drawn once and theirs to change */
  nicknames: string[];
  /** what everyone in the role wears over the body a person has */
  garment: {
    gear: GarmentGear[];
    /** the body reshaped for the garment (a keeper's gloves) */
    morph?: Record<string, BoneMorph>;
    /** a bone coloured by a tone (a keeper's socks) */
    tint?: Record<string, Tone>;
    cloth?: Partial<Record<'hair' | 'strap' | 'tail', ClothPiece>>;
    /** the gloves run to the elbow */
    gauntlets?: true;
    /** the arms bare to the shoulder, the skin's; the hands the gloves' */
    bareArms?: true;
    /** × every bevel: 1 a person, crisp a machine */
    bevel: number;
  };
  /** the colours the garment comes in — jacket, trousers, gloves, trim — one
   *  drawn for each person. Held under the ball at noon: nothing pale */
  palettes: [number, number, number, number][];
}

export const ROLES: Record<RoleKind, RoleDef> = {
  // the one left on the cordon: no trick. Square and heavy, the least bevelled person
  sentry: {
    name: 'The Sentry',
    word: 'Sentry',
    hook: 'Nothing but nerve.',
    line: 'The ones left on the cordon when the rest pulled out. No trick and no edge: the shield, the ball, and nerve.',
    kinds: ['human', 'cyborg'],
    motion: {
      stance: { thigh: 0.9, knee: 1.5, wide: 0.32 },
      breathe: 1, stride: { step: 0.2, gain: 0.14, cadenceMax: 4.5 }, ease: 18, absorb: 1, ring: [0.04, 7, 19],
      breach: 'glance', loss: 'slump', idle: 'grip', look: 5, bounce: 0, sway: 1,
      // a riot line's drag-step, a hand to the chest, a fist up
      step: 'plant', show: 'tap', cheer: 'fist',
    },
    nicknames: ['Brick', 'Anvil', 'Iron', 'Bulwark', 'Tank', 'Stoic', 'Bastion', 'Flint'],
    garment: {
      gear: [
        // the pauldrons, in the trim
        { bone: 'shoulderL', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 'trim' },
        { bone: 'shoulderR', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 'trim' },
        // the reflective band on a duty belt at the hips, below every pack
        { bone: 'pelvis', offset: [0, 0.07, 0.118], size: [0.35, 0.045, 0.012], color: 0x8a9298, bevel: 0.004 },
        // the vest's plate over the chest, and the knee pads, in the trim
        { bone: 'chest', offset: [0, 0.16, -0.143], size: [0.3, 0.17, 0.016], color: 'trim', bevel: 0.008 },
        { bone: 'shinL', offset: [0, -0.035, -0.074], size: [0.135, 0.095, 0.028], color: 'trim', bevel: 0.01 },
        { bone: 'shinR', offset: [0, -0.035, -0.074], size: [0.135, 0.095, 0.028], color: 'trim', bevel: 0.01 },
      ],
      morph: {
        // the radio at the right ribs, and the baton at the left hip
        strap: { size: [0.045, 0.1, 0.035], anchor: [0.5, 0.2, 0.15], pivot: [0.02, 0, 0], offset: [0, -0.07, 0.01], color: 0x16181c },
        tail: { size: [0.035, 0.3, 0.035], anchor: [-0.5, 0.15, 0.26], pivot: [-0.01, 0, 0], offset: [0, -0.14, 0.02], color: 0x121417 },
      },
      cloth: { strap: { swing: 1, hang: true }, tail: { swing: 0.6, hang: true } },
      // the vest's high collar
      tint: { neck: 'gloves' },
      bevel: 0.75,
    },
    // the cordon's navy, field olive, the night shift, city grey, desert tan
    palettes: [
      [0x3a4553, 0x262a31, 0x1d2025, 0x2b323c],
      [0x4b5238, 0x2c2e24, 0x24261e, 0x3a3f2b],
      [0x23262e, 0x17181c, 0x1a1b1f, 0x2d313a],
      [0x565b63, 0x2f3238, 0x1f2126, 0x3f434a],
      [0x6f6049, 0x3b352b, 0x2a2620, 0x564a38],
    ],
  },
  // a Sunday-league goalkeeper: the dive, a save with a real price
  keeper: {
    name: 'The Keeper',
    word: 'Keeper',
    hook: 'Dives for the ball.',
    line: 'Sunday-league goalkeepers, still in their gloves. What gets past the shield’s edge, they dive for, and pay for.',
    ability: { name: 'The dive', line: 'A ball slipping past the shield’s edge is caught, and the keeper is down for half a second after.' },
    kinds: ['human', 'cyborg'],
    motion: {
      // a keeper's set: wider than the riot line, less deep, on the toes
      stance: { thigh: 0.72, knee: 1.22, wide: 0.44 },
      breathe: 1, stride: { step: 0.24, gain: 0.16, cadenceMax: 4.2 }, ease: 24, absorb: 1, ring: [0.04, 7, 19],
      breach: 'glance', loss: 'slump', idle: 'grip', look: 6, bounce: 0.022, sway: 1,
      // a keeper hops to the ball, pats it, pumps a fist
      step: 'hop', show: 'pat', cheer: 'pump',
    },
    verb: { kind: 'dive', reach: 0.55, speed: 9, down: 0.55 },
    nicknames: ['Gloves', 'Cat', 'Spider', 'Safe Hands', 'Fingertips', 'Sweeper', 'Wall', 'Magnet'],
    garment: {
      gear: [
        // the collar, the club's crest on the heart and a band round each
        // sleeve, in the trim
        { bone: 'chest', offset: [0, 0.245, 0], size: [0.17, 0.04, 0.17], color: 'trim' },
        { bone: 'chest', offset: [-0.1, 0.19, -0.142], size: [0.06, 0.07, 0.01], color: 'trim', bevel: 0.006 },
        { bone: 'armL', offset: [0, -0.06, 0], size: [0.136, 0.03, 0.148], color: 'trim' },
        { bone: 'armR', offset: [0, -0.06, 0], size: [0.136, 0.03, 0.148], color: 'trim' },
        // the 1 on the shorts — a bar, its flag, its foot — where no pack reaches
        { bone: 'pelvis', offset: [-0.075, 0.055, 0.118], size: [0.042, 0.125, 0.012], color: 0xe6e2d8 },
        { bone: 'pelvis', offset: [-0.104, 0.105, 0.118], size: [0.028, 0.024, 0.012], color: 0xe6e2d8 },
        { bone: 'pelvis', offset: [-0.075, 0.0, 0.118], size: [0.095, 0.022, 0.012], color: 0xe6e2d8 },
        // elbow pads, and the hoops on the socks
        { bone: 'foreArmL', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
        { bone: 'foreArmR', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
        { bone: 'shinL', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
        { bone: 'shinL', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
        { bone: 'shinR', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
        { bone: 'shinR', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      ],
      morph: {
        foreArmL: { size: [0.115, 0.25, 0.125] }, foreArmR: { size: [0.115, 0.25, 0.125] },
        // the gloves: the mitt the hand already is, grown
        handL: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
        handR: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
        fingersL: { size: [0.14, 0.1, 0.075], offset: [0, -0.05, 0], pivot: [0, -0.13, 0.004] },
        fingersR: { size: [0.14, 0.1, 0.075], offset: [0, -0.05, 0], pivot: [0, -0.13, 0.004] },
        thumbL: { size: [0.045, 0.08, 0.05], offset: [0, -0.04, 0], pivot: [-0.075, -0.055, -0.01] },
        thumbR: { size: [0.045, 0.08, 0.05], offset: [0, -0.04, 0], pivot: [0.075, -0.055, -0.01] },
      },
      // the socks are the shirt's colour
      tint: { shinL: 'jacket', shinR: 'jacket' },
      // a keeper's gloves run to the elbow
      gauntlets: true,
      bevel: 1,
    },
    // a kit each: purple, club green, black, royal blue, amber. The gloves'
    // cream is held under the ball; never red (the breach) or teal (state)
    palettes: [
      [0x5d3f8c, 0x1e1e24, 0xb3ab9c, 0x7a5cad],
      [0x2f6a4a, 0x1c1f24, 0xb3ab9c, 0x4a8a64],
      [0x2a2a30, 0x161619, 0xb3ab9c, 0x4a4a52],
      [0x2f4f8a, 0x1a1d26, 0xb3ab9c, 0x4a6aa6],
      [0x8a6a24, 0x1e1e24, 0xb3ab9c, 0xa6843a],
    ],
  },
  // a riot-control automaton that stands the watch you have already stood;
  // your thumb outranks it. Every robot is one
  relief: {
    name: 'The Relief',
    word: 'Relief',
    hook: 'Holds boards you have cleared.',
    line: 'Units that stand the watch you have already stood. One plays any board you have cleared yourself, and hands you the shield the moment you touch the screen.',
    ability: { name: 'Takes the watch', line: 'Plays any board you have cleared yourself, at that difficulty. A board it holds counts for nothing.' },
    kinds: ['robot'],
    motion: {
      // a mech's crouch that never breathes, and a short quick servo shuffle
      stance: { thigh: 0.42, knee: 0.75, wide: 0.3 },
      breathe: 0, stride: { step: 0.16, gain: 0.06, cadenceMax: 6 }, ease: 30, absorb: 0.35, ring: [0.025, 14, 30],
      breach: 'snap', loss: 'jolt', idle: 'scan', look: 14, bounce: 0, sway: 0,
      // stop-motion, a self-test, the head spun right round
      step: 'tick', show: 'diagnose', cheer: 'spin',
    },
    verb: { kind: 'relief' },
    nicknames: ['Old Faithful', 'Tin', 'Clockwork', 'Patience', 'Sparky', 'Tick'],
    garment: {
      // a machine's hardware is its body's (`people.bodies.unit`, `endo`)
      gear: [],
      // plated from the elbow down
      gauntlets: true,
      bevel: 0.15,
    },
    // gunmetal, rust, hospital white, drab, matte black; the trim is the unit's bands
    palettes: [
      [0x4a5160, 0x2c3138, 0x8a9099, 0x7d6a3a],
      [0x6e4a36, 0x2e2622, 0x8a7a68, 0x9a6a3a],
      [0x9ea2a8, 0x55595f, 0x7f858c, 0x3a4a6a],
      [0x4e5440, 0x2a2d24, 0x7a7f68, 0x8a7a4a],
      [0x2c2e33, 0x1a1b1e, 0x5a5e66, 0x7d6a3a],
    ],
  },
  // doormen and club boxers who never learned to give ground: what leans on
  // the shield is shoved off it, and the weight behind the shove slows the bar
  brawler: {
    name: 'The Brawler',
    word: 'Brawler',
    hook: 'Shoves them off the shield.',
    line: 'Doormen and club boxers who never learned to give ground. Whatever leans on the shield is shoved back up the lane, and the shield crosses slower for the weight behind it.',
    ability: { name: 'The bash', line: 'Whatever leans on the shield is shoved back up the lane, at most every second and a half; the shield crosses the lane slower.' },
    kinds: ['human', 'cyborg'],
    motion: {
      // a boxer's guard: sunk, square, a little bounce on the balls of the feet
      stance: { thigh: 0.95, knee: 1.55, wide: 0.4 },
      breathe: 1, stride: { step: 0.18, gain: 0.12, cadenceMax: 4 }, ease: 16, absorb: 0.8, ring: [0.05, 6, 16],
      breach: 'glance', loss: 'slump', idle: 'grip', look: 4, bounce: 0.012, sway: 1,
      // a boxer's shuffle, a jab at the air, both arms up
      step: 'weave', show: 'shadow', cheer: 'flex',
    },
    verb: { kind: 'bash', every: 1.5, force: 3, stagger: 0.4 },
    mods: { pace: 0.85 },
    nicknames: ['Bruiser', 'Knuckles', 'Doorman', 'Sledge', 'Crusher', 'Mauler', 'Ox', 'Bull'],
    garment: {
      gear: [
        // the belt, in the trim, and its buckle
        { bone: 'pelvis', offset: [0, 0.075, 0], size: [0.36, 0.05, 0.245], color: 'trim', bevel: 0.01 },
        { bone: 'pelvis', offset: [0, 0.075, -0.124], size: [0.07, 0.04, 0.012], color: 0x9a8a5a, bevel: 0.004 },
        // the tape wound round the wrists, over the fists' own
        { bone: 'foreArmL', offset: [0, -0.21, 0], size: [0.112, 0.06, 0.12], color: 'gloves' },
        { bone: 'foreArmR', offset: [0, -0.21, 0], size: [0.112, 0.06, 0.12], color: 'gloves' },
      ],
      // the vest's collar round a thick neck
      tint: { neck: 'jacket' },
      // a vest: the arms bare, the fists taped
      bareArms: true,
      bevel: 0.85,
    },
    // black and gold, gunmetal, navy, drab, old leather; the tape is the
    // gloves. Never red (the breach)
    palettes: [
      [0x1f2024, 0x2a3140, 0x9d9484, 0x8a6f2e],
      [0x3a3d44, 0x45484f, 0x9d9484, 0x25272c],
      [0x23324d, 0x1c1e24, 0x9d9484, 0x5b6a82],
      [0x3f4a2e, 0x2a2b26, 0x9d9484, 0x6e5a36],
      [0x4a3526, 0x22201e, 0x9d9484, 0x2b2522],
    ],
  },
  // couriers and fell runners who go ahead of the rest: the road tells them
  // what it holds before it is walked, and they travel light
  scout: {
    name: 'The Scout',
    word: 'Scout',
    hook: 'Knows what lies ahead.',
    line: 'Couriers and fell runners who go ahead of the rest. A road tells them what it holds before it is walked; they travel light, and the shield is narrower for it.',
    ability: { name: 'Goes ahead', line: 'A road says what it holds before it is walked: the find, the cache, the trader’s wares, someone sheltering. A narrower shield.' },
    kinds: ['human', 'cyborg'],
    motion: {
      // up on the toes, a long light stride, and the street scanned
      stance: { thigh: 0.7, knee: 1.15, wide: 0.3 },
      breathe: 1, stride: { step: 0.26, gain: 0.18, cadenceMax: 5 }, ease: 26, absorb: 0.9, ring: [0.04, 8, 20],
      breach: 'glance', loss: 'slump', idle: 'scan', look: 8, bounce: 0.018, sway: 1,
      // light on the toes, a hand over the eyes, a salute
      step: 'cross', show: 'shade', cheer: 'salute',
    },
    verb: { kind: 'scout' },
    mods: { paddle: 0.97 },
    nicknames: ['Hawk', 'Eyes', 'Swift', 'Ghost', 'Pathfinder', 'Fox', 'Whisper', 'Compass'],
    garment: {
      gear: [
        // the scarf, in the trim, wound twice round the neck
        { bone: 'neck', offset: [0, 0.02, 0], size: [0.16, 0.07, 0.17], color: 'trim', bevel: 0.02 },
        { bone: 'chest', offset: [0, 0.255, -0.01], size: [0.24, 0.05, 0.22], color: 'trim', bevel: 0.018 },
        // the field glasses on their strap, at the breastbone
        { bone: 'chest', offset: [-0.035, 0.12, -0.152], size: [0.045, 0.06, 0.035], color: 0x22252a, bevel: 0.008 },
        { bone: 'chest', offset: [0.035, 0.12, -0.152], size: [0.045, 0.06, 0.035], color: 0x22252a, bevel: 0.008 },
        // a map pocket on the right thigh
        { bone: 'thighR', offset: [0.075, -0.18, 0], size: [0.03, 0.11, 0.1], color: 'trim', bevel: 0.008 },
      ],
      morph: {
        // the scarf's end, down the chest, swinging as they run
        strap: { size: [0.07, 0.2, 0.025], anchor: [-0.28, 0.46, -0.5], pivot: [0, 0, -0.012], offset: [0, -0.1, 0] },
      },
      cloth: { strap: { swing: 1.2, hang: true } },
      // the scarf's end in the trim, and running tights under the shorts:
      // the shins in the gloves' dark
      tint: { strap: 'trim', shinL: 'gloves', shinR: 'gloves' },
      bevel: 1,
    },
    // forest, khaki, slate, rust brown, charcoal; the scarf is the trim
    palettes: [
      [0x3c5a3e, 0x2c2f2a, 0x252321, 0x8a6a3a],
      [0x7a6a4a, 0x3a3a34, 0x252321, 0x3d5a6e],
      [0x3e4f63, 0x24272d, 0x1f2024, 0x9a7a3a],
      [0x6a4a30, 0x2e2a26, 0x2a2622, 0x4e6a4a],
      [0x2e3036, 0x1c1d21, 0x1a1b1e, 0x7a8a5a],
    ],
  },
};

/** the kind of a role's verb, or null for nothing but nerve */
export const verbOf = (role: RoleKind): VerbKind | null => ROLES[role].verb?.kind ?? null;
