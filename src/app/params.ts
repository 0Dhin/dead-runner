// EVERY URL SWITCH THE GAME READS, AND WHETHER IT SHAPES THE RUN.
//
// These are dev and harness switches. Most of them ship — they are read
// unconditionally, and a shaped run is never written down, so they are
// harmless — but ONE of them being missed is not: until 2026-09-18 `?node=6`
// on the live site plus one cleared board was a dawn, and a dawn opens the
// next difficulty, the next place, three contracts and every `deepest` feat.
//
// THE LIST IS NOT RESTATED, IT IS RECORDED (2026-09-20). `shaped()` used to
// be a hand-written fifteen-term `||` sitting a hundred lines below the
// parsing, so adding a switch meant remembering to add it twice and the
// only thing catching a miss was noticing. Now each switch says whether it
// shapes AS IT IS READ, and `shaped()` is the answer to "did any of them
// fire". A switch that is never read cannot be forgotten here, because
// there is nowhere else to say it.
//
// It takes the query string rather than reading `location` so it can be
// tested (`test/params.test.ts`), which the hand-written version could not
// be: it lived in `main.ts`, which boots a renderer on import.

import {
  CONFIG, type BallKind, type BoardLayout, type EncounterDef, type PaddleKind, type SceneKind,
  type SkyVariantKind, type SpecialKind, type SurvivorKind, type Tier,
} from '../config.ts';
import { clamp } from '../math.ts';

export interface Params {
  /** `?node=3` opens tonight's route at its fourth board — the dev keys
   *  drive the same number through `openAt`. The run still starts on a full
   *  sheet of lives. */
  node: number;
  /** `?cal=1` pins one of the three calibration boards at every node, so the
   *  screenshot harness photographs the same board it always has, whatever
   *  the night generates (`CONFIG.run.calibration`). `calBoardOf` is what
   *  turns it into a board, with `place`, `special` and `layout` merged on. */
  cal: number | null;
  /** `?layout=wreck` lays a named layout's hazards onto the PINNED board,
   *  verbatim and unjittered, so the shots harness photographs the same
   *  hazards it always has. It shapes nothing ON ITS OWN: without `?cal`
   *  there is no pinned board to lay them on, and `?cal` shapes already. */
  layout: BoardLayout | undefined;
  seed: string | null;
  /** `?paddle=blade`, `?ball=frost`, `?survivor=keeper` open every night on
   *  that row whether or not it is earned — the shots harness photographs
   *  each row this way. */
  paddle: PaddleKind | null;
  ball: BallKind | null;
  survivor: SurvivorKind | null;
  /** `?held` counts every board as one held by hand, so
   *  `?survivor=relief&held` is a Relief that holds every board — how the
   *  harnesses watch it drive. */
  held: boolean;
  /** `?place=park&tier=hard` PLAYS THAT CAMPAIGN whether or not it is
   *  earned — the real thing since 2026-09-18, not a dressing switch: a
   *  place and a difficulty are what a night IS (docs/systems/night-and-board.md). */
  place: SceneKind | null;
  tier: Tier | null;
  /** `?special=blood` pins a special onto every board; `?sky=blood` casts a
   *  named sky over every board without one — the first is the game's own
   *  row, the second is the renderer alone. `?shape=tide` pins an
   *  arrangement. The caller pins them; this only reads them. */
  special: SpecialKind | null;
  sky: SkyVariantKind | null;
  shape: string | null;
  /** `?unlock` OPENS EVERYTHING, on a profile that stops at `app/save.ts`.
   *  The switch every other one is not: the rest shape the RUN and none of
   *  them touches what you OWN, so half the app could only be reached by
   *  playing for it. Dev server only, and compiled out for real
   *  (`app/unlock.ts`). */
  unlock: boolean;
  /** the reference player drives, and the frame clock boots frozen so a
   *  harness can take control before a single tick has run */
  auto: boolean;
  hold: boolean;
  /** `?play` skips the title and opens a board straight away */
  play: boolean;

  // ── and the ones that shape the PICTURE, never the run ──────────────
  /** `?hour=6.5` opens every board at that hour instead of its own, so a
   *  place can be looked at in any light without editing the table. It is
   *  the RENDERER's clock: a node's own hour, which `deepest` is counted
   *  off, is untouched. */
  hour: number;
  /** `?pitch=42&far=0.74` re-aim the camera — the pitch in degrees, the
   *  convergence as the far end's scale. The dev keys move the same two. */
  pitch: number;
  far: number;
  /** `?quality=phone|wide` pins the tier, outranking the setting */
  quality: string | null;
  /** `?keep` writes a shaped run down anyway, which is how the real-time
   *  harness proves a night comes back across a reload */
  keep: boolean;
  /** `?free` PREVIEWS THE FREE GAME (2026-09-22): the store adapter
   *  answers free for the session (`app/store.ts`), so the gates shut and
   *  the locked screens draw. Dev server only. It shapes NOTHING about the
   *  run — a free night is a real night, banked like any other — which is
   *  why it is read as a picture switch rather than a run one. */
  free: boolean;

