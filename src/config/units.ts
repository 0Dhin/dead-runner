// The units every other config module is stated in, and the two lengths the
// whole set is built from. Nothing here is a row; it is the graph paper.
//
// ARENA UNITS. The arena is a flat rectangle `arena.w` wide and `arena.h`
// deep — PORTRAIT: taller than wide, the phone held upright in one hand.
// x runs left -> right; y runs from the paddle's edge (0) up to the ball's
// ceiling (h). The renderer maps y onto world -Z so "up the arena" is away
// from the camera. Times are seconds; the sim converts them to ticks once at
// construction so nothing in the step loop does that math.
//
// A zombie's body is a 1.75-unit adult (the prim rig in render/body.ts) at
// `height / 1.75`, so one arena unit is about a metre and the arena is a
// 9 m x 24 m street. Bodies walk IN from beyond the ceiling (`spawn.at`) —
// the ball stops at h, they do not.

export const DEG = Math.PI / 180;

/** THE LANE'S LENGTH. 20 until the camera came down (2026-09-16): the low
 *  camera spent a third of a phone's frame on the corridor and the sky, so
 *  the play area grew into it — the ball's ceiling sits a quarter of the
 *  way down the phone now. Everything in the sim derives from it. What it
 *  changes in play: a body spawns `spawn.at` above the ceiling whatever
 *  the length, so it reaches the ball's box at the same 5.3–11.4 s it did
 *  (measured, three calibration boards × four seeds, both lengths); what
 *  it has more of is the walk from there to the breach line — four units,
 *  about six seconds for a walker — so a body is in play longer before it
 *  threatens the line, and flights to the sill are a fifth longer. The
 *  paces stayed: a longer board is a longer board, and hurried gaits were
 *  the alternative. */
export const ARENA_H = 24;

/** how far the set runs past the ceiling — the corridor the horde walks in
 *  from, and the street's far end (`render.corridor`, the junction) */
export const CORRIDOR = 14;

/** the stretch of lane a rule runs over; omitted, the whole set */
export interface Range { from?: number; to?: number }
