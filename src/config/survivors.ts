/**
 * The survivor rows: who stands behind the shield. Every row is a sidegrade —
 * it changes what the person does, never the player's strength. A verb is
 * the sim's (the Keeper's `dive`); the Relief is input, never sim. The camera
 * sees the bearer from behind and above, so a row's identity lives on the
 * head, shoulders, arms, legs and hips — never the back, which is the pack's
 * (`render.paddle.packs`). See docs/systems/survivors.md.
 */
import type { Earned } from './earned.ts';
import type { BoneMorph, ClothPiece } from './zombies.ts';

export type SurvivorKind = 'sentry' | 'keeper' | 'relief';

export interface SurvivorDef extends Earned {
  name: string;
  /** what they bring, in five words or fewer — the slot's and the tile's line */
  hook: string;
  /** who they are, in the player's words — at most two sentences */
  line: string;
  /** jacket, trousers, gloves: the bearer's three palette slots (torso and
   *  arms; pelvis, thighs and shins; forearms and hands), lit by the hour */
  palette: [number, number, number];
  /** the face and the nape; absent, the jacket's colour (a balaclava, a plate) */
  skin?: number;
  /** its line is a slot row's subtitle: one sentence, the page says the rest */
  ability?: { name: string; line: string };
  /** height in arena units (the rig is 1.75 at scale 1), a width multiplier
   *  on its boxes, and a multiplier on every bevel (1 a person; a machine is crisp) */
  build: { height: number; girth: number; bevel?: number };
  /** the eyes' paint */
  eyes: number;
  /** a lit bar over the eyes: lit while the unit holds the watch, dim while
   *  the thumb does. The one emissive thing on a body. */
  visor?: { lit: number; dim: number };
  /** boxes hung on named bones; `'row'` is the shield row's colour, the one
   *  accent a body takes from the kit */
  gear: SurvivorGear[];
  /** per-bone reshaping by bone name (`render/body.ts`), metres at scale 1.
   *  The cloth bones `hair`, `strap` and `tail` are zero until sized here. */
  morph?: Record<string, BoneMorph>;
  motion: SurvivorMotion;
  /** how each sized cloth bone swings, and whether it hangs plumb (`ClothPiece`) */
  cloth?: Partial<Record<'hair' | 'strap' | 'tail', ClothPiece>>;
  /** a ball about to miss the shield's edge by up to `reach`, with the
   *  shield moving toward it at `speed` or more, is caught at the edge; the
   *  bearer is then down for `down` s — frozen, blocking no body */
  dive?: { reach: number; speed: number; down: number };
  /** on a board the player has cleared by hand at that difficulty
   *  (`heldByHand`), the reference player holds the shield. A board it holds
   *  banks nothing (`Run.finish`). */
  relief?: true;
}

/** A gear box, in the bone's frame at scale 1 (+Y up the bone, the face at
 *  −Z, so +Z is the back this camera sees). */
export interface SurvivorGear {
  bone: string;
  offset: [number, number, number];
  size: [number, number, number];
  color: number | 'row';
  /** the shaped box (`render/shapebox.ts`): bevel in metres at scale 1
   *  (default `render.character.gearBevel`) and taper */
  bevel?: number;
  taper?: [number, number];
}

/** How a body moves, as a table: a base pose takes `stance`, and each event
 *  picks its envelope off the row. */
export interface SurvivorMotion {
  /** the brace: thigh forward, knee back, feet splayed (radians) */
  stance: { thigh: number; knee: number; wide: number };
  /** breathing amplitude on the trunk, 1 the Sentry's, 0 a machine's */
  breathe: number;
  /** the side-step: its width standing, how much wider by 2.5 u/s (metres
   *  at scale 1), and the cadence past which the feet skid */
  stride: { step: number; gain: number; cadenceMax: number };
  /** 1/s the pose eases toward its targets */
  ease: number;
  /** a catch's absorb magnitude, and its ring (attack s, decay 1/s, hz) */
  absorb: number;
  ring: [number, number, number];
  /** a breach: a glance over the shoulder, or the head snapped round and held */
  breach: 'glance' | 'snap';
  /** a lost ball: the shoulders slump, or nothing */
  loss: 'slump' | 'none';
  /** the idle break: a re-grip of the shield, or a stepped scan of the street */
  idle: 'grip' | 'scan';
  /** 1/s the head tracks what it watches */
  look: number;
  /** the ready bounce on the toes (metres at scale 1); 0 for none */
  bounce: number;
  /** weight shifting hip to hip at rest, 1 a person, 0 a machine */
  sway: number;
}

