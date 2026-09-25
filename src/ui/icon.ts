// The in-play glyphs, drawn as paths: small, monochrome, `currentColor`, one
// 16-unit box each. Not the portraits (at 13px a plate and a finish reduce to
// mud; the silhouette is what survives) and not emoji (different on every
// device).

/** A glyph's outline in a 16×16 box. Filled, not stroked: a 1px stroke at
 *  13px renders at 0.8 device pixels on a 1× screen and disappears. */
export type IconName = 'heart' | 'shield' | 'canister' | 'lance' | 'cluster' | 'unit' | 'shove' | 'scrap' | 'menu' | 'lock' | 'close';

const PATHS: Record<IconName, string> = {
  // the menu glyph, the label for the top-edge pause; bars 2 tall so a 1×
  // screen draws each one whole
  menu: 'M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z',
  // a life, squared at the shoulders like everything else in the game
  heart: 'M8 14.2 2.5 8.7A3.6 3.6 0 0 1 8 4.1a3.6 3.6 0 0 1 5.5 4.6z',
  // a shield pip, the shape the bearer braces behind
  shield: 'M8 1.6 13.4 3.4v4.4c0 3.2-2.2 5.5-5.4 6.6-3.2-1.1-5.4-3.4-5.4-6.6V3.4z',
  // blast: the canister on the bearer's back and the pickup in the road
  canister: 'M6.4 1.6h3.2v1.3h1.1a1 1 0 0 1 1 1v8.6a1.9 1.9 0 0 1-1.9 1.9H6.2a1.9 1.9 0 0 1-1.9-1.9V3.9a1 1 0 0 1 1-1h1.1z',
  // pierce: the lance, held needle-still in the street
  lance: 'M8 1 10.1 6.2 9.1 14.9H6.9L5.9 6.2z',
  // multi: three orbs. No held state, so only ever a card's dot
  cluster: 'M8 1.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2M3.6 9a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2m8.8 0a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2',
  // the Relief's visor: wider than tall with the slot cut out, or at 13px it
  // reads as a battery
  unit: 'M2.2 4h11.6a1.4 1.4 0 0 1 1.4 1.4v5.2a1.4 1.4 0 0 1-1.4 1.4H2.2a1.4 1.4 0 0 1-1.4-1.4V5.4A1.4 1.4 0 0 1 2.2 4m1.4 2.5v3h8.8v-3z',
  // an active's charge (the Ram): the shove, up the lane
  shove: 'M8 1.4 14 8h-3.4v6.6H5.4V8H2z',
  // scrap: a hex nut, the hole a second subpath wound the other way so
  // `currentColor` fills the ring
  scrap: 'M8 1 14.06 4.5v7L8 15 1.94 11.5v-7zm0 4.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
  // a place not yet open: a padlock, the shackle one closed U
  lock: 'M4.6 7V5.4a3.4 3.4 0 0 1 6.8 0V7H9.8V5.4a1.8 1.8 0 0 0-3.6 0V7zM3.4 7h9.2a.9.9 0 0 1 .9.9v6.2a.9.9 0 0 1-.9.9H3.4a.9.9 0 0 1-.9-.9V7.9a.9.9 0 0 1 .9-.9z',
  // a sheet's close: two bars crossed, 1.6 thick so a 1× screen draws them whole
  close: 'M3.6 2.5 8 6.9l4.4-4.4 1.1 1.1L9.1 8l4.4 4.4-1.1 1.1L8 9.1l-4.4 4.4-1.1-1.1L6.9 8 2.5 3.6z',
};

/** One glyph, `aria-hidden`: the words for these live on the collection's pages. */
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
