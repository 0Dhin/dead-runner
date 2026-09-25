/**
 * The drops. Everything that says "pickup" is shared (the ground ring, the
 * bob, the glow, one fall speed); which pickup it is lives in the row's form
 * and motion, because colour alone fails small, fogged and colourblind. The
 * colours stay in `render.colors` and tokens.css.
 */
import { DEG } from './units.ts';

export type DropKind = 'multi' | 'pierce' | 'blast';

export interface DropRowDef {
  name: string;
  /** the picker card's line: what it does, not how it feels */
  line: string;
  /** the silhouette `render/view.ts` cuts: three orbiting orbs, a lance, or
   *  a canister — the same canister the bearer carries, so the pickup and
   *  its readout are one object */
  form: 'cluster' | 'lance' | 'canister';
  /** rad/s about the vertical; the cluster's orbs orbit at it. The three
   *  motion signatures are fast spin, stillness (the lance) and a heartbeat. */
  spin: number;
  /** Hz of a scale pulse, 0 for none — the blast's heartbeat */
  pulse: number;
}

const DROP_KINDS: Record<DropKind, DropRowDef> = {
  multi: {
    name: 'Multi-ball', line: 'Splits every ball in play the moment you catch it.',
    form: 'cluster', spin: 3.0, pulse: 0,
  },
  pierce: {
    name: 'Pierce', line: 'Eight seconds of a ball that does not stop at the first body.',
    form: 'lance', spin: 0.6, pulse: 0,
  },
  blast: {
    name: 'Blast', line: 'One charge. The next contact takes everything around it.',
    form: 'canister', spin: 0, pulse: 1.4,
  },
};

export const DROPS = {
  /** chance a kill drops a modifier */
  chance: 0.28,
  /** seconds between two drops at least. The roll is per kill and a board's
   *  length is not, so without it a big crowd arms the player faster than
   *  it arrives. Gates the roll, never a carried find. */
  floor: 6,
  fallSpeed: 2.4,
  r: 0.26,
  /** odds by kind. Multi is kept low because it compounds: it splits every
   *  ball in play. */
  weights: { multi: 2, pierce: 3, blast: 3 } satisfies Record<DropKind, number>,
  /** the rows, read by the renderer and the screens alike */
  kinds: DROP_KINDS,
  /** pierce: every ball passes through bodies for this many seconds */
  pierceTime: 8,
  /** multi: extra balls spawned per live ball, and their spread */
  multiCount: 2,
  multiSplit: 22 * DEG,
  /** blast: the next body contact detonates. Charges hold up to `blastMax`,
   *  the canisters the bearer's pack carries. */
  blastMax: 3,
  blastRadius: 1.9,
  /** spent on everything within the radius — a brute's four, or the brute
   *  page's claim that blast answers it is false */
  blastDamage: 4,
};

/** A drop is drawn in the ball's own material (`energyMaterial`), so a
 *  pickup and the ball speak one lighting language — and every size here
 *  stays under the ball's: a pickup glows, the ball shines. */
export const DROP_FX = {
  /** how far the core is lifted from the glow toward white — derived, so a
   *  drop never drifts off its own token */
  coreLift: 0.66,
  /** the halo, as a multiple of the drop's radius */
  halo: 1.8,
  /** …and how strong, constant across the hours */
  haloOpacity: 0.34,
  /** the light it lays in the road (`groundPool`), as a multiple of its radius */
  pool: 2.6,
  poolOpacity: 0.5,
};