  /** Is this run SHAPED — a seed, a pinned board, a depth, an unearned row,
   *  an unlocked profile, or a harness's way in? Then, without `?keep`, it
   *  is not written down, not read back, and IT BANKS NOTHING: no scrap, no
   *  stats, nothing unlocked (`bankNight`). Read LIVE, because the dev keys
   *  move the node. */
  shaped(): boolean;
  /** …and is it written down at all (`Run.save`)? A real night always is;
   *  a shaped one only with `?keep`. */
  kept(): boolean;
  /** the dev keys open the night at another depth (`app/dev.ts`), and a
   *  depth past the first is itself a shaping switch */
  openAt(i: number): void;
}

/** whether a switch changes the RUN, or only the PICTURE. Every read below
 *  says which, and that is the whole of the bookkeeping. */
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

  // EVERY read below goes through one of these four, and every one of them
  // takes `shapes` — that is what makes `shaped()` complete rather than a
  // list somebody has to remember to update. Reach for `q` directly and the
  // switch becomes invisible to it.
  const flag = (key: string, shapes: boolean): boolean => took(key, shapes, q.has(key));
  const text = (key: string, shapes: boolean): string | null =>
    (took(key, shapes, (q.get(key) ?? '') !== '') ? q.get(key) : null);
  const number = (key: string, shapes: boolean): number =>
    (took(key, shapes, q.has(key)) ? Number(q.get(key)) : NaN);
  /** a row of a table by name — an unknown name is no switch at all, which
   *  is why this shapes only when the name actually lands */
  const row = <K extends string>(table: Record<K, unknown>, key: string): K | null => {
    const v = q.get(key) ?? '';
    return took(key, SHAPES, Object.hasOwn(table, v)) ? v as K : null;
  };

  // the node is the one switch whose DEFAULT is a value: every night starts
  // at 0, so only a depth past the first is a switch at all — and the dev
  // keys move it later (`openAt`), which is why it is a `let` read through a
  // getter rather than a field two things could disagree about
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
    // `?layout` shapes nothing on its own (see the field's doc), so it is
    // read without recording
    layout: CONFIG.board.layouts.find((l) => l.name === q.get('layout')),
    seed: text('seed', SHAPES),
    paddle: row<PaddleKind>(CONFIG.paddles, 'paddle'),
    ball: row<BallKind>(CONFIG.balls, 'ball'),
    survivor: row<SurvivorKind>(CONFIG.survivors, 'survivor'),
    held: flag('held', SHAPES),
    place: row<SceneKind>(CONFIG.scenes, 'place'),
    tier: row<Tier>(CONFIG.difficulty, 'tier'),
    special: row<SpecialKind>(CONFIG.specials, 'special'),
    sky: row<SkyVariantKind>(CONFIG.sky.variants, 'sky'),
    shape: text('shape', SHAPES),
    // `dev &&` FIRST: in a deploy build `app/unlock.ts` is tree-shaken, so
    // `?unlock` does nothing there and must not be recorded as if it had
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

/** The pinned calibration board, with everything else pinned onto it. Kept
 *  out of `readParams` because it needs the board generator's own rules, and
 *  reading a query string must not depend on those. */
export function calBoardOf(
  p: Params,
  laneOf: (place: SceneKind) => Partial<EncounterDef>,
  specialOf: (k: SpecialKind) => Partial<EncounterDef>,
): EncounterDef | null {
  if (p.cal === null) return null;
  return {
    ...CONFIG.run.calibration[p.cal],
    ...(p.place ? { scene: p.place, ...laneOf(p.place) } : {}),
    // a PINNED board never passes through the generator, so `?special=` has
    // to be merged here as well as pinned there — `specialOf` is the one
    // mapping both use (2026-09-18)
    ...(p.special ? specialOf(p.special) : {}),
    ...(p.layout?.blocks ? { blocks: p.layout.blocks } : {}),
    ...(p.layout?.bars ? { bars: p.layout.bars } : {}),
    ...(p.layout?.gap ? { gap: p.layout.gap } : {}),
    ...(p.layout?.line ? { hazardLine: p.layout.line } : {}),
  };
}
