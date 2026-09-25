/**
 * The roles: how a survivor plays (docs/systems/survivors.md). A role is a
 * SIDEGRADE — it changes what the bearer does, never the player's strength —
 * and carries at most one verb the sim copies (the Keeper's `dive`); the
 * Relief is input, never sim. It also carries how its bearer moves and the
 * garment everyone in it wears: the gear and colours it is known by, tokens
 * a person's look resolves (`meta/look.ts`). Who they are is the person's
 * (`people.ts`).
 */
import type { Gear, Motion } from './look.ts';
import type { BoneMorph, ClothPiece } from './zombies.ts';
import type { Kind } from './people.ts';

export type RoleKind = 'sentry' | 'keeper' | 'relief';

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
  /** a ball about to miss the shield's edge by up to `reach`, with the
   *  shield moving toward it at `speed` or more, is caught at the edge; the
   *  bearer is then down for `down` s — frozen, blocking no body */
  dive?: { reach: number; speed: number; down: number };
  /** on a board the player has cleared by hand at that difficulty
   *  (`heldByHand`), the reference player holds the shield. A board it holds
   *  banks nothing (`Run.finish`). */
  relief?: true;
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
    },
    garment: {
      gear: [
        // the pauldrons, in the trim
        { bone: 'shoulderL', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 'trim' },
        { bone: 'shoulderR', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 'trim' },
        // the reflective band on a duty belt at the hips, below every pack
        { bone: 'pelvis', offset: [0, 0.07, 0.118], size: [0.35, 0.045, 0.012], color: 0x8a9298, bevel: 0.004 },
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
    },
    dive: { reach: 0.55, speed: 9, down: 0.55 },
    garment: {
      gear: [
        // the collar, in the trim
        { bone: 'chest', offset: [0, 0.245, 0], size: [0.17, 0.04, 0.17], color: 'trim' },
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
      breach: 'snap', loss: 'none', idle: 'scan', look: 14, bounce: 0, sway: 0,
    },
    relief: true,
    garment: {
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
};
