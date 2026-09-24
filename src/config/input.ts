export const INPUT = {
  /** touch drag: arena units the paddle moves per arena unit the finger
   *  moves — 1 is direct; a little over feels responsive on a small screen */
  dragGain: 1.15,
  /** …and the player's choice on top of it (`Settings.drag`): a lighter
   *  or heavier hand, as a multiplier on `dragGain` */
  drag: { light: 0.8, normal: 1, heavy: 1.35 },
  /** a press shorter than this with less movement than tapSlop is a tap */
  tapMs: 220,
  tapSlop: 12,
  /** CSS px down the top of the screen that PAUSE instead of steering. The
   *  design has no pause button (docs/screens/pause.md); the top edge is the gesture.
   *  Deep enough to hit with a thumb reaching, shallow enough that it is
   *  above everything the game is drawn in — the ball's ceiling is further
   *  down than this on every phone in `npm run shots`. */
  topEdge: 56,
  /** THE THUMB OUTRANKS THE RELIEF: a touch, a drag or a key takes the
   *  shield off the unit for as long as it lasts and this long after,
   *  then the unit resumes (`main.ts`). A MOUSE steers by hovering, so
   *  its hand is "on" while it is over the board and has moved within
   *  this long: park it, or take it off the board, and the unit has the
   *  shield back. Long enough to steer through a moment, short enough
   *  that lifting the thumb hands it back. */
  reliefGrace: 1.0,
  /** …and the unit waits this long before serving a board it holds, so
   *  the card saying it has the watch is read before the ball is up */
  reliefServe: 0.8,
};