export const SURVIVORS: Record<SurvivorKind, SurvivorDef> = {
  // the one left on the cordon: no trick. Square and heavy, the least bevelled person
  sentry: {
    name: 'The Sentry',
    hook: 'Nothing but nerve.',
    line: 'The one left on the cordon when the rest pulled out. No trick and no edge: the shield, the ball, and nerve.',
    palette: [0x3a4553, 0x262a31, 0x5c5145],
    // pale, held under the ball test by the helmet and neck guard over most of the head
    skin: 0xe2bfa2,
    build: { height: 1.72, girth: 1.05, bevel: 0.75 },
    eyes: 0x0d1014,
    gear: [
      // the helmet, in the shield's colour
      { bone: 'head', offset: [0, 0.215, 0.005], size: [0.305, 0.14, 0.32], color: 'row', bevel: 0.06 },
      // its neck guard, dark cloth: in the shield's colour it failed the noon ball test
      { bone: 'head', offset: [0, 0.105, 0.162], size: [0.27, 0.11, 0.03], color: 0x232a33, bevel: 0.012, taper: [-0.12, 0] },
      // the pauldrons
      { bone: 'shoulderL', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 0x2b323c },
      { bone: 'shoulderR', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 0x2b323c },
      // the reflective band on a duty belt at the hips, below every pack
      { bone: 'pelvis', offset: [0, 0.07, 0.118], size: [0.35, 0.045, 0.012], color: 0x8a9298, bevel: 0.004 },
    ],
    morph: {
      chest: { size: [0.43, 0.27, 0.28], taper: [-0.05, -0.02] },
      belly: { size: [0.34, 0.19, 0.24] },
      // the radio at the right ribs, and the baton at the left hip
      strap: { size: [0.045, 0.1, 0.035], anchor: [0.5, 0.2, 0.15], pivot: [0.02, 0, 0], offset: [0, -0.07, 0.01], color: 0x16181c },
      tail: { size: [0.035, 0.3, 0.035], anchor: [-0.5, 0.15, 0.26], pivot: [-0.01, 0, 0], offset: [0, -0.14, 0.02], color: 0x121417 },
    },
    cloth: { strap: { swing: 1, hang: true }, tail: { swing: 0.6, hang: true } },
    motion: {
      stance: { thigh: 0.9, knee: 1.5, wide: 0.32 },
      breathe: 1, stride: { step: 0.2, gain: 0.14, cadenceMax: 4.5 }, ease: 18, absorb: 1, ring: [0.04, 7, 19],
      breach: 'glance', loss: 'slump', idle: 'grip', look: 5, bounce: 0, sway: 1,
    },
  },
  // a Sunday-league goalkeeper: the dive, a save with a real price
  keeper: {
    name: 'The Keeper',
    hook: 'Dives for the ball.',
    line: 'Sunday-league goalkeeper, still in her gloves. What gets past the shield’s edge, she dives for, and pays for.',
    ability: { name: 'The dive', line: 'A ball slipping past the shield’s edge is caught, and she is down for half a second after.' },
    // the gloves' cream is held under the ball's brightness
    palette: [0x5d3f8c, 0x1e1e24, 0xb3ab9c],
    skin: 0x9a7a62,
    build: { height: 1.84, girth: 1.0 },
    eyes: 0x14100e,
    gear: [
      // a cap worn backward, in the shield's colour: from up here the peak
      // can only be seen facing the camera
      { bone: 'head', offset: [0, 0.235, 0.01], size: [0.285, 0.075, 0.305], color: 'row', bevel: 0.03 },
      { bone: 'head', offset: [0, 0.21, 0.205], size: [0.2, 0.025, 0.12], color: 'row', bevel: 0.01 },
      // the hair's mass under the cap (the ponytail is the `hair` bone)
      { bone: 'head', offset: [0, 0.15, 0.16], size: [0.16, 0.07, 0.09], color: 0x3a2418, bevel: 0.03 },
      // the collar
      { bone: 'chest', offset: [0, 0.245, 0], size: [0.17, 0.04, 0.17], color: 0x7a5cad },
      // the 1 on her shorts — a bar, its flag, its foot — where no pack reaches
      { bone: 'pelvis', offset: [-0.075, 0.055, 0.118], size: [0.042, 0.125, 0.012], color: 0xe6e2d8 },
      { bone: 'pelvis', offset: [-0.104, 0.105, 0.118], size: [0.028, 0.024, 0.012], color: 0xe6e2d8 },
      { bone: 'pelvis', offset: [-0.075, 0.0, 0.118], size: [0.095, 0.022, 0.012], color: 0xe6e2d8 },
      // elbow pads, and the hoops on her socks
      { bone: 'foreArmL', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
      { bone: 'foreArmR', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
      { bone: 'shinL', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      { bone: 'shinL', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      { bone: 'shinR', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      { bone: 'shinR', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
    ],
    morph: {
      chest: { size: [0.41, 0.25, 0.235], taper: [-0.24, -0.1] },
      belly: { size: [0.27, 0.19, 0.22] },
      shoulderL: { size: [0.17, 0.13, 0.16] }, shoulderR: { size: [0.17, 0.13, 0.16] },
      shinL: { color: 0x5d3f8c }, shinR: { color: 0x5d3f8c },
      foreArmL: { size: [0.115, 0.25, 0.125] }, foreArmR: { size: [0.115, 0.25, 0.125] },
      // the gloves: the mitt the hand already is, grown
      handL: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
      handR: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
      fingersL: { size: [0.14, 0.1, 0.075], offset: [0, -0.05, 0], pivot: [0, -0.13, 0.004] },
      fingersR: { size: [0.14, 0.1, 0.075], offset: [0, -0.05, 0], pivot: [0, -0.13, 0.004] },
      thumbL: { size: [0.045, 0.08, 0.05], offset: [0, -0.04, 0], pivot: [-0.075, -0.055, -0.01] },
      thumbR: { size: [0.045, 0.08, 0.05], offset: [0, -0.04, 0], pivot: [0.075, -0.055, -0.01] },
      // the ponytail, tied under the cap's back and hanging down the nape
      hair: { size: [0.07, 0.25, 0.07], anchor: [0, 0.15, 0.5], pivot: [0, 0, 0.025], offset: [0, -0.115, 0.012], taper: [-0.5, -0.4], color: 0x4a2e1e, bevel: 0.026 },
    },
    cloth: { hair: { swing: 1, hang: true } },
    motion: {
      // a keeper's set: wider than the riot line, less deep, on the toes
      stance: { thigh: 0.72, knee: 1.22, wide: 0.44 },
      breathe: 1, stride: { step: 0.24, gain: 0.16, cadenceMax: 4.2 }, ease: 24, absorb: 1, ring: [0.04, 7, 19],
      breach: 'glance', loss: 'slump', idle: 'grip', look: 6, bounce: 0.022, sway: 1,
    },
    dive: { reach: 0.55, speed: 9, down: 0.55 },
    find: true,
  },
  // a riot-control automaton that stands the watch you have already stood;
  // your thumb outranks it
  relief: {
    name: 'The Relief',
    hook: 'Holds boards you have cleared.',
    line: 'A unit that stands the watch you have already stood. It plays any board you have cleared yourself, and hands you the shield the moment you touch the screen.',
    ability: { name: 'Takes the watch', line: 'Plays any board you have cleared yourself, at that difficulty. A board it holds counts for nothing.' },
    palette: [0x4a5160, 0x2c3138, 0x8a9099],
    build: { height: 1.74, girth: 1.04, bevel: 0.15 },
    eyes: 0x0b0d10,
    visor: { lit: 0xcfe6ff, dim: 0x2a3540 },
    gear: [
      // the crest along the crown, in the shield's colour
      { bone: 'head', offset: [0, 0.245, 0], size: [0.08, 0.05, 0.21], color: 'row' },
      // a hood over the back bar
      { bone: 'head', offset: [0, 0.155, 0.11], size: [0.2, 0.025, 0.05], color: 0x1f2329 },
      // the antenna's tip, on the antenna (the `strap` bone, which whips)
      { bone: 'strap', offset: [0, 0.41, 0], size: [0.05, 0.03, 0.05], color: 0x7d6a3a },
      // a hydraulic spine down the waist's back
      { bone: 'belly', offset: [0, 0.085, 0.115], size: [0.06, 0.15, 0.025], color: 0x8a9099 },
      // unit bands on the pauldrons, painted, never lit
      { bone: 'shoulderL', offset: [0, 0.08, 0], size: [0.2, 0.02, 0.2], color: 0x7d6a3a },
      { bone: 'shoulderR', offset: [0, 0.08, 0], size: [0.2, 0.02, 0.2], color: 0x7d6a3a },
      // the elbow and knee actuators
      { bone: 'foreArmL', offset: [0, 0.01, 0], size: [0.14, 0.06, 0.14], color: 0x1f2329 },
      { bone: 'foreArmR', offset: [0, 0.01, 0], size: [0.14, 0.06, 0.14], color: 0x1f2329 },
      { bone: 'shinL', offset: [0, 0.01, 0], size: [0.17, 0.08, 0.19], color: 0x1f2329 },
      { bone: 'shinR', offset: [0, 0.01, 0], size: [0.17, 0.08, 0.19], color: 0x1f2329 },
      // the rams on the back of each thigh, and the calf plates
      { bone: 'thighL', offset: [0, -0.2, 0.095], size: [0.05, 0.3, 0.05], color: 0x8a9099 },
      { bone: 'thighR', offset: [0, -0.2, 0.095], size: [0.05, 0.3, 0.05], color: 0x8a9099 },
      { bone: 'shinL', offset: [0, -0.21, 0.085], size: [0.13, 0.3, 0.03], color: 0x4a5160 },
      { bone: 'shinR', offset: [0, -0.21, 0.085], size: [0.13, 0.3, 0.03], color: 0x4a5160 },
    ],
    morph: {
      // a plated trunk over a waist joint
      pelvis: { size: [0.34, 0.18, 0.26] },
      belly: { size: [0.26, 0.17, 0.22] },
      chest: { size: [0.42, 0.27, 0.28] },
      neck: { size: [0.13, 0.09, 0.13] },
      // a boxy head. The eyes are two bars, across its face and across its
      // back — the side this camera sees — so the lit visor can be read
      head: { size: [0.21, 0.23, 0.21], offset: [0, 0.12, 0], taper: [0, 0] },
      eyeL: { size: [0.19, 0.05, 0.02], anchor: [0, 0, -0.5], pivot: [0, -0.002, -0.005] },
      eyeR: { size: [0.19, 0.05, 0.02], anchor: [0, 0, 0.5], pivot: [0, -0.002, 0.005] },
      maw: { hide: true }, jaw: { hide: true }, brow: { hide: true },
      // the antenna, standing on its base
      strap: { size: [0.025, 0.4, 0.025], anchor: [0.345, 0.37, 0.5], pivot: [0, 0, 0.005], offset: [0, 0.2, 0], color: 0x1f2329 },
      shoulderL: { size: [0.19, 0.15, 0.19] }, shoulderR: { size: [0.19, 0.15, 0.19] },
      armL: { size: [0.09, 0.33, 0.09] }, armR: { size: [0.09, 0.33, 0.09] },
      foreArmL: { size: [0.12, 0.25, 0.12] }, foreArmR: { size: [0.12, 0.25, 0.12] },
      handL: { size: [0.09, 0.09, 0.055] }, handR: { size: [0.09, 0.09, 0.055] },
      // piston legs on flat rubber feet
      thighL: { size: [0.14, 0.43, 0.16] }, thighR: { size: [0.14, 0.43, 0.16] },
      shinL: { size: [0.12, 0.4, 0.14] }, shinR: { size: [0.12, 0.4, 0.14] },
      footL: { size: [0.13, 0.07, 0.3], color: 0x1a1d22 }, footR: { size: [0.13, 0.07, 0.3], color: 0x1a1d22 },
    },
    motion: {
      // a mech's crouch that never breathes, and a short quick servo shuffle
      stance: { thigh: 0.42, knee: 0.75, wide: 0.3 },
      breathe: 0, stride: { step: 0.16, gain: 0.06, cadenceMax: 6 }, ease: 30, absorb: 0.35, ring: [0.025, 14, 30],
      breach: 'snap', loss: 'none', idle: 'scan', look: 14, bounce: 0, sway: 0,
    },
    cloth: { strap: { swing: 1, hang: false } },
    relief: true,
    unlock: { stat: 'dawns', n: 1, line: 'Reach dawn once' },
    hidden: true,
  },
};
