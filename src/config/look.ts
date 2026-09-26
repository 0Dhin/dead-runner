/**
 * A LOOK: everything the bearer's rig wears, and nothing about who is
 * wearing it — made for a person by `meta/look.ts` from their seed, their
 * body and their role (docs/systems/survivors.md). The camera sees the
 * bearer from behind and above, so identity lives on the head, shoulders,
 * arms, legs and hips — never the back, which is the pack's
 * (`render.paddle.packs`).
 */
import type { BoneMorph, ClothPiece } from './zombies.ts';

export interface Look {
  /** jacket, trousers, gloves: the bearer's three palette slots (torso and
   *  arms; pelvis, thighs and shins; the hands), lit by the hour */
  palette: [number, number, number];
  /** the gloves run to the elbow (a keeper's cuffs, a machine's plates);
   *  without, the jacket's sleeves run to the wrist, as the fallen's do */
  gauntlets?: true;
  /** the arms bare to the shoulder, the skin's (a vest); the hands the gloves' */
  bareArms?: true;
  /** the face; absent, the jacket's colour (a plate) */
  skin?: number;
  /** bones of a colour of their own (`morph.color`) that is skin, lit as the
   *  face is: the nape */
  flesh?: string[];
  /** height in arena units (the rig is 1.75 at scale 1), a width multiplier
   *  on its boxes, and a multiplier on every bevel (1 a person; a machine is
   *  crisp). `frame` is the build's scale by bone (`BuildDef.scale`, a
   *  limb's on both sides): the rig scales each bone about its pivot and
   *  carries the pivots of what hangs from it, so a limb stays jointed and
   *  the arms hang off a broad chest's sides (`render/body.ts`). */
  build: { height: number; girth: number; bevel?: number; frame?: Record<string, [number, number, number]> };
  /** the eyes' paint: a face's irises, or the table's eyes on a body that keeps them */
  eyes: number;
  /** the eye bones drawn lit — a riot unit's visor bars, an endoskeleton's
   *  eyes, a cyborg's one lens: lit while the unit holds the watch, dim while
   *  the thumb does. The one emissive thing on a body. */
  visor?: { lit: number; dim: number };
  /** boxes hung on named bones; `'row'` is the colour of the shield they
   *  carry (its paint; with bare hands, the jacket), the one accent a body
   *  takes from the kit */
  gear: Gear[];
  /** per-bone reshaping by bone name (`render/body.ts`), metres at scale 1,
   *  before the build's frame. The cloth bones `hair`, `strap` and `tail`
   *  are zero until sized here. */
  morph?: Record<string, BoneMorph>;
  /** the box, at scale 1 before the frame, that a bone's gear was laid out
   *  on where it is not this look's own: a garment is cut for one body and
   *  worn on another. The rig lays the gear from it onto the wearer's box. */
  cut?: Record<string, [number, number, number]>;
  motion: Motion;
  /** their build's weight and their traits' mannerisms; absent, `PLAIN_MANNER` */
  manner?: Manner;
  /** how each sized cloth bone swings, and whether it hangs plumb (`ClothPiece`) */
  cloth?: Partial<Record<'hair' | 'strap' | 'tail', ClothPiece>>;
}

/** A gear box, in the bone's frame at scale 1 (+Y up the bone, the face at
 *  −Z, so +Z is the back this camera sees), laid out on the bone's box as
 *  cut (`Look.cut`, else the look's own before the frame). */
export interface Gear {
  bone: string;
  offset: [number, number, number];
  size: [number, number, number];
  /** `'skin'` is the look's skin, lit as skin (a nose, an ear); `'eyes'` its
   *  eye paint (an iris) */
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
  /** a light — a machine's core, a status lamp — drawn unlit in this colour,
   *  at most `people.glowMax` a look; `color` is what shows where nothing is
   *  lit (the fallen's puppet) */
  glow?: number;
}

/** How a body moves, as a table: a base pose takes `stance`, and each event
 *  picks its envelope off the role. */
export interface Motion {
  /** the brace: thigh forward, knee back, feet splayed (radians) */
  stance: { thigh: number; knee: number; wide: number };
  /** breathing amplitude on the trunk, 1 a person's, 0 a machine's */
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
  /** a lost ball: the shoulders slump, or a machine jolts */
  loss: 'slump' | 'jolt';
  /** the idle break: a re-grip of the shield, or a stepped scan of the street */
  idle: 'grip' | 'scan';
  /** 1/s the head tracks what it watches */
  look: number;
  /** the ready bounce on the toes (metres at scale 1); 0 for none */
  bounce: number;
  /** weight shifting hip to hip at rest, 1 a person, 0 a machine */
  sway: number;
  /** how the feet carry the shield (`render/bearer.ts`): `plant` a drag-step
   *  that keeps the hips low, `hop` both feet off the ground on a quick move,
   *  `weave` a boxer's shuffle with the head bobbing, `cross` light and up on
   *  the toes, `tick` a machine's stop-motion, the pose held and snapped */
  step: 'plant' | 'hop' | 'weave' | 'cross' | 'tick';
  /** on show (the live hero), the free hand's idle every so often: a tap on
   *  the chest, a pat on the ball, a jab, a hand over the eyes, a diagnostic */
  show: 'tap' | 'pat' | 'shadow' | 'shade' | 'diagnose';
  /** a cleared board: the free arm's cheer before the result */
  cheer: 'fist' | 'pump' | 'flex' | 'salute' | 'spin';
}

/** a habit a trait gives a person on show, between the role's own idles */
export type Habit = 'strap' | 'shoulder' | 'flex' | 'yawn';

/** How a person carries themself past their role's motion: their build's
 *  weight and their traits' mannerisms, summed by `meta/look.ts`. */
export interface Manner {
  /** the build's heft: over 1 settles slower, bobs deeper and stands wider */
  weight: number;
  /** the head's restlessness: 1 a person's; under it stiller, over it glancing about */
  restless: number;
  /** a head held tilted (rad, + to their right) */
  tilt: number;
  /** the chest carried proud (rad) */
  proud: number;
  /** a lost ball does not bow them */
  stoic: boolean;
  /** what they do between the role's idles on show, if anything */
  habit: Habit | null;
  /** slow in their low hours: before midnight (a night owl) or after it (an early riser) */
  drowsy: 'before' | 'after' | null;
}

/** a person with no traits of note, of an average build */
export const PLAIN_MANNER: Manner = { weight: 1, restless: 1, tilt: 0, proud: 0, stoic: false, habit: null, drowsy: null };
