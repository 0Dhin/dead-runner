// THE IN-PLAY GLYPHS, drawn as paths (2026-09-20).
//
// Small, monochrome, `currentColor`, one 16-unit box each, so a caller sets
// size and colour and nothing here names either — `tokens.css` is where a
// colour lives, and these are used at 13px over a diorama where the only
// contrast available is the glyph's own shape.
//
// WHY PATHS AND NOT THE PORTRAITS. `dropArt` is the row PHOTOGRAPHED
// (`src/ui/art/`), which is right at 30–148px on a shelf and wrong here: a
// portrait carries a plate, a stand and a finish, and at 13px in the apron
// under the breach line all of that reduces to mud. What has to survive at
// this size is the SILHOUETTE, which is also the thing the drops' own law
// says is the information ("colour alone fails small, fogged and
// colourblind"). So the canister and the lance here are the same
// silhouettes `CONFIG.drops.kinds` names, cut down to a stroke.
//
// WHY NOT EMOJI, which is what the lives were before they were tally marks:
// they render differently on every device and read cheap beside a diorama
// that was art-directed (the note still stands at the head of `app/hud.ts`).
// A drawn heart has neither problem.

/** A glyph's outline, in a 16×16 box. Filled, not stroked: a 1px stroke at
 *  13px renders at 0.8 device pixels on a 1× screen and disappears, where a
 *  filled silhouette holds at any size — the same reason the horde is boxes
 *  and not wireframes. */
export type IconName = 'heart' | 'shield' | 'canister' | 'lance' | 'cluster' | 'unit' | 'shove' | 'scrap' | 'menu' | 'lock';

const PATHS: Record<IconName, string> = {
  // THE MENU: three bars, the corner glyph that says where the pause is
  // (`app/hud.ts`, 2026-09-22). The top edge is still the gesture; this is
  // the label for it, because a gesture nobody can see is a gesture nobody
  // finds. Bars 2 tall so a 1× screen draws each one whole.
  menu: 'M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z',
  // A LIFE. Squared at the shoulders rather than round, because everything
  // else in this game is boxes and a soft valentine heart beside a prim
  // horde reads as borrowed from another game.
  heart: 'M8 14.2 2.5 8.7A3.6 3.6 0 0 1 8 4.1a3.6 3.6 0 0 1 5.5 4.6z',
  // A SHIELD PIP, the same shape the bearer braces behind: flat top, straight
  // flanks, drawn to a point.
  shield: 'M8 1.6 13.4 3.4v4.4c0 3.2-2.2 5.5-5.4 6.6-3.2-1.1-5.4-3.4-5.4-6.6V3.4z',
  // BLAST, the canister on the bearer's back and the pickup in the road
  canister: 'M6.4 1.6h3.2v1.3h1.1a1 1 0 0 1 1 1v8.6a1.9 1.9 0 0 1-1.9 1.9H6.2a1.9 1.9 0 0 1-1.9-1.9V3.9a1 1 0 0 1 1-1h1.1z',
  // PIERCE, the lance: held needle-still in the street, so it is drawn still
  lance: 'M8 1 10.1 6.2 9.1 14.9H6.9L5.9 6.2z',
  // MULTI, the cluster: three orbs, which is the silhouette the drop orbits
  // in the road. It is the one drop with NO held state — it happens and it
  // is over — so this glyph is only ever a card's dot, never a tray item.
  cluster: 'M8 1.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2M3.6 9a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2m8.8 0a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2',
  // THE RELIEF, by the one thing that identifies it on the board: the VISOR,
  // a lit bar across the head. WIDER THAN TALL with the slot cut out of it —
  // at 13px a near-square with a line in it read as a battery or a crate,
  // and the proportion is what makes it a head.
  unit: 'M2.2 4h11.6a1.4 1.4 0 0 1 1.4 1.4v5.2a1.4 1.4 0 0 1-1.4 1.4H2.2a1.4 1.4 0 0 1-1.4-1.4V5.4A1.4 1.4 0 0 1 2.2 4m1.4 2.5v3h8.8v-3z',
  // AN ACTIVE's charge (the Ram): the shove, up the lane, which is the one
  // verb a paddle row may carry
  shove: 'M8 1.4 14 8h-3.4v6.6H5.4V8H2z',
  // SCRAP, the currency (2026-09-21): a hex nut with the hole through it —
  // salvage off a cordoned street, and a silhouette that holds at 13px
  // where a bolt is a line and a gear is the settings tab. The hole is a
  // second subpath wound the other way, so `currentColor` fills the ring
  // and nothing else has to know it is a ring.
  scrap: 'M8 1 14.06 4.5v7L8 15 1.94 11.5v-7zm0 4.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
  // A PLACE NOT YET OPEN (2026-09-23), on its card on Tonight: a padlock,
  // the shackle one closed U so nothing has to be cut out of the body
  lock: 'M4.6 7V5.4a3.4 3.4 0 0 1 6.8 0V7H9.8V5.4a1.8 1.8 0 0 0-3.6 0V7zM3.4 7h9.2a.9.9 0 0 1 .9.9v6.2a.9.9 0 0 1-.9.9H3.4a.9.9 0 0 1-.9-.9V7.9a.9.9 0 0 1 .9-.9z',
};

/** One glyph. `aria-hidden` on every one: the tray it sits in is decorative
 *  chrome and the words for these live on the collection's pages. */
export function icon(name: IconName, cls = ''): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (cls) svg.setAttribute('class', cls);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', PATHS[name]);
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}
