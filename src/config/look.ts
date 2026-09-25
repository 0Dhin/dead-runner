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
  /** the face and the nape; absent, the jacket's colour (a plate) */
  skin?: number;
  /** height in arena units (the rig is 1.75 at scale 1), a width multiplier
   *  on its boxes, and a multiplier on every bevel (1 a person; a machine is crisp) */
  build: { height: number; girth: number; bevel?: number };
  /** the eyes' paint: a face's irises, or the table's eyes on a body that keeps them */
  eyes: number;
  /** the eye bones drawn lit — a riot unit's visor bars, an endoskeleton's
   *  eyes, a cyborg's one lens: lit while the unit holds the watch, dim while
   *  the thumb does. The one emissive thing on a body. */
  visor?: { lit: number; dim: number };
  /** boxes hung on named bones; `'row'` is the shield row's colour, the one
   *  accent a body takes from the kit */
  gear: Gear[];
  /** per-bone reshaping by bone name (`render/body.ts`), metres at scale 1.
   *  The cloth bones `hair`, `strap` and `tail` are zero until sized here. */
  morph?: Record<string, BoneMorph>;
  motion: Motion;
  /** how each sized cloth bone swings, and whether it hangs plumb (`ClothPiece`) */
  cloth?: Partial<Record<'hair' | 'strap' | 'tail', ClothPiece>>;
}

/** A gear box, in the bone's frame at scale 1 (+Y up the bone, the face at
 *  −Z, so +Z is the back this camera sees). */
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
