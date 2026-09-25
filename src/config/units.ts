// The units every config module is stated in. Arena units: the arena is
// `arena.w` wide and `arena.h` deep, portrait; x runs left to right, y from
// the paddle's edge (0) up to the ball's ceiling (h), drawn along world −Z.
// One unit is about a metre (a body is a 1.75-unit adult at scale 1). Times
// are seconds; the sim converts them to ticks once at construction.

export const DEG = Math.PI / 180;

/** the lane's length. Everything in the sim derives from it; a body spawns
 *  `spawn.at` above the ceiling whatever it is, so a longer lane adds only
 *  the walk from the ceiling to the breach line. */
export const ARENA_H = 24;

/** how far the set runs past the ceiling — the corridor the horde walks in
 *  from, and the street's far end (`render.corridor`, the junction) */
export const CORRIDOR = 14;

/** the stretch of lane a rule runs over; omitted, the whole set */
export interface Range { from?: number; to?: number }
