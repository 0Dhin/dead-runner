// The eye field: the start menu's background (docs/screens/title.md). A crowd
// receding into fog, nothing but pairs of red eyes and the blurred bodies
// behind the nearer ones. Seeded by the date, so everyone sees today's crowd.
// Animated by `translate`, `scale`, `opacity` and one `filter`, so it never
// lays the page out again.
//
//  · Depth is layers; horizon eyes are specks with no body.
//  · One pair is closed: that one detail makes every other pair read as eyes.
//  · One red only (`--eye`); the pale pupil is a highlight, never a hue.
//  · A body is lighter than the void behind it, as fog makes it.
//  · Nothing moves in step: one shared sine is the tell.
//  · It fills the room above the title (`--foot`); the eyes follow the hand
//    (`--px`, `--py`, one write a frame), each layer closes in while you
//    wait, a lamp flickers, and Play makes them notice (`notice`).
// Reduced motion keeps the field and drops all of it but the fade-in.

import { Prng } from '../../sim/prng.ts';
import { el } from '../el.ts';
import './murk.css';

type LayerName = 'horizon' | 'far' | 'mid' | 'near';

interface Layer {
  name: LayerName;
  /** pairs per 393 px of width, and the most at any width */
  per: number;
  cap: number;
  /** eye diameter in px */
  eye: [number, number];
  /** the band it stands in, as a fraction of the ROOM above the title */
  band: [number, number];
  /** a blurred body behind it: width in px, and its opacity */
  body: { w: [number, number]; alpha: [number, number] } | null;
  /** how far it drifts, and how long after the layer behind it it fades up */
  drift: number;
  enter: number;
  /** how far a pair turns toward the hand, in px at the full width away */
  gaze: number;
}

// a thinner crowd is a crowd standing further off, not a scaled copy
const FIELDS: Record<'full' | 'thin', Layer[]> = {
  full: [
    { name: 'horizon', per: 16, cap: 44, eye: [1.3, 1.7], band: [0.06, 0.3], body: null, drift: 1.5, enter: 0, gaze: 0 },
    { name: 'far', per: 10, cap: 26, eye: [1.9, 2.4], band: [0.2, 0.5], body: { w: [14, 18], alpha: [0.16, 0.24] }, drift: 2, enter: 160, gaze: 2 },
    { name: 'mid', per: 6, cap: 16, eye: [3, 3.8], band: [0.44, 0.72], body: { w: [30, 38], alpha: [0.3, 0.4] }, drift: 2.6, enter: 320, gaze: 6 },
    { name: 'near', per: 3.5, cap: 8, eye: [5.4, 7], band: [0.72, 0.95], body: { w: [56, 66], alpha: [0.5, 0.6] }, drift: 3, enter: 480, gaze: 10 },
  ],
  // night one: further off, no near layer, no hot pupil
  thin: [
    { name: 'horizon', per: 16, cap: 44, eye: [1.3, 1.7], band: [0.04, 0.34], body: null, drift: 1.5, enter: 0, gaze: 0 },
    { name: 'far', per: 8, cap: 20, eye: [1.9, 2.3], band: [0.26, 0.56], body: { w: [14, 18], alpha: [0.14, 0.2] }, drift: 2, enter: 160, gaze: 1.5 },
    { name: 'mid', per: 3, cap: 8, eye: [2.6, 3.1], band: [0.54, 0.72], body: { w: [26, 30], alpha: [0.22, 0.3] }, drift: 2.4, enter: 320, gaze: 3 },
  ],
};

/** where the eyes look with no hand on the screen: down at the line */
const REST = { x: 0.5, y: 1.1 };
/** …and how long a finger's last touch is looked at before they settle back */
const LINGER = 2600;

export interface MurkOpts {
  seed: number;
  /** night one: the thin field (above) */
  thin?: boolean;
  /** the screen's width, for how many pairs a layer holds */
  width?: number;
}

export interface Murk {
  el: HTMLElement;
  /** they notice: every eye flares and the crowd lunges, once */
  notice(): void;
  /** let go of the window: the screen is leaving */
  stop(): void;
}

