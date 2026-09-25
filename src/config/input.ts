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
  /** CSS px down the top of the screen that pause instead of steering — the
   *  top edge is the pause gesture (docs/screens/pause.md). Keep it above the
   *  ball's ceiling on every phone. */
  topEdge: 56,
  /** seconds the Relief waits after the hand lets go before taking the
   *  shield back (`main.ts`). A touch or a key holds it while down; a mouse
   *  steers by hovering, so it holds while over the board and moved within this. */
  reliefGrace: 1.0,
  /** …and before serving a board it holds, so the card is read first */
  reliefServe: 0.8,
};
