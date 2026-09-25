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
   *  arms; pelvis, thighs and shins; the hands), lit by the hour */
  palette: [number, number, number];
  /** the gloves run to the elbow (a keeper's cuffs, a machine's plates);
   *  without, the jacket's sleeves run to the wrist, as the fallen's do */
  gauntlets?: true;
  /** the face and the nape; absent, the jacket's colour (a balaclava, a plate) */
  skin?: number;
  /** its line is a slot row's subtitle: one sentence, the page says the rest */
  ability?: { name: string; line: string };
  /** height in arena units (the rig is 1.75 at scale 1), a width multiplier
   *  on its boxes, and a multiplier on every bevel (1 a person; a machine is crisp) */
  build: { height: number; girth: number; bevel?: number };
  /** the eyes' paint: a face's irises, or the table's eyes on a row that keeps them */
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
  /** `'skin'` is the row's skin, lit as skin (a nose, an ear); `'eyes'` the
   *  row's eye paint (an iris) */
  color: number | 'row' | 'skin' | 'eyes';
  /** the shaped box (`render/shapebox.ts`): bevel in metres at scale 1
   *  (default `render.character.gearBevel`) and taper */
  bevel?: number;
  taper?: [number, number];
  /** turned about its own centre, radians (x, y, z), as a pack's box is */
  rot?: [number, number, number];
  /** a face part the rig moves (`render.paddle.bearer.face`): an eye shuts
   *  on a blink, an iris shuts with it and looks across the eye on its side,
   *  a brow lifts and knits */
  face?: 'eye' | 'iris' | 'brow';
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
    // black tactical gloves at the ends of the jacket's sleeves
    palette: [0x3a4553, 0x262a31, 0x1d2025],
    // pale; this camera sees his hair, not his face
    skin: 0xe2bfa2,
    build: { height: 1.72, girth: 1.05, bevel: 0.75 },
    eyes: 0x1e2833,
    gear: [
      // a crew cut. The cap is the head grown by the hair's depth, rounded as the
      // head is, its front flush with the face: its lower bevel dives into the
      // forehead, and that line is the hairline, with no ledge to read as a hat.
      // The sides (to the tops of the ears) and the back (to the nape) are flush
      // with the cap and rise inside it, so no seam shows; short sideburns
      { bone: 'head', offset: [0, 0.2213, 0.006], size: [0.298, 0.1105, 0.306], color: 0x2f261f, bevel: 0.064, taper: [-0.04, 0] },
      { bone: 'head', offset: [0, 0.18, 0.042], size: [0.294, 0.1, 0.234], color: 0x2f261f, bevel: 0.016, taper: [-0.042, 0] },
      { bone: 'head', offset: [0, 0.13, 0.0945], size: [0.294, 0.2, 0.129], color: 0x2f261f, bevel: 0.027, taper: [-0.084, 0] },
      { bone: 'head', offset: [-0.128, 0.135, -0.082], size: [0.02, 0.05, 0.026], color: 0x2f261f, bevel: 0.006 },
      { bone: 'head', offset: [0.128, 0.135, -0.082], size: [0.02, 0.05, 0.026], color: 0x2f261f, bevel: 0.006 },
      // the face on the head's front plane: heavy brows set straight, eyes that
      // look, a broad nose, one set mouth; the ears on its sides, under the hair
      { bone: 'head', offset: [-0.054, 0.15, -0.151], size: [0.066, 0.02, 0.014], color: 0x2f261f, bevel: 0.005, rot: [0, 0, -0.08], face: 'brow' },
      { bone: 'head', offset: [0.054, 0.15, -0.151], size: [0.066, 0.02, 0.014], color: 0x2f261f, bevel: 0.005, rot: [0, 0, 0.08], face: 'brow' },
      { bone: 'head', offset: [-0.052, 0.117, -0.1475], size: [0.054, 0.032, 0.006], color: 0xe6e0d4, bevel: 0.003, face: 'eye' },
      { bone: 'head', offset: [0.052, 0.117, -0.1475], size: [0.054, 0.032, 0.006], color: 0xe6e0d4, bevel: 0.003, face: 'eye' },
      { bone: 'head', offset: [-0.052, 0.117, -0.1495], size: [0.03, 0.032, 0.006], color: 'eyes', bevel: 0.003, face: 'iris' },
      { bone: 'head', offset: [0.052, 0.117, -0.1495], size: [0.03, 0.032, 0.006], color: 'eyes', bevel: 0.003, face: 'iris' },
      { bone: 'head', offset: [0, 0.078, -0.159], size: [0.046, 0.058, 0.03], color: 'skin', bevel: 0.01, taper: [0.3, 0.4] },
      { bone: 'head', offset: [0, 0.024, -0.1475], size: [0.068, 0.012, 0.006], color: 0x8c5e4c, bevel: 0.003 },
      { bone: 'head', offset: [-0.132, 0.1, 0], size: [0.024, 0.06, 0.045], color: 'skin', bevel: 0.008 },
      { bone: 'head', offset: [0.132, 0.1, 0], size: [0.024, 0.06, 0.045], color: 'skin', bevel: 0.008 },
      // the pauldrons
      { bone: 'shoulderL', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 0x2b323c },
      { bone: 'shoulderR', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 0x2b323c },
      // the reflective band on a duty belt at the hips, below every pack
      { bone: 'pelvis', offset: [0, 0.07, 0.118], size: [0.35, 0.045, 0.012], color: 0x8a9298, bevel: 0.004 },
    ],
    morph: {
      // a face of his own: the horde's is the fallen's
      eyeL: { hide: true }, eyeR: { hide: true }, maw: { hide: true }, brow: { hide: true },
      // the head runs down to a square chin in one box: a jaw of its own left a
      // crease across the face that read as a second mouth
      // …its front a flat plane (no taper in depth), so the face sits on it true
      head: { size: [0.27, 0.305, 0.29], offset: [0, 0.11, 0], taper: [-0.14, 0] },
      jaw: { hide: true },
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
    // the gloves' cream is held under the ball's brightness; a keeper's run to the elbow
    palette: [0x5d3f8c, 0x1e1e24, 0xb3ab9c],
    gauntlets: true,
    skin: 0x9a7a62,
    build: { height: 1.84, girth: 1.0 },
    eyes: 0x2e1d14,
    gear: [
      // her hair, built as the Sentry's is and pulled back: a cap the head's shape
      // grown by the hair's depth, flush with her face so its lower bevel is the
      // hairline; the sides to the tops of the ears and the back to the nape, flush
      // with it and rising inside it; ears. The tie on her ponytail (the `hair`
      // bone) is the kit's one accent
      { bone: 'head', offset: [0, 0.2168, 0.006], size: [0.293, 0.1195, 0.301], color: 0x33201a, bevel: 0.05, taper: [-0.063, 0] },
      { bone: 'head', offset: [0, 0.1775, 0.0433], size: [0.291, 0.095, 0.2265], color: 0x33201a, bevel: 0.014, taper: [-0.089, 0] },
      { bone: 'head', offset: [0, 0.1125, 0.0933], size: [0.291, 0.225, 0.1265], color: 0x33201a, bevel: 0.025, taper: [-0.169, 0] },
      { bone: 'head', offset: [-0.125, 0.1, 0], size: [0.022, 0.056, 0.042], color: 'skin', bevel: 0.008 },
      { bone: 'head', offset: [0.125, 0.1, 0], size: [0.022, 0.056, 0.042], color: 'skin', bevel: 0.008 },
      // a loose strand before each ear, leaning with the cheek, sunk into it along
      // its length and rising into the cap
      { bone: 'head', offset: [-0.126, 0.1, -0.1], size: [0.024, 0.22, 0.036], color: 0x33201a, bevel: 0.008, rot: [0, 0, 0.09] },
      { bone: 'head', offset: [0.126, 0.1, -0.1], size: [0.024, 0.22, 0.036], color: 0x33201a, bevel: 0.008, rot: [0, 0, -0.09] },
      { bone: 'hair', offset: [0, -0.015, 0.015], size: [0.09, 0.028, 0.09], color: 'row', bevel: 0.008 },
      // the face on the head's front plane: arched brows, eyes that look, a small
      // nose, one mouth
      { bone: 'head', offset: [-0.05, 0.152, -0.1475], size: [0.052, 0.013, 0.012], color: 0x24160f, bevel: 0.004, rot: [0, 0, 0.1], face: 'brow' },
      { bone: 'head', offset: [0.05, 0.152, -0.1475], size: [0.052, 0.013, 0.012], color: 0x24160f, bevel: 0.004, rot: [0, 0, -0.1], face: 'brow' },
      { bone: 'head', offset: [-0.049, 0.115, -0.145], size: [0.05, 0.034, 0.006], color: 0xe4ddd0, bevel: 0.003, face: 'eye' },
      { bone: 'head', offset: [0.049, 0.115, -0.145], size: [0.05, 0.034, 0.006], color: 0xe4ddd0, bevel: 0.003, face: 'eye' },
      { bone: 'head', offset: [-0.049, 0.115, -0.147], size: [0.029, 0.034, 0.006], color: 'eyes', bevel: 0.003, face: 'iris' },
      { bone: 'head', offset: [0.049, 0.115, -0.147], size: [0.029, 0.034, 0.006], color: 'eyes', bevel: 0.003, face: 'iris' },
      { bone: 'head', offset: [0, 0.08, -0.1545], size: [0.036, 0.05, 0.026], color: 'skin', bevel: 0.009, taper: [0.35, 0.45] },
      { bone: 'head', offset: [0, 0.026, -0.145], size: [0.052, 0.013, 0.006], color: 0x5e3528, bevel: 0.004 },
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
      // a face of her own: the horde's is the fallen's
      eyeL: { hide: true }, eyeR: { hide: true }, maw: { hide: true }, brow: { hide: true },
      // the head runs down to a narrower chin in one box, and a neck the colour
      // of her skin
      head: { size: [0.265, 0.295, 0.285], offset: [0, 0.115, 0], taper: [-0.2, 0], bevel: 0.04 },
      jaw: { hide: true },
      neck: { color: 0x8a6c56 },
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
      // the ponytail, tied high at the back of her head and hanging past the nape
      hair: { size: [0.085, 0.27, 0.085], anchor: [0, 0.39, 0.5], pivot: [0, 0, 0.03], offset: [0, -0.12, 0.015], taper: [-0.45, -0.35], color: 0x33201a, bevel: 0.028 },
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
    // plated from the elbow down
    palette: [0x4a5160, 0x2c3138, 0x8a9099],
    gauntlets: true,
    build: { height: 1.74, girth: 1.04, bevel: 0.15 },
    eyes: 0x0b0d10,
    visor: { lit: 0xcfe6ff, dim: 0x2a3540 },
    gear: [
      // the crest along the crown, in the shield's colour
      { bone: 'head', offset: [0, 0.245, 0], size: [0.08, 0.05, 0.21], color: 'row' },
      // a hood over the back bar
      { bone: 'head', offset: [0, 0.155, 0.11], size: [0.2, 0.025, 0.05], color: 0x1f2329 },
      // the face plate: a brow over the visor, a grille for a jaw, a hub for each ear
      { bone: 'head', offset: [0, 0.162, -0.112], size: [0.2, 0.022, 0.03], color: 0x3a404b, bevel: 0.004 },
      { bone: 'head', offset: [0, 0.046, -0.108], size: [0.12, 0.05, 0.012], color: 0x1f2329, bevel: 0.004 },
      { bone: 'head', offset: [0, 0.055, -0.115], size: [0.1, 0.008, 0.006], color: 0x5a6270, bevel: 0.002 },
      { bone: 'head', offset: [0, 0.037, -0.115], size: [0.1, 0.008, 0.006], color: 0x5a6270, bevel: 0.002 },
      { bone: 'head', offset: [-0.113, 0.12, 0], size: [0.02, 0.07, 0.07], color: 0x1f2329, bevel: 0.006 },
      { bone: 'head', offset: [0.113, 0.12, 0], size: [0.02, 0.07, 0.07], color: 0x1f2329, bevel: 0.006 },
      { bone: 'head', offset: [-0.126, 0.12, 0], size: [0.01, 0.03, 0.03], color: 0x7d6a3a, bevel: 0.003 },
      { bone: 'head', offset: [0.126, 0.12, 0], size: [0.01, 0.03, 0.03], color: 0x7d6a3a, bevel: 0.003 },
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
