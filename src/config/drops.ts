import { DEG } from './units.ts';

export type DropKind = 'multi' | 'pierce' | 'blast';

/** One drop, as a row — the player's words for it, and the silhouette it
 *  cuts in the street. WHAT SAYS "PICKUP" is everything the rows share (the
 *  ground ring, the bob, the glow, one fall speed); WHICH pickup is the
 *  row's form and motion, because colour alone fails small, fogged, and
 *  colourblind. The colours stay in `render.colors` and tokens.css under
 *  the one-colour-both-halves rule. */
export interface DropRowDef {
  name: string;
  /** the line on W8's picker card. Say what it does, not how it feels. */
  line: string;
  /** the silhouette `render/view.ts` cuts: a cluster of three orbiting orbs
   *  (the split, drawn as an object), a lance (the through-shot), or a
   *  canister — the SAME canister the bearer carries on his back, so the
   *  pickup and the readout it becomes are one object. */
  form: 'cluster' | 'lance' | 'canister';
  /** rad/s about the vertical — the motion signature that still reads when
   *  the silhouette is too small to. The cluster's orbs ORBIT at this rate. */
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
  /** …AND THE FLOOR BETWEEN TWO OF THEM, seconds (2026-09-19). The roll is
   *  per KILL, so the drop economy scales with the size of the horde while
   *  a board's LENGTH does not — measured with the reference player, a
   *  street board runs 48–55 s whatever it holds, so the same rate that
   *  gives an opening board 1.6 drops gave the Park on Hard 31 of them,
   *  one every four seconds, fifteen of which were multi-balls. With
   *  `maxBalls` at 6 that board spends its whole length at the ball cap,
   *  where every flight is a contact: more bodies were buying more balls
   *  to kill them with, which is a difficulty dial pointing backwards.
   *
   *  A FLOOR is the fix rather than a smaller `chance`, because the rate
   *  is only wrong where the horde is big. Measured three ways over every
   *  level of both places: a flat cut to 0.10 fixes the Park and starves
   *  the street (Easy to 0.5 a board — most early boards show none), and
   *  normalising the roll per board is worse still (Hard loses nine of
   *  ten, its own first level included). Six seconds was measured against
   *  the rate it replaced and kept once the budgets moved with it: at the
   *  shipped tuning it halves what a board gives up — with the floor
   *  taken out and nothing else changed, street Easy runs 2.7 drops a
   *  board against 1.6, park Hard 11.8 against 4.5 — and the budgets
   *  carry the other half. Against where this started (street 1.6 / 4.9 /
   *  12.6 and park 9.8 / 16.8 / 31.1), the street's Easy is UNCHANGED at
   *  1.6 and everything else is down two to seven times. It gates the
   *  ROLL and never a carried find, which falls at the opening by
   *  right. */
  floor: 6,
  fallSpeed: 2.4,
  r: 0.26,
  /** MULTI IS THE ONE THAT COMPOUNDS — it splits every ball IN PLAY, so
   *  what it is worth goes up with how many have already landed, and on a
   *  big board that is the difference between a rally and a shotgun. 4
   *  until 2026-09-19, when the floor above went in and the weight came
   *  down with it: the two together are what stop a crowd from arming the
   *  player faster than it arrives. */
  weights: { multi: 2, pierce: 3, blast: 3 } satisfies Record<DropKind, number>,
  /** THE DROPS AS A TABLE (`DropRowDef`): name, line, silhouette, motion.
   *  Both halves read it — the renderer for the shape in the street, W8
   *  for the words on the picker — so a drop met in play and a drop named
   *  on a screen are the same thing twice. The pierce lance is
   *  needle-still on purpose: three motion signatures are fast spin,
   *  stillness, and a heartbeat, and stillness is one of them. */
  kinds: DROP_KINDS,
  /** pierce: every ball passes through zombies for this long */
  pierceTime: 8,
  /** multi: extra balls spawned per live ball */
  multiCount: 2,
  multiSplit: 22 * DEG,
  /** blast: the next zombie contact detonates — area damage around the hit.
   *  Charges are held up to `blastMax`, which is also how many canisters
   *  the bearer's pack carries (`render/bearer.ts`). */
  blastMax: 3,
  blastRadius: 1.9,
  // 3 until the brute took four hits (2026-09-19): the brute's page lists
  // blast among its answers, and an answer that leaves it standing on one
  // hp is not one. It is area damage, so this is the one number here that
  // is spent on everything within the radius at once.
  blastDamage: 4,
};

/** THE DROPS' FINISH (2026-09-16): a drop is drawn in the ball's own
 *  material (`energyMaterial`) — the core banded against the hour's key,
 *  the shade side in its own glow, the fresnel rim, the hot dot — so a
 *  pickup and the thing you track speak one lighting language. The old
 *  finish was white-emissive MeshStandard plastic that washed colourless
 *  at night and took the street light like a prop, which is the opposite
 *  of what an energy object is. */
export const DROP_FX = {
  /** how far the core is lifted from the glow toward white: the body
   *  colour, derived rather than authored so a drop can never drift off
   *  its own token (`render.colors`, tokens.css) */
  coreLift: 0.66,
  /** the halo, as a multiple of the drop's radius — deliberately under
   *  the ball's (2.0–3.4): a pickup glows, the ball SHINES, and the
   *  horde and the ball stay the loudest things in the frame */
  halo: 1.8,
  /** …and how strong. Constant across the hours like the ball's */
  haloOpacity: 0.34,
  /** the light it lays on the road, as a multiple of the drop's radius —
   *  light IN the road the way the ball's pool is (`groundPool`), never an opaque
   *  disc, which read as a game token stuck to the street */
  pool: 2.6,
  poolOpacity: 0.5,
};
