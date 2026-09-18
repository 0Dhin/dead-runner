// The studio's page (`studio.html`) — dev only.
//
// It is the contact sheet AND the harness's way in: every sitter is
// photographed on load and laid out at the three sizes the app uses a portrait
// at, over the collection's own card, so the picture can be judged where it
// will actually be seen. `npm run studio` reads the same shots back off
// `window.__studio` and writes them into `src/ui/art/`.

import '../ui/tokens.css';
import '../ui/screens/loadout.css';
import { CONFIG } from '../config.ts';
import { portraitPlate, standColour } from '../ui/art.ts';
import { el } from '../ui/el.ts';
import { createStudio, type StudioRig } from './studio.ts';

declare global {
  interface Window { __studio?: StudioRig }
}

const canvas = document.createElement('canvas');
// in the document but not in the layout: what is read back is the drawing
// buffer, which does not care whether anyone can see it
canvas.style.display = 'none';
document.body.append(canvas);

const page = el('div', 'st-page',
  el('div', { class: 'st-head t-footnote', text: `the studio · ${CONFIG.studio.size.w}×${CONFIG.studio.size.h} · a row's icon, a tile, a page's hero` }),
);
// the sitters in columns: the sheet grows with the table, and a page that
// grows only downward eventually outruns a full-page capture (studio.html)
const grid = el('div', 'st-grid');
page.append(grid);
document.body.append(page);

try {
  const studio = createStudio(canvas);
  window.__studio = studio;
  for (const s of studio.list()) {
    const src = studio.shoot(s.id).url;
    // the app's own plate around the shot that was just taken, at the sizes
    // the app uses it at — the point of the sheet is to judge the picture
    // where it will be seen, not at 384 × 512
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
  // loud, and on the page: the harness reads console errors, and a person
  // reading the sheet should not have to open a console to see what broke
  console.error(e);
  page.append(el('pre', { class: 'st-err', text: String(e instanceof Error ? e.stack ?? e.message : e) }));
}
