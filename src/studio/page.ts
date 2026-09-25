// The studio's page (`studio.html`), dev only: the contact sheet, every sitter
// shot on load at the sizes the app uses, and the harness's way in —
// `npm run studio` reads the shots off `window.__studio`.

import '../ui/tokens.css';
import '../ui/screens/loadout.css';
import { CONFIG, PLACES } from '../config.ts';
import { portrait, portraitPlate, standColour } from '../ui/art.ts';
import { el } from '../ui/el.ts';
import { poster } from '../ui/kit/index.ts';
import { createStudio, type StudioRig } from './studio.ts';

declare global {
  interface Window { __studio?: StudioRig }
}

const canvas = document.createElement('canvas');
// hidden: only the drawing buffer is read
canvas.style.display = 'none';
document.body.append(canvas);

const page = el('div', 'st-page',
  el('div', { class: 'st-head t-footnote', text: `the studio · ${CONFIG.studio.size.w}×${CONFIG.studio.size.h} · a row's icon, a tile, a page's hero` }),
);
// the places' posters are shot in the game (`scripts/studio.mjs`), so these
// show the files the last run wrote, on the kit's Poster at a phone's and an SE's size
const card = (k: (typeof PLACES)[number]): HTMLElement => poster({
  art: portrait('places', k),
  eyebrow: k,
  title: CONFIG.scenes[k].name,
  line: CONFIG.scenes[k].rule,
  fact: 'Easy · not yet beaten',
  onTap: () => {},
}).el;
page.append(el('div', 'st-places', ...PLACES.map((k) => el('div', 'st-place',
  el('div', 'st-sitter__name',
    el('div', { class: 't-headline', text: CONFIG.scenes[k].name }),
    el('div', { class: 'st-sitter__id t-footnote', text: `places/${k}` }),
  ),
  el('div', 'st-place__cards', card(k), el('div', 'st-se', card(k))),
))));
// columns, or a page growing only downward outruns a full-page capture
const grid = el('div', 'st-grid');
page.append(grid);
document.body.append(page);

try {
  const studio = createStudio(canvas);
  window.__studio = studio;
  for (const s of studio.list()) {
    const src = studio.shoot(s.id).url;
    const plate = (cls: string): HTMLElement => portraitPlate(src, standColour(s.id), cls);
    grid.append(el('div', 'st-sitter',
      el('div', 'st-sitter__name',
        el('div', { class: 't-headline', text: s.label }),
        el('div', { class: 'st-sitter__id t-footnote', text: `${s.group}/${s.id}` }),
      ),
      el('div', 'st-sitter__sizes',
        plate(''),
        plate('st-mid'),
        plate('ld-portrait--big'),
        el('span', 'st-white', plate('st-mid')),
      ),
    ));
  }
} catch (e) {
  // the harness reads the console; a person reads the page
  console.error(e);
  page.append(el('pre', { class: 'st-err', text: String(e instanceof Error ? e.stack ?? e.message : e) }));
}
