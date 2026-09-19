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
export type IconName = 'heart' | 'shield' | 'canister' | 'lance';

const PATHS: Record<IconName, string> = {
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