export function murk(o: MurkOpts): Murk {
  const rng = new Prng(o.seed);
  const wide = Math.max(1, (o.width ?? 393) / 393);
  const field = el('div', 'murk__field');
  const layers = FIELDS[o.thin ? 'thin' : 'full'];

  // the closed pair is one of the bodied ones, picked by the seed
  const counts = layers.map((L) => Math.min(L.cap, Math.round(L.per * wide * rng.range(0.9, 1.1))));
  const bodyPairs = layers.reduce((n, L, i) => n + (L.body ? counts[i] : 0), 0);
  const shutAt = Math.floor(rng.range(0, bodyPairs));
  let seen = 0;
  // the pale pupil goes on the biggest eye, which is decided as we go
  let hottest: HTMLElement | null = null;
  let hottestSize = 0;

  layers.forEach((L, li) => {
    const layer = el('div', `murk__layer murk__layer--${L.name}`);
    for (let i = 0; i < counts[li]; i++) {
      const e = rng.range(L.eye[0], L.eye[1]);
      const shut = L.body !== null && seen++ === shutAt;
      const eyes = el('div', 'murk__eyes',
        el('i', `murk__eye${shut ? ' murk__eye--shut' : ''}`),
        el('i', `murk__eye${shut ? ' murk__eye--shut' : ''}`),
      );
      const x = rng.range(0.04, 0.96);
      const y = rng.range(L.band[0], L.band[1]);
      layer.append(el('div', {
        class: `murk__pair${L.body ? '' : ' murk__pair--far'}`,
        style: [
          `--xn:${x.toFixed(3)}`,
          `--yn:${y.toFixed(3)}`,
          `--e:${e.toFixed(2)}px`,
          `--gz:${L.gaze}`,
          `--dx:${(L.drift * rng.range(0.6, 1)).toFixed(1)}px`,
          // 6–14 s each, a negative delay so no two start together
          `--dur:${rng.range(6, 14).toFixed(1)}s`,
          `--delay:${(-rng.range(0, 14)).toFixed(1)}s`,
          `--blink:${(-rng.range(0, 8)).toFixed(1)}s`,
          `--tilt:${rng.range(-1, 1).toFixed(2)}deg`,
          `--in:${L.enter}ms`,
        ].join(';'),
      }, el('div', 'murk__drift', L.body ? body(rng, L.body) : null, eyes)));
      if (!shut && e > hottestSize) { hottestSize = e; hottest = eyes; }
    }
    field.append(layer);
  });
  // the hot pupil on the largest eye; night one has none
  if (hottest && !o.thin) for (const eye of (hottest as HTMLElement).children) eye.classList.add('murk__eye--hot');

  const root = el('div', 'murk',
    el('div', 'murk__air'),
    // two lamps bleeding in from off frame; the flicker is theirs
    el('div', 'murk__lamp murk__lamp--a'),
    el('div', 'murk__lamp murk__lamp--b'),
    el('div', 'murk__flash'),
    field,
    el('div', 'murk__scrim'),
  );

  // ── the gaze ─────────────────────────────────────────────────────────────
  // one write a frame to two custom properties; every pair works out its own
  // turn in CSS from where it stands (`--xn`, `--yn`)
  let want = { ...REST };
  let frame = 0;
  let settle = 0;
  const write = (): void => {
    frame = 0;
    field.style.setProperty('--px', want.x.toFixed(3));
    field.style.setProperty('--py', want.y.toFixed(3));
  };
  const look = (x: number, y: number): void => {
    const r = root.getBoundingClientRect();
    if (r.width === 0) return;
    want = { x: (x - r.left) / r.width, y: (y - r.top) / r.height };
    if (!frame) frame = requestAnimationFrame(write);
  };
  const rest = (): void => {
    want = { ...REST };
    if (!frame) frame = requestAnimationFrame(write);
  };
  const onMove = (e: PointerEvent): void => {
    look(e.clientX, e.clientY);
    // a finger lifts and is gone; a mouse stays where it is
    if (e.pointerType !== 'mouse') {
      clearTimeout(settle);
      settle = window.setTimeout(rest, LINGER);
    }
  };
  const onLeave = (): void => rest();
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  write();

  return {
    el: root,
    notice() { root.classList.add('is-noticed'); },
    stop() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    },
  };
}

function body(rng: Prng, def: NonNullable<Layer['body']>): HTMLElement {
  const w = rng.range(def.w[0], def.w[1]);
  const a = rng.range(def.alpha[0], def.alpha[1]);
  return el('div', {
    class: 'murk__body',
    style: `--bw:${w.toFixed(1)}px;--bo:${a.toFixed(2)};--bb:${rng.range(4, 8).toFixed(1)}px`,
  }, el('span', 'murk__head'), el('span', 'murk__shoulders'));
}
