// The eye field: the start menu's background, and the only real art in the
// shell. A crowd receding into fog, made of about 24 pairs of eyes — 48
// circles, 9 blurred bodies, 2 lamp pools. Static geometry, animated by
// transform alone, so it costs a phone nothing.
//
// SEEDED BY THE DATE (`meta/daily.ts`): everyone opens the app to the same
// crowd, and its density is the night's own. The menu is a preview of the
// run, not decoration.
//
// The rules, from the spec panel in Figma:
//  · DEPTH is three layers. Far eyes are 2 px dots with one soft shadow and
//    no body — too far to resolve — and they are what make the murk feel deep
//    rather than decorated. Near ones are three times the size, carry two
//    shadows and a body, and one gets a pale pupil so it reads hot.
//  · ONE PAIR IS CLOSED — a slit instead of two dots. That single detail is
//    what makes every other pair read as an eye.
//  · ONE RED ONLY (`--eye`, the game's own eye colour). The pupil is a
//    highlight, never a second hue: amber belongs to the lamps and the UI.
//  · A body is LIGHTER than the void behind it, which is what fog actually
//    does to a silhouette.
//  · It has to move or it is wallpaper — but never in step, because one
//    shared sine is the tell.

import { Prng } from '../../sim/prng.ts';
import { el } from '../el.ts';
import './murk.css';

/** the frame every v3 band was measured in */
const H = 852;

interface Layer {
  /** how many pairs */
  pairs: [number, number];
  /** eye diameter in px */
  eye: [number, number];
  /** the band it stands in, in the 852-tall reference frame */
  band: [number, number];
  /** a blurred body behind it: width in px, and its opacity */
  body: { w: [number, number]; alpha: [number, number] } | null;
  /** how far it drifts, and how long after the layer behind it it fades up */
  drift: number;
  enter: number;
}

// Counted off the Figma frames rather than off the spec panel, because the
// frames are what was drawn: S1 is 24 pairs over y 60–335 with nine bodies,
// S2 is 18 over y 30–185 with three, and NONE of S2's are the big near ones.
// Two fields, two rows — a thinner crowd is not a scaled copy of a full one,
// it is a crowd standing further off.
const FIELDS: Record<'full' | 'thin', Layer[]> = {
  full: [
    { pairs: [14, 15], eye: [1.8, 2.1], band: [60, 150], body: null, drift: 2, enter: 0 },
    { pairs: [5, 6], eye: [2.6, 3.2], band: [165, 270], body: { w: [30, 36], alpha: [0.30, 0.40] }, drift: 2.6, enter: 220 },
    { pairs: [3, 3], eye: [4.6, 5.8], band: [285, 335], body: { w: [54, 62], alpha: [0.58, 0.65] }, drift: 3, enter: 440 },
  ],
  // the thin field reaches further DOWN than the Figma frame's does, because
  // ours carries less copy than that frame: the murk has to fade INTO the
  // title, and a band of dead black between the two reads as a gap, not depth
  thin: [
    { pairs: [15, 15], eye: [1.8, 2.1], band: [40, 165], body: null, drift: 2, enter: 0 },
    { pairs: [3, 3], eye: [2.2, 2.4], band: [200, 250], body: { w: [24, 28], alpha: [0.22, 0.30] }, drift: 2.4, enter: 220 },
  ],
};

export interface MurkOpts {
  seed: number;
  /** Night one: the horde is further off and nothing has noticed you yet —
   *  far dots, three half-seen bodies, no hot pupils. The narrative doing the
   *  work, and it keeps the screen legible while it carries the most text it
   *  will ever carry. */
  thin?: boolean;
}

export function murk(o: MurkOpts): HTMLElement {
  const rng = new Prng(o.seed);
  const pct = (px: number): string => `${((px / H) * 100).toFixed(2)}%`;
  const field = el('div', 'murk__field');
  const layers = FIELDS[o.thin ? 'thin' : 'full'];

  // the closed pair is one of the bodied ones, picked by the seed
  const bodied = layers.filter((L) => L.body);
  const bodyPairs = bodied.reduce((n, L) => n + L.pairs[0], 0);
  const shutAt = Math.floor(rng.range(0, bodyPairs));
  let seen = 0;
  // the pale pupil goes on the biggest eye, which is decided as we go
  let hottest: HTMLElement | null = null;
  let hottestSize = 0;

  for (const L of layers) {
    const n = Math.round(rng.range(L.pairs[0], L.pairs[1] + 1));
    for (let i = 0; i < n; i++) {
      const e = rng.range(L.eye[0], L.eye[1]);
      const shut = L.body !== null && seen++ === shutAt;
      const eyes = el('div', 'murk__eyes',
        el('i', `murk__eye${shut ? ' murk__eye--shut' : ''}`),
        el('i', `murk__eye${shut ? ' murk__eye--shut' : ''}`),
      );
      const pair = el('div', {
        class: `murk__pair${L.body ? '' : ' murk__pair--far'}`,
        style: [
          `--x:${rng.range(4, 96).toFixed(1)}%`,
          `--y:${pct(rng.range(L.band[0], L.band[1]))}`,
          `--e:${e.toFixed(2)}px`,
          `--dx:${(L.drift * rng.range(0.6, 1)).toFixed(1)}px`,
          // 6–14 s each, and a negative delay so no two start together:
          // a field that begins in step never stops looking in step
          `--dur:${rng.range(6, 14).toFixed(1)}s`,
          `--delay:${(-rng.range(0, 14)).toFixed(1)}s`,
          `--blink:${(-rng.range(0, 8)).toFixed(1)}s`,
          `--tilt:${rng.range(-1, 1).toFixed(2)}deg`,
          `--in:${L.enter}ms`,
        ].join(';'),
      }, el('div', 'murk__drift', L.body ? body(rng, L.body) : null, eyes));
      field.append(pair);
      if (!shut && e > hottestSize) { hottestSize = e; hottest = eyes; }
    }
  }
  // "a 42 %-size pale pupil on the largest so it reads hot rather than white".
  // Night one has none: nothing has noticed you yet.
  if (hottest && !o.thin) for (const eye of hottest.children) eye.classList.add('murk__eye--hot');

  return el('div', 'murk',
    el('div', 'murk__air'),
    // two pools bleeding in from off frame, which is what ties the screen to
    // Halloway Street rather than to a black panel
    el('div', 'murk__lamp murk__lamp--a'),
    el('div', 'murk__lamp murk__lamp--b'),
    field,
    el('div', 'murk__scrim'),
  );
}

function body(rng: Prng, def: NonNullable<Layer['body']>): HTMLElement {
  const w = rng.range(def.w[0], def.w[1]);
  const a = rng.range(def.alpha[0], def.alpha[1]);
  return el('div', {
    class: 'murk__body',
    style: `--bw:${w.toFixed(1)}px;--bo:${a.toFixed(2)};--bb:${rng.range(4, 8).toFixed(1)}px`,
  }, el('span', 'murk__head'), el('span', 'murk__shoulders'));
}
