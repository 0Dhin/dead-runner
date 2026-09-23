// The studio's page (`studio.html`) — dev only.
//
// It is the contact sheet AND the harness's way in: every sitter is
// photographed on load and laid out at the three sizes the app uses a portrait
// at, over the collection's own card, so the picture can be judged where it
// will actually be seen. `npm run studio` reads the same shots back off
// `window.__studio` and writes them into `src/ui/art/`.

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
// in the document but not in the layout: what is read back is the drawing
// buffer, which does not care whether anyone can see it
canvas.style.display = 'none';
document.body.append(canvas);

const page = el('div', 'st-page',
  el('div', { class: 'st-head t-footnote', text: `the studio · ${CONFIG.studio.size.w}×${CONFIG.studio.size.h} · a row's icon, a tile, a page's hero` }),
);
// THE PLACES' POSTERS first (2026-09-23): shot in the game rather than
// here (`scripts/studio.mjs`), and read back off the files, so the sheet
// shows what the last run wrote — on the kit's own Poster, with the words
// Tonight puts over them, at a phone's card and at an SE's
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
