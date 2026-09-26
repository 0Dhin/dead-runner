// Every URL switch the game reads, and whether it shapes the run
// (docs/systems/params-and-dev.md). Most ship, which is harmless only because
// a shaped run is never written down and banks nothing — so each switch says
// whether it shapes as it is read, and `shaped()` is "did any of them fire".
// Takes a query string, not `location`, so it can be tested.

import {
  CONFIG, type BallKind, type BoardLayout, type EncounterDef, type PaddleKind, type SceneKind,
  type SkyVariantKind, type SpecialKind, type RoleKind, type Tier,
} from '../config.ts';
import { clamp } from '../math.ts';

export interface Params {
  /** `?node=3` opens tonight's route at its fourth board (the dev keys drive
   *  the same number through `openAt`) */
  node: number;
  /** `?cal=1` pins one of the three calibration boards at every node
   *  (`CONFIG.run.calibration`); `calBoardOf` merges `place`, `special` and
   *  `layout` onto it */
  cal: number | null;
  /** `?layout=wreck` lays a named layout's hazards, unjittered, onto the
   *  pinned board. Shapes nothing on its own: without `?cal` there is none. */
  layout: BoardLayout | undefined;
  seed: string | null;
  /** `?paddle=blade`, `?ball=frost` open on that row, earned or not;
   *  `?role=keeper` sends someone out in that role with no traits */
  paddle: PaddleKind | null;
  ball: BallKind | null;
  role: RoleKind | null;
  /** `?held` counts every board as held by hand (`?role=relief&held` is a
   *  Relief that drives every board) */
  held: boolean;
  /** `?place=park&tier=hard` plays that campaign, earned or not */
  place: SceneKind | null;
  tier: Tier | null;
  /** `?special=blood` pins a special onto every board; `?sky=blood` casts a
   *  sky (the renderer alone); `?shape=tide` pins an arrangement */
  special: SpecialKind | null;
  sky: SkyVariantKind | null;
  shape: string | null;
  /** `?unlock` opens everything on a profile that stops at `app/save.ts`.
   *  Dev server only, compiled out (`app/unlock.ts`). */
  unlock: boolean;
  /** the reference player drives, and the frame clock boots frozen so a
   *  harness can take control before a tick has run */
  auto: boolean;
  hold: boolean;
  /** `?play` skips the title and opens a board straight away */
  play: boolean;

  // ── and the ones that shape the picture, never the run ──────────────
  /** `?hour=6.5` opens every board at that hour: the renderer's clock, not the
   *  node's own (which `deepest` counts off) */
  hour: number;
  /** `?pitch=42&far=0.74` re-aim the camera (degrees; the far end's scale) */
  pitch: number;
  far: number;
  /** `?quality=phone|wide` pins the tier, outranking the setting */
  quality: string | null;
  /** `?keep` writes a shaped run down anyway (how `scripts/smoke.mjs` proves
   *  a night comes back across a reload) */
  keep: boolean;
  /** `?free` previews the free game (`app/store.ts`). Dev only. A free night
   *  is a real night, so it shapes nothing. */
  free: boolean;

  /** A seed, a pinned board, a depth, an unearned row, an unlocked profile or
   *  a harness's way in? Then, without `?keep`, the run is not written down
   *  and banks nothing. Read live: the dev keys move the node. */
  shaped(): boolean;
  /** …and is it written down at all (`Run.save`)? */
  kept(): boolean;
  /** the dev keys open the night at another depth, itself a shaping switch */
  openAt(i: number): void;
}

/** whether a switch changes the run, or only the picture */
const SHAPES = true;
const SHOWS = false;

export function readParams(search: string, dev = false): Params {
  const q = new URLSearchParams(search);
  /** the shaping switches this URL actually used */
  const fired = new Set<string>();
  const took = (key: string, shapes: boolean, on: boolean): boolean => {
    if (on && shapes) fired.add(key);
    return on;
  };

  // Every read goes through one of these four, each taking `shapes`: that is
  // what makes `shaped()` complete. Read `q` directly and the switch is
  // invisible to it.
  const flag = (key: string, shapes: boolean): boolean => took(key, shapes, q.has(key));
  const text = (key: string, shapes: boolean): string | null =>
    (took(key, shapes, (q.get(key) ?? '') !== '') ? q.get(key) : null);
  const number = (key: string, shapes: boolean): number =>
    (took(key, shapes, q.has(key)) ? Number(q.get(key)) : NaN);
  /** a row of a table by name: an unknown name shapes nothing */
  const row = <K extends string>(table: Record<K, unknown>, key: string): K | null => {
    const v = q.get(key) ?? '';
    return took(key, SHAPES, Object.hasOwn(table, v)) ? v as K : null;
  };

  // the node's default is a value (0), so only a depth past the first shapes;
  // a `let` behind a getter because `openAt` moves it
  let node = Math.max(0, Number(q.get('node') ?? 0) || 0);
  const atNode = (i: number): void => { node = i; if (i > 0) fired.add('node'); };
  atNode(node);

  const cal = flag('cal', SHAPES)
    ? clamp(Number(q.get('cal')) || 0, 0, CONFIG.run.calibration.length - 1)
    : null;
  const keep = flag('keep', SHOWS);

  return {
    get node() { return node; },
    cal,
    // shapes nothing on its own, so read without recording
    layout: CONFIG.board.layouts.find((l) => l.name === q.get('layout')),
    seed: text('seed', SHAPES),
    paddle: row<PaddleKind>(CONFIG.paddles, 'paddle'),
    ball: row<BallKind>(CONFIG.balls, 'ball'),
    role: row<RoleKind>(CONFIG.roles, 'role'),
    held: flag('held', SHAPES),
    place: row<SceneKind>(CONFIG.scenes, 'place'),
    tier: row<Tier>(CONFIG.difficulty, 'tier'),
    special: row<SpecialKind>(CONFIG.specials, 'special'),
    sky: row<SkyVariantKind>(CONFIG.sky.variants, 'sky'),
    shape: text('shape', SHAPES),
    // `dev &&` first: in a deploy build `?unlock` does nothing and must not
    // be recorded as if it had
    unlock: dev && flag('unlock', SHAPES),
    auto: flag('auto', SHAPES),
    hold: flag('hold', SHAPES),
    play: flag('play', SHAPES),
    hour: number('hour', SHOWS),
    pitch: number('pitch', SHOWS),
    far: number('far', SHOWS),
    quality: text('quality', SHOWS),
    keep,
    free: dev && flag('free', SHOWS),
    shaped: () => fired.size > 0,
    kept: () => fired.size === 0 || keep,
    openAt: atNode,
  };
}

/** The pinned calibration board with everything else pinned onto it — kept
 *  out of `readParams`, which must not depend on the generator's rules. */
export function calBoardOf(
  p: Params,
  laneOf: (place: SceneKind) => Partial<EncounterDef>,
  specialOf: (k: SpecialKind) => Partial<EncounterDef>,
): EncounterDef | null {
  if (p.cal === null) return null;
  return {
    ...CONFIG.run.calibration[p.cal],
    ...(p.place ? { scene: p.place, ...laneOf(p.place) } : {}),
    // a pinned board skips the generator, so `?special=` is merged here too
    ...(p.special ? specialOf(p.special) : {}),
    ...(p.layout?.blocks ? { blocks: p.layout.blocks } : {}),
    ...(p.layout?.bars ? { bars: p.layout.bars } : {}),
    ...(p.layout?.gap ? { gap: p.layout.gap } : {}),
    ...(p.layout?.line ? { hazardLine: p.layout.line } : {}),
  };
}
