import type { LaneBlockDef, TripDef, WallGapDef } from './board.ts';
import type { SkyDef } from './sky.ts';
import { ARENA_H, CORRIDOR } from './units.ts';
import type { Range } from './units.ts';

/** The places a board is set in. A new place goes LAST: `campaignSeed`
 *  hashes a place's index, so a row added earlier re-seeds every tuned
 *  level. Display order is `placeOrder`'s, never this list's. */
export type SceneKind = 'street' | 'park' | 'illuminati' | 'carpark';

/** Every prop the set can stand up. The box lists are `render/set/props.ts`. */
export type PropKind =
  | 'kerb' | 'jersey' | 'sandbags' | 'hoarding' | 'car' | 'van' | 'police'
  | 'dash'
  | 'cases' | 'binspill' | 'dumpsterlow'
  | 'window' | 'windowwarm'
  | 'lamp' | 'signal' | 'floodlight'
  | 'bin' | 'dumpster' | 'barricade' | 'cone' | 'hydrant' | 'bench' | 'newsbox'
  | 'rooftop' | 'vent' | 'tank' | 'hatch' | 'skylight'
  // the park: the terrace's edge and what stands beyond it
  | 'railing' | 'balustrade' | 'edging' | 'retaining' | 'steps' | 'rubble' | 'globelamp'
  | 'tree' | 'poplar' | 'treebare' | 'treefar' | 'bush' | 'hedge' | 'bandstand' | 'fountain' | 'flowerbed' | 'tent' | 'cot' | 'noticeboard'
  | 'gate' | 'obelisk' | 'tuft' | 'leaves'
  // the temple: a floor in the void, and what stands on it
  | 'ledge' | 'templeborder' | 'templepaving' | 'templerail' | 'pillarsun' | 'pillarmoon' | 'column' | 'brazier' | 'templedoor'
  // the car park: the deck's bays, its masts and edge, the ramp and what was left on the apron
  | 'parked' | 'trolleybay' | 'planter' | 'mast' | 'parapet' | 'rampwall' | 'exitsign' | 'stairdrum' | 'paystation' | 'boomhouse' | 'trolley';

/** A tilt on a `place` or `repeat`: pitch about x and roll about z, radians,
 *  and/or a random pitch up to `lean` — along the lane, never across it, so
 *  a post cannot lean into the ball's box. Dropped until it touches ground. */
export interface Tilt {
  pitch?: number;
  roll?: number;
  lean?: number;
}

/** How a scene is dressed: rules run in order from the board's `Prng`, so a
 *  board always looks the same. Sim units: x across the lane (0..arena.w), y
 *  up it (0 at the paddle's edge); `from`/`to` default to the whole set. A
 *  `repeat`'s `lights` names the steps that get a real light and `flicker`
 *  the ones that stutter; a `scatter`'s `band` is distance out from the
 *  pavement's inner edge; a `line`'s `kinds[0]` is the fallback where a piece
 *  would stand through something already placed. */
export type DressRule =
  /** `face` is a sim point the prop looks at, its yaw solved; a prop's front is +z */
  | (Tilt & { rule: 'place'; kind: PropKind; x: number; y: number; yaw?: number; face?: [number, number]; paint?: number; light?: boolean; flicker?: boolean })
  | (Range & Tilt & { rule: 'repeat'; kind: PropKind; x: number; every: number; mirror?: boolean; yaw?: number; lights?: number[]; flicker?: number[]; scale?: [number, number] })
  /** the barricade line. `left`/`right` override `kinds` per side; `fallen`
   *  lies in the board's gap; `trip` pieces run along the trip stretch */
  | (Range & { rule: 'line'; kinds: PropKind[]; left?: PropKind[]; right?: PropKind[]; gap: [number, number]; fallen?: { kind: PropKind; roll?: number; x?: number }; trip?: PropKind[] })
  /** trees across the lane's end at `at`, `reach` beyond either kerb — the
   *  park's junction */
  | { rule: 'treeline'; at: number; reach: number; kinds: PropKind[]; every: [number, number]; depth: number; scale?: [number, number] }
  /** `scale` on a `repeat`, `scatter` or `treeline`: a size range per placement */
  | (Range & { rule: 'scatter'; kinds: PropKind[]; count: number; band: [number, number]; paints?: number[]; side?: 'left' | 'right'; scale?: [number, number] })
  /** an anchor placed like a scatter, with satellites at offsets in its own
   *  frame (x across, z along, before its yaw), each with a chance */
  | (Range & { rule: 'cluster'; anchor: PropKind; around: { kind: PropKind; at: [number, number]; yaw?: number; chance?: number }[]; count: number; band: [number, number]; side?: 'left' | 'right' })
  /** low fronts behind the pavement. From this camera a building is mostly
   *  its roof: `roofPaints`, a parapet, and `roof` clutter per square unit.
   *  `base` is where their feet stand, below the road for a city seen from
   *  a deck above it */
  | (Range & { rule: 'facade'; setback: number; depth: number; base?: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[]; roof: PropKind[]; roofDensity: number })
  /** the junction: fronts across the lane at `at`, facing the player, so the
   *  street is never seen ending. No roof clutter: it is a silhouette. */
  | { rule: 'crossing'; at: number; reach: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[] };

/** One procedural ground surface (`render/set/ground.ts`). */
export interface GrainDef {
  /** tile size in arena units */
  period: number;
  /** amplitude of the slow mottling, and of the per-texel grit */
  coarse: number;
  fine: number;
  /** how far the mottling also pulls the hue warm and cool; 0 for none */
  tint?: number;
  /** fraction of texels that are a bright or dark fleck */
  specks: number;
  /** grain stretched along the lane — what makes a road read as driven */
  streak?: number;
  /** grout lines per tile edge (0 for none), and how dark they cut */
  lines?: number;
  lineDepth?: number;
  /** mown stripes along the lane, and how far they step the value */
  stripes?: number;
  stripeDepth?: number;
  /** a checkerboard: squares per tile edge (even, or the seam shows), the
   *  light ones ×1.25 the colour — keep it under the ball's brightness */
  checker?: number;
  checkerDepth?: number;
  /** each checker square a cut stone (veins, cloud, tone, grout), baked;
   *  a vein only darkens the pale stone */
  marble?: { veins: number; sharp: number; warp: number; cloud: number; tone: number; grout: number };
  /** the tile's texels a side where 512 is not enough — a power of two */
  size?: number;
}

/** A place: everything about the picture that is not the game. The arena,
 *  camera, paddle, ball and breach line are the same in every scene. */
export interface SceneDef {
  /** shown on the card when a board opens somewhere new */
  name: string;
  /** the lane's one rule in the player's words, and the place's story */
  rule: string;
  story: string;
  /** the rule itself, as a hazard row merged onto every board here
   *  (`laneOf` in `meta/board.ts`): an open `gap`, a `trip` stretch a body
   *  goes over but the ball rebounds off, and `blocks` that stand in the lane
   *  on every board (a layout's are drawn beside them). `line` is the preview's. */
  lane?: { gap?: WallGapDef; trip?: TripDef; blocks?: LaneBlockDef[]; line: string };
  /** how much horde: `budget` × the threat's, `cap` at once (under the live
   *  pool), and `pace` stretching every arrival (`test/park.test.ts`) */
  horde?: { budget: number; cap: number; pace: number };
  ground: {
    /** the lane's surface and its flanks */
    road: number;
    pavement: number;
    /** the left flank sits `depth` below the road (both with `sides`);
     *  `void` draws no flank at all. Anything asking the ground's height at
     *  an x asks `groundHeightAt`, never `pavementHeight` alone. */
    drop?: { depth: number; sides?: 'left' | 'both'; void?: boolean };
    /** a polished floor: the key's highlight, strength and power; unset is matte */
    polish?: { strength: number; power: number };
    /** the strip between the lane's edge and the pavement, at road height */
    gutter: number;
    /** how far beyond the gutter the pavement runs, and how high it stands */
    pavementWidth: number;
    pavementHeight: number;
    /** the two surfaces' procedural grain */
    roadGrain: GrainDef;
    pavementGrain: GrainDef;
    /** one non-repeating macro layer over the whole street (`roadMacroTexture`) */
    macro: { wash: number; washTint: number; pour: number; tracks: number; gutter: number; cracks: number; crackDepth: number };
  };
  /** the lamps' colour and gain at full (the sky says how far on). `fire`
   *  makes the flickering group breathe like a fire instead of stuttering. */
  lamp: { color: number; gain: number; fire?: boolean };
  /** dark blotches on the ground, and tyre-track darkness (0 for none) */
  stains: { count: number; size: [number, number]; opacity: number; tracks: number };
  /** ambient life, gameplay-blind (`render/set/life.ts`); steam vents are sim x, y */
  life: {
    rats: number; bats: boolean; steam: [number, number][];
    crows: number;
    /** rats that pour down the lane ahead of the horde as its first body walks on */
    rush: number;
  };
  /** scraps skittering up the lane on the wind */
  litter: { count: number; color: number; speed: [number, number] } | null;
  /** low ground mist in the lamps' colour (not `SkyDef.haze`, the distance haze) */
  mist: { count: number; color: number; size: [number, number]; from: number; to: number } | null;
  /** something burning past the frame: never drawn, only its light — a
   *  pool on the road and a glow in the air, so the horde walks out of a glow */
  backlight: { y: number; height: number; color: number; halo: number; pool: { y: number; radius: number } } | null;
  /** a sky of its own in place of `CONFIG.sky.frames`; `rate` 0 pins the hour */
  sky?: { frames: SkyDef[]; rate: number };
  /** stars on a shell round the set (`render.stars`); the backdrop hides
   *  while they show, so the place's `haze` must be black (a test holds it) */
  stars?: boolean;
  /** the void's furniture past the edges (`render/beyond.ts`) */
  beyond?: boolean;
  dress: DressRule[];
}

/** The places, one row each, dressed from the board's seed. Nothing here may
 *  sit near a zombie's skin or the game colours: the horde and the ball stay
 *  the brightest things in the frame. See docs/systems/render-set.md. */
export const SCENES: Record<SceneKind, SceneDef> = {
  street: {
    name: 'Halloway Street',
    rule: 'The baseline. No tricks in the road — just the horde and the line.',
    story: 'An evacuation corridor, cordoned down the lane. What fled is nosed at you; the checkpoint on the apron is the last line, and your shield is what is left of it.',
    // real asphalt albedo: the road is lit, so it cannot be pre-darkened
    ground: {
      road: 0x4c4f58,
      pavement: 0x4a4b51,
      gutter: 1.1,
      pavementWidth: 3.5,
      pavementHeight: 0.13,
      // grit only: washes and hue live in `macro`, or they fight at two scales
      roadGrain: { period: 2.4, coarse: 0.09, fine: 0.16, specks: 0.03, tint: 0.04, streak: 0.09 },
      macro: { wash: 0.12, washTint: 0.14, pour: 0.055, tracks: 0.1, gutter: 0.18, cracks: 5, crackDepth: 0.17 },
      pavementGrain: { period: 1.2, coarse: 0.12, fine: 0.06, specks: 0.004, lines: 2, lineDepth: 0.35, tint: 0.06 },
    },
    // sodium: the night sky is cold and every warm thing is a lamp
    lamp: { color: 0xffa040, gain: 1.0 },
    // tracks are in the road macro; decals would double-darken them
    stains: { count: 14, size: [1.0, 2.4], opacity: 0.55, tracks: 0 },
    life: { rats: 5, bats: true, steam: [[-0.55, 8.0], [9.55, 19.5]], crows: 5, rush: 22 },
    litter: { count: 14, color: 0x8f8a7a, speed: [0.35, 0.9] },
    mist: { count: 9, color: 0x6a5238, size: [4, 8], from: ARENA_H - 8, to: ARENA_H + 8 },
    // behind the junction, so only its skirt reaches the frame and the far
    // roofline cuts it; the road's pool is separate and short of the road's
    // end. A bigger radius or a nearer centre blows out the top of the frame.
    backlight: { y: ARENA_H + CORRIDOR + 14, height: 10, color: 0x8f3f14, halo: 14, pool: { y: ARENA_H + 6, radius: 7 } },
    // an evacuation corridor, the checkpoint on the apron its last line. The
    // road stays plain: anything on it that reads as a thing is clutter.
    dress: [
      // the pavement's edge, laid stone by stone so the kerb has joints
      { rule: 'repeat', kind: 'kerb', x: -0.85, every: 1 },
      { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
      { rule: 'repeat', kind: 'dash', x: 4.5, every: 3 },
      // two windows still lit on the fronts: a screen's blue, and a kitchen
      { rule: 'place', kind: 'window', x: -4.62, y: 8.6, flicker: true },
      { rule: 'place', kind: 'window', x: 13.62, y: 18.2, yaw: Math.PI, flicker: true },
      { rule: 'place', kind: 'windowwarm', x: -4.62, y: 21.4 },
      // the checkpoint on the apron, and a floodlight aimed up the street
      { rule: 'place', kind: 'sandbags', x: 1.3, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'sandbags', x: 3.1, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'sandbags', x: 5.9, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'sandbags', x: 7.7, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'floodlight', x: 6.9, y: -2.7, yaw: 0.25 },
      // the lamps, all real, the corridor one stuttering. Before the line,
      // so no car stands through a post.
      { rule: 'repeat', kind: 'lamp', x: -0.9, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5], flicker: [3], lean: 0.05 },
      // a dead signal blinking amber where the bodies appear
      { rule: 'place', kind: 'signal', x: -0.9, y: ARENA_H - 0.4 },
      // the barricade — what the ball hits
      { rule: 'line', kinds: ['jersey', 'jersey', 'jersey', 'sandbags', 'hoarding', 'car', 'jersey', 'sandbags', 'van'], gap: [0, 0.12] },
      {
        rule: 'facade', setback: 4.6, depth: 8, width: [2.6, 5.5], height: [3.2, 6.5],
        paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.14,
        roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30, 0x302c2a], roof: ['rooftop', 'vent', 'vent', 'tank', 'hatch', 'skylight'], roofDensity: 0.09,
      },
      // the junction, a roofline against the backlight in the haze
      {
        rule: 'crossing', at: ARENA_H + CORRIDOR, reach: 16, depth: 9, width: [3.5, 8], height: [6, 15],
        paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.12, roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30],
      },
      { rule: 'scatter', kinds: ['police'], count: 1, band: [1.0, 2.4], from: -1, to: 12 },
      { rule: 'scatter', kinds: ['car', 'van'], count: 2, band: [1.0, 2.4] },
      // what is found together, then the rest loose
      { rule: 'cluster', anchor: 'dumpster', around: [{ kind: 'bin', at: [1.25, 0.15] }, { kind: 'bin', at: [-1.2, -0.1], chance: 0.6 }], count: 2, band: [0.6, 2.2] },
      { rule: 'cluster', anchor: 'bench', around: [{ kind: 'newsbox', at: [1.35, 0], chance: 0.8 }, { kind: 'bin', at: [-1.3, 0.1] }], count: 2, band: [0.4, 2.4] },
      { rule: 'cluster', anchor: 'barricade', around: [{ kind: 'cone', at: [1.0, 0.7] }, { kind: 'cone', at: [-0.9, 0.5] }, { kind: 'cone', at: [0.2, -1.1], chance: 0.7 }], count: 2, band: [0.3, 2.4] },
      { rule: 'scatter', kinds: ['dumpster'], count: 1, band: [0.6, 2.4] },
      { rule: 'scatter', kinds: ['bin', 'newsbox'], count: 3, band: [0.3, 2.6] },
      { rule: 'scatter', kinds: ['cone', 'barricade', 'hydrant', 'bench'], count: 5, band: [0.3, 2.6] },
    ],
  },
  // The park: a promenade on a raised terrace — railings right, a balustrade
  // left over a sunken garden with steps where it is broken; the muster point.
  park: {
    name: 'The Park',
    rule: 'The terrace drops on the left. A ball down the steps costs the rally, not a life; a body shoved into the edging goes over.',
    story: 'The muster point. Everyone was told to gather on the lawn; the tents on the apron are what they left. The horde came in across the field, and it is still coming.',
    // the ball is lost only down the short stair by the shield, and costs
    // the rally, not a life (`Sim.loseBall`); the edging above rebounds the
    // ball and trips a shoved body. Measured; `test/park.test.ts` holds it.
    lane: {
      gap: { wall: 'left', from: 3.6, to: 5.2, open: true },
      trip: { from: 5.2, to: 20 },
      line: 'The terrace drops on the left. The steps by the shield take the ball, not a life; the edging above takes anything shoved into it.',
    },
    // a budget is a claim about work (the horde's hp counts); the Dawn must
    // still stream past the live pool (`test/park.test.ts`). Past a pace of
    // about 2.6 the horde dribbles in one at a time and Easy loses levels.
    horde: { budget: 1.3, cap: 80, pace: 2.6 },
    ground: {
      // a tarmac path, grass flanks, the left one the garden below
      road: 0x4c4b4e,
      pavement: 0x3d4a2e,
      gutter: 1.1,
      // lawn out to what the widest frame sees; a portrait phone sees x −3 to 12
      pavementWidth: 22,
      pavementHeight: 0.08,
      drop: { depth: 0.9 },
      // walked, not driven: no streak, more grit (gravel in the tarmac)
      roadGrain: { period: 1.6, coarse: 0.08, fine: 0.2, specks: 0.05, tint: 0.03, streak: 0 },
      macro: { wash: 0.1, washTint: 0.1, pour: 0.04, tracks: 0, gutter: 0.1, cracks: 4, crackDepth: 0.14 },
      // grass: a big soft mottle, a strong warm/cool pull, the mower's stripes
      pavementGrain: { period: 2.0, coarse: 0.18, fine: 0.14, specks: 0.03, tint: 0.16, stripes: 2, stripeDepth: 0.18 },
    },
    // mercury globes, cold green-white against the street's sodium and the fire
    lamp: { color: 0xcfe9c4, gain: 0.85 },
    stains: { count: 6, size: [1.0, 2.0], opacity: 0.4, tracks: 0 },
    life: { rats: 2, bats: true, steam: [], crows: 4, rush: 18 },
    // leaves on the wind, not scraps
    litter: { count: 22, color: 0x7a5828, speed: [0.25, 0.7] },
    mist: { count: 10, color: 0x4a5a48, size: [4, 8], from: ARENA_H - 8, to: ARENA_H + 8 },
    // the city burning beyond the treeline, wider than the street's fire
    backlight: { y: ARENA_H + CORRIDOR + 14, height: 11, color: 0x9a3a12, halo: 18, pool: { y: ARENA_H + 6, radius: 8 } },
    dress: [
      // the path's kerb right; left, the retaining wall the lower lawn meets
      { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
      { rule: 'repeat', kind: 'retaining', x: -1.35, every: 2 },
      // the line: railings right, balustrade left, the steps in the gap
      { rule: 'line', kinds: ['railing'], left: ['balustrade'], right: ['railing'], gap: [0, 0.05], fallen: { kind: 'steps', x: -0.55 }, trip: ['edging'] },
      { rule: 'repeat', kind: 'globelamp', x: -0.7, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5], flicker: [4], lean: 0.03 },
      // the muster point, at the apron's foot so nothing stands above the loss line
      { rule: 'place', kind: 'tent', x: 1.5, y: -2.45, yaw: 0.15 },
      { rule: 'place', kind: 'tent', x: 7.4, y: -2.5, yaw: -0.1 },
      { rule: 'place', kind: 'floodlight', x: 4.6, y: -2.9, yaw: 0.1 },
      { rule: 'place', kind: 'cot', x: 4.1, y: -1.7, yaw: 1.4 },
      { rule: 'place', kind: 'cot', x: 5.9, y: -1.8, yaw: -1.2 },
      { rule: 'place', kind: 'barricade', x: 2.7, y: -2.3, yaw: 1.5 },
      { rule: 'place', kind: 'noticeboard', x: 10.7, y: 0.6, yaw: -0.4 },
      // leaves drifted against the path's edges
      { rule: 'repeat', kind: 'leaves', x: 0.9, from: 1, to: ARENA_H + 8, every: 3.7, mirror: true, yaw: 0.4 },
      // the right lawn: oaks spaced so the path shows between them (closer is a
      // wall); no crown may reach over the lane (`test/park.test.ts`)
      { rule: 'repeat', kind: 'tree', x: 13.0, from: 4, to: ARENA_H + 1, every: 9, lean: 0.04, scale: [0.85, 1.1] },
      { rule: 'repeat', kind: 'hedge', x: 13.6, from: -3, to: 11, every: 4 },
      { rule: 'place', kind: 'obelisk', x: 15.2, y: 21, yaw: 0.2 },
      { rule: 'scatter', kinds: ['poplar', 'tree'], count: 2, band: [5.6, 8.6], from: -3, to: ARENA_H + 3, side: 'right', scale: [0.8, 1.2] },
      // the outer lawn, x 19 to 32, a wide window's: thin, ending at a wood
      { rule: 'repeat', kind: 'tree', x: 23.5, from: 0, to: ARENA_H + 6, every: 11, lean: 0.05, scale: [0.9, 1.25] },
      { rule: 'scatter', kinds: ['tree', 'poplar', 'treebare'], count: 3, band: [10, 19], from: -4, to: ARENA_H + 8, side: 'right', scale: [0.85, 1.25] },
      { rule: 'scatter', kinds: ['bush'], count: 5, band: [9.5, 19.5], from: -4, to: ARENA_H + 8, side: 'right', scale: [0.8, 1.3] },
      { rule: 'repeat', kind: 'hedge', x: 29.6, from: -8, to: ARENA_H + 10, every: 4 },
      { rule: 'repeat', kind: 'treefar', x: 31.6, from: -9, to: ARENA_H + 12, every: 3.4, lean: 0.05, scale: [1.0, 1.4] },
      // bushes at the stand's edge
      { rule: 'scatter', kinds: ['bush'], count: 3, band: [4.4, 8.6], from: 4, to: ARENA_H + 4, side: 'right', scale: [0.8, 1.3] },
      // benches evenly along the path, facing it
      { rule: 'repeat', kind: 'bench', x: 11.4, from: 5, to: ARENA_H, every: 7.5, yaw: -Math.PI / 2 },
      { rule: 'scatter', kinds: ['bin'], count: 2, band: [0.5, 2.2], from: 0, to: ARENA_H + 2, side: 'right' },
      // tufts in clumps and a few loose: uniform scatter reads as a golf course
      { rule: 'cluster', anchor: 'tuft', around: [{ kind: 'tuft', at: [0.32, 0.12], chance: 0.9 }, { kind: 'tuft', at: [-0.26, 0.3], chance: 0.85 }, { kind: 'tuft', at: [0.1, -0.34], chance: 0.8 }, { kind: 'tuft', at: [-0.3, -0.18], chance: 0.6 }], count: 9, band: [0.3, 8.6], from: -3, to: ARENA_H + 6 },
      { rule: 'scatter', kinds: ['tuft'], count: 8, band: [0.3, 8.6], from: -3, to: ARENA_H + 6 },
      // …and thinner across the outer lawns, both sides
      { rule: 'cluster', anchor: 'tuft', around: [{ kind: 'tuft', at: [0.32, 0.12], chance: 0.9 }, { kind: 'tuft', at: [-0.26, 0.3], chance: 0.8 }, { kind: 'tuft', at: [0.1, -0.34], chance: 0.7 }], count: 6, band: [9, 20], from: -6, to: ARENA_H + 10 },
      { rule: 'scatter', kinds: ['tuft'], count: 6, band: [9, 20], from: -6, to: ARENA_H + 10 },
      // the sunken garden, where the fallen land. No thin uprights (a stick
      // from here), and nothing that reads as something else.
      { rule: 'place', kind: 'bandstand', x: -5.6, y: 13.5, yaw: 0.3 },
      { rule: 'place', kind: 'fountain', x: -4.8, y: 24.5 },
      // the garden's benches face the bandstand and the fountain; placed
      // before the scatters so the beds and trees keep off them
      { rule: 'place', kind: 'bench', x: -3.4, y: 11.6, face: [-5.6, 13.5] },
      { rule: 'place', kind: 'bench', x: -8.0, y: 11.4, face: [-5.6, 13.5] },
      { rule: 'place', kind: 'bench', x: -2.9, y: 23.2, face: [-4.8, 24.5] },
      { rule: 'scatter', kinds: ['flowerbed'], count: 4, band: [2.0, 7.5], from: 9, to: ARENA_H + 6, side: 'left' },
      { rule: 'scatter', kinds: ['treebare', 'tree', 'treebare'], count: 5, band: [4, 8.4], from: -3, to: ARENA_H + 4, side: 'left', scale: [0.8, 1.15] },
      { rule: 'scatter', kinds: ['bush'], count: 3, band: [2.4, 8], from: 0, to: ARENA_H + 4, side: 'left', scale: [0.7, 1.1] },
      { rule: 'scatter', kinds: ['bin'], count: 2, band: [1.8, 6], from: 9, to: ARENA_H + 4, side: 'left' },
      // the garden's far side, x −10 to −23, mirroring the right lawn's edge
      { rule: 'scatter', kinds: ['treebare', 'tree', 'treebare', 'poplar'], count: 4, band: [10, 19], from: -4, to: ARENA_H + 8, side: 'left', scale: [0.85, 1.2] },
      { rule: 'scatter', kinds: ['flowerbed'], count: 2, band: [10, 18], from: 2, to: ARENA_H + 6, side: 'left' },
      { rule: 'scatter', kinds: ['bush'], count: 4, band: [9.5, 19.5], from: -4, to: ARENA_H + 8, side: 'left', scale: [0.8, 1.3] },
      { rule: 'repeat', kind: 'hedge', x: -20.6, from: -8, to: ARENA_H + 10, every: 4 },
      { rule: 'repeat', kind: 'treefar', x: -22.6, from: -9, to: ARENA_H + 12, every: 3.4, lean: 0.05, scale: [1.0, 1.4] },
      // the field: the gate, a stand of trees, and the wood the park ends at
      { rule: 'place', kind: 'gate', x: 4.5, y: ARENA_H + CORRIDOR - 3.5 },
      { rule: 'scatter', kinds: ['tree', 'treefar', 'poplar'], count: 5, band: [3, 8.5], from: ARENA_H + 4, to: ARENA_H + CORRIDOR - 2, scale: [1.0, 1.35] },
      { rule: 'scatter', kinds: ['tree', 'treefar', 'poplar'], count: 4, band: [9, 20], from: ARENA_H + 2, to: ARENA_H + CORRIDOR - 2, scale: [1.0, 1.35] },
      { rule: 'treeline', at: ARENA_H + CORRIDOR - 1, reach: 27, kinds: ['treefar', 'treefar', 'poplar'], every: [2.2, 3.4], depth: 3, scale: [0.9, 1.3] },
    ],
  },
  // The temple (the player's "Last Lodge"; `illuminati` is the code's word):
  // a checkered floor adrift in the void, the siege's place. A phone never
  // sees its sky, so space comes from the edges; the light squares stay bone,
  // never white, so the ball is still the brightest thing on the floor.
  illuminati: {
    name: 'The Last Lodge',
    rule: 'A floor in the void. The balustrade keeps the ball; a body shoved against it goes over the edge.',
    story: 'A lodge adrift among the stars, and the horde comes through its door. Bring light to the floor and hold it for as long as you can — the waves never stop.',
    lane: {
      trip: { from: 0.5, to: ARENA_H, wall: 'both' },
      line: 'The edge is the void on both sides. The balustrade keeps the ball; a body shoved against it goes over.',
    },
    ground: {
      // bone: the light squares are this ×1.25, the dark a quarter of it
      road: 0x6e6a60,
      pavement: 0x000000,
      gutter: 1.1,
      pavementWidth: 18,
      pavementHeight: 0,
      drop: { depth: 6, sides: 'both', void: true },
      polish: { strength: 0.07, power: 220 },
      // eight stones a side, 128 texels each
      roadGrain: {
        period: 8, coarse: 0.02, fine: 0.025, specks: 0.002, tint: 0.02, checker: 8, checkerDepth: 0.74, size: 1024,
        marble: { veins: 0.9, sharp: 12, warp: 0.6, cloud: 0.09, tone: 0.06, grout: 0.018 },
      },
      // no history on a temple floor
      macro: { wash: 0.04, washTint: 0.03, pour: 0, tracks: 0, gutter: 0, cracks: 0, crackDepth: 0 },
      pavementGrain: { period: 1, coarse: 0, fine: 0, specks: 0 },
    },
    // brazier gold: the warm light against a cold sky
    lamp: { color: 0xffb860, gain: 0.85, fire: true },
    stains: { count: 0, size: [1, 1], opacity: 0, tracks: 0 },
    life: { rats: 0, bats: false, steam: [], crows: 0, rush: 0 },
    litter: null,
    // cold motes over the floor, the whole way
    mist: { count: 8, color: 0x3a3c66, size: [3.5, 6], from: -2, to: ARENA_H + 6 },
    backlight: null,
    sky: {
      rate: 0,
      frames: [
        {
          hour: 0,
          // high: short sharp shadows, since a low key on an open platform rakes nothing
          key: { color: 0xc8d2ff, intensity: 2.6, elevation: 58, azimuth: 345 },
          fill: { sky: 0x2a2d52, ground: 0x08080e, intensity: 0.5 },
          fog: 0x020208,
          haze: 0x000000,
          fogSpan: 0.9,
          shade: 0.3,
          lamps: 1,
          mist: 0x1c1e3a,
          shadow: 0x0a0b20,
          bodies: { tint: 0xdde2ff, gain: 1.25 },
          shadowStrength: 0.86, shadowSoft: 0.045,
        },
      ],
    },
    stars: true,
    beyond: true,
    dress: [
      // the platform's lip, both sides, past the balustrade: half over the void
      { rule: 'repeat', kind: 'ledge', x: -1.35, every: 1 },
      { rule: 'repeat', kind: 'ledge', x: 10.35, every: 1 },
      // the margin inside the balustrade, the apron to the door
      { rule: 'repeat', kind: 'templeborder', x: 0.2, every: 1, from: -3, to: ARENA_H + CORRIDOR - 3 },
      { rule: 'repeat', kind: 'templeborder', x: 8.8, every: 1, yaw: Math.PI, from: -3, to: ARENA_H + CORRIDOR - 3 },
      // the paved walk over the gutter, where the torchères stand
      { rule: 'repeat', kind: 'templepaving', x: -0.81, every: 1 },
      { rule: 'repeat', kind: 'templepaving', x: 9.81, every: 1 },
      // Boaz and Jachin at the porch, sun left and moon right, both real
      // lights — on the platform: past the gutter they drop into the void
      { rule: 'place', kind: 'pillarsun', x: -0.75, y: ARENA_H + 1.6, light: true },
      { rule: 'place', kind: 'pillarmoon', x: 9.75, y: ARENA_H + 1.6, yaw: Math.PI, light: true },
      // torchères along the balustrade, all real; any nearer the lane a
      // bowl stands through the rail and the line skips a piece
      { rule: 'repeat', kind: 'brazier', x: -0.95, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5] },
      // the line: the balustrade both sides, unbroken
      { rule: 'line', kinds: ['templerail'], gap: [0, 0.02] },
      // the colonnade the corridor runs through, receding into the murk
      { rule: 'repeat', kind: 'column', x: -0.75, from: ARENA_H + 4.0, to: ARENA_H + CORRIDOR - 3.0, every: 2.9 },
      { rule: 'repeat', kind: 'column', x: 9.75, from: ARENA_H + 4.0, to: ARENA_H + CORRIDOR - 3.0, every: 2.9 },
      // the door the horde comes through; only a wide screen sees this far
      { rule: 'place', kind: 'templedoor', x: 4.5, y: ARENA_H + CORRIDOR - 2 },
    ],
  },
  // The Car Park: the top deck of a multi-storey, the aisle the lane and the
  // bays either side of it. Cars nosed in to the aisle are what the ball
  // hits; the deck runs to a parapet with the city below it; the horde comes
  // up the ramp at the far end. Two lamp masts stand in the aisle — the
  // place's rule (`lane.blocks`). No ceiling: this camera sits above one.
  carpark: {
    name: 'The Car Park',
    rule: 'Two lamp masts stand in the lane. A straight shot up either side comes back off one.',
    story: 'The top deck. Everyone who drove up here left on foot, and the cordon that held the ramp did not hold. They come up out of the dark below, and the ones in front still carry the shields.',
    lane: {
      // the collars are the circles; the poles are real lights over the lane
      blocks: [
        { x: 2.2, y: 10.5, r: 0.5, prop: 'mast' },
        { x: 6.8, y: 15.5, r: 0.5, prop: 'mast' },
      ],
      line: 'Two lamp masts stand in the lane: a straight shot up either side comes back off one.',
    },
    // measured on `npm run levels`: at a pace of 1.7 the frosted Nest cost
    // the reference two lives on Easy (docs/measurements/levels-bands.md)
    horde: { budget: 1.1, cap: 60, pace: 2.0 },
    ground: {
      // a concrete deck, paler than asphalt, cut by its expansion joints; the
      // bays and the walkway are the same slab
      road: 0x5b5d61,
      pavement: 0x585a5e,
      gutter: 1.1,
      // the bays and the walkway out to the parapet
      pavementWidth: 6.4,
      pavementHeight: 0,
      roadGrain: { period: 4, coarse: 0.07, fine: 0.14, specks: 0.02, tint: 0.03, streak: 0.04, lines: 1, lineDepth: 0.22 },
      macro: { wash: 0.1, washTint: 0.1, pour: 0.03, tracks: 0.22, gutter: 0.06, cracks: 3, crackDepth: 0.12 },
      pavementGrain: { period: 4, coarse: 0.07, fine: 0.12, specks: 0.02, tint: 0.03, lines: 1, lineDepth: 0.22 },
    },
    // LED: cold white, against the sodium of the street below
    lamp: { color: 0xd8e4ff, gain: 0.9 },
    // oil, and the tyre arcs of a deck driven every day
    stains: { count: 18, size: [0.6, 1.6], opacity: 0.5, tracks: 0.3 },
    life: { rats: 2, bats: true, steam: [], crows: 5, rush: 20 },
    // receipts and bags, quick on an open deck
    litter: { count: 16, color: 0xb8b4a6, speed: [0.45, 1.1] },
    mist: { count: 5, color: 0x3a4250, size: [4, 7], from: ARENA_H - 6, to: ARENA_H + 8 },
    // the level below's light up the ramp: cold, so the horde walks out of a
    // glow that is not a fire
    backlight: { y: ARENA_H + CORRIDOR + 6, height: 4, color: 0x5a6a8a, halo: 9, pool: { y: ARENA_H + 8, radius: 6 } },
    dress: [
      { rule: 'repeat', kind: 'dash', x: 4.5, every: 3 },
      // the line: cars nosed in to the aisle, a trolley bay and a planter where a bay stands empty
      { rule: 'line', kinds: ['parked', 'parked', 'parked', 'parked', 'trolleybay', 'parked', 'parked', 'planter'], gap: [0, 0.06] },
      // the walkway's masts behind the bays, real and cold, one stuttering;
      // the two in the lane are the board's own (`lane.blocks`)
      { rule: 'repeat', kind: 'mast', x: -5.4, from: 3, every: 7.5, mirror: true, lights: [0, 1, 2, 3, 4], flicker: [3] },
      // the parapet at the deck's edge; past it, nothing but the city
      { rule: 'repeat', kind: 'parapet', x: -6.4, every: 2, from: -4, to: ARENA_H + CORRIDOR - 6 },
      { rule: 'repeat', kind: 'parapet', x: 15.4, every: 2, from: -4, to: ARENA_H + CORRIDOR - 6 },
      // the way in, on the apron: the pay station, the barrier up, a trolley or two left
      { rule: 'place', kind: 'paystation', x: -0.7, y: -1.5, yaw: 0.3, light: true },
      { rule: 'place', kind: 'boomhouse', x: 9.75, y: -1.3, yaw: -0.2 },
      { rule: 'place', kind: 'trolley', x: 1.4, y: -2.3, yaw: 1.1 },
      { rule: 'place', kind: 'trolley', x: 7.7, y: -2.7, yaw: -0.7 },
      // the ramp the horde comes up: its walls flank the mouth, the stair drum beside it
      { rule: 'place', kind: 'rampwall', x: -0.9, y: ARENA_H + CORRIDOR - 5 },
      { rule: 'place', kind: 'rampwall', x: 9.9, y: ARENA_H + CORRIDOR - 5, yaw: Math.PI },
      { rule: 'place', kind: 'exitsign', x: 9.55, y: ARENA_H + CORRIDOR - 8.5, yaw: Math.PI },
      { rule: 'place', kind: 'stairdrum', x: -4.9, y: ARENA_H + CORRIDOR - 2.5 },
      // loose, on the walkway and in the bays' far ends
      { rule: 'scatter', kinds: ['trolley', 'cone'], count: 3, band: [3.6, 4.4], from: 1, to: ARENA_H },
      { rule: 'scatter', kinds: ['bin', 'cone'], count: 3, band: [3.8, 4.4], from: 0, to: ARENA_H + 6 },
      // the city, four storeys down: towers past the parapet whose roofs reach
      // about the deck, lit here and there
      {
        rule: 'facade', setback: 9, depth: 9, base: -12, width: [4, 8], height: [7, 17],
        paints: [0x2b2a30, 0x26292f, 0x2e2b28, 0x22262b, 0x302a2c], litChance: 0.14,
        roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30, 0x302c2a], roof: ['rooftop', 'vent', 'tank', 'hatch'], roofDensity: 0.08,
      },
      // …and across the far end, beyond the ramp, the roofline the deck looks out over
      {
        rule: 'crossing', at: ARENA_H + CORRIDOR + 5, reach: 22, depth: 9, width: [4, 9], height: [4, 12],
        paints: [0x2b2a30, 0x26292f, 0x2e2b28, 0x22262b, 0x302a2c], litChance: 0.1, roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30],
      },
    ],
  },
};

/** The set's presentation numbers, the same wherever a board is played. */
/** A set box's edges (`PropDef.finish`, `PropBox.finish`): rounded off `rel`
 *  of its thinnest side, at most `max` units, so a thin board keeps a crisp
 *  edge and a roof's still reads from this camera; its faces shaded flat
 *  (`surface` 0), round as cloth (1) or as a clump of leaves (2), the way a
 *  body's are (`render/shapebox.ts`). A clump rounded off its box is drawn
 *  `grow` times its box, which is still its footprint, so the dresser lays
 *  out the same set. */
export type FinishKind = 'hard' | 'stone' | 'metal' | 'soft' | 'bark' | 'leaf' | 'flat';
export interface FinishDef {
  rel: number;
  max: number;
  surface: 0 | 1 | 2;
  grow?: number;
}
const FINISHES: Record<FinishKind, FinishDef> = {
  // wood, plastic, painted panels: the default
  hard: { rel: 0.14, max: 0.08, surface: 0 },
  // masonry, concrete, marble: a chamfer wide enough to catch the moon
  stone: { rel: 0.16, max: 0.2, surface: 0 },
  metal: { rel: 0.12, max: 0.035, surface: 0 },
  // sandbags, canvas, tyres, a car's body, a clipped hedge
  soft: { rel: 0.32, max: 0.22, surface: 1 },
  bark: { rel: 0.35, max: 0.2, surface: 1 },
  // a crown's clump: as round as a box goes
  leaf: { rel: 0.45, max: 0.8, surface: 2, grow: 1.3 },
  // road markings, glass, a paper notice
  flat: { rel: 0, max: 0, surface: 0 },
};

export const SET = {
  /** a painted light pool's brightness (a glow with no real light) */
  poolGain: 0.5,
  /** the ground mist, kept under the bodies that walk in it */
  mistGain: 0.16,
  /** the halo at a light's source; under the pool, since it is what would bloom */
  haloGain: 0.34,
  /** what a lamp's lens shows while its light is out: a dead bulb, not a hole */
  lensOff: 0.08,
  /** a real lamp at full, over the scene's `lamp.gain` (`set/light.ts`);
   *  `ground` and `things` differ because a road takes the light square */
  lamp: {
    /** absolute, in the key's units: a lamp is brighter than predawn. It
     *  shines through a Lambert divide by π, which is why it is not 1. */
    ground: 3.0,
    things: 0.7,
    /** A pool is a skirt and a core, which is what stops it reading as paint.
     *  The skirt is `(1 − d/reach)^skirt`, a peak with no level ground, stepped
     *  by `render.groundLight`; the core is a smooth gaussian of `radius`, the
     *  sodium pulled `mix` of the way to `hot` — never toward white, which on
     *  a blue-grey road reads as bleach; `gain` is the core against the skirt
     *  and `things` its weight on a thing in the pool. `flatten` fades the
     *  road's grain under full light, or a lit patch reads as a stain. */
    skirt: 1.5,
    core: { radius: 0.8, gain: 1.3, hot: 0xffcf66, mix: 0.7, things: 0.6 },
    flatten: 0.75,
    /** the lightmap's texels per unit, sharp enough to keep a kerb's edge */
    texelsPerUnit: 8,
  },
  /** a sky-coloured rim on every face edge-on to the camera: gain, falloff power */
  rim: { gain: 0.45, power: 3 },
  /** how much of a ball's light the set takes (`Scenery.glow`), against a
   *  body's 1 — at 1 a flat barricade face out-lit the body in front of it */
  glow: 0.8,
  /** everything cel-lit darkens toward the shadow hue over its last `h`
   *  units above the road, `k` of the way at the ground: painted occlusion */
  grounding: { k: 0.32, h: 0.5 },
  /** A leaf box is lit by its crown's normal (`cel.ts`), so a crown is one
   *  volume: `blend` of the way; `lot`/`hue` per-box paint jitter (a wide hue
   *  reads as crates); `sway` units of lean at the top, at `swayHz`. */
  foliage: { blend: 0.9, lot: 0.13, hue: 0.05, sway: 0.08, swayHz: 1.4 },
  finish: FINISHES,
  /** how far a soft (1) and a clump (2) face lean to the rounded thing inside it */
  round: { soft: 0.5, clump: 0.85 },
  /** sides on a round prop's cylinder (`PropBox.round`) */
  roundSides: 16,
  /** the ambient life's motion; none may borrow a drop's (spin, stillness, heartbeat) */
  life: {
    /** the rat: size, color, dash speed u/s, dash length, wait s, wobble */
    rats: {
      size: [0.13, 0.09, 0.3], color: 0x1d1c20,
      /** the nose, the one part not the coat's colour */
      snout: 0x9c7d76,
      speed: [2.4, 3.4], run: [2.5, 6.5], wait: [1.5, 7], wobble: 0.09,
      /** a ball's glow this close bolts it — read from the light, never the sim */
      fear: 2.4,
    },
    /** a loose handful crossing the far lane between long silences */
    bats: { wing: [0.38, 0.02, 0.13], color: 0x0e0e13, count: [3, 5], height: [5.2, 7.0], speed: [5.5, 8], every: [24, 46], band: [12, 24], flap: 21 },
    /** the grates: two quads a vent rising `rise` units; a ball within `stir`
     *  gouts `boost` × the gain, settling at `settle` a second */
    steam: { size: [0.7, 1.5], rise: 1.7, speed: [0.3, 0.42], gain: 0.1, drift: 0.55, stir: 1.4, boost: 3, settle: 1.1 },
    /** crows on the barricade's far half: a ball's light within `fear` or a
     *  wall struck within `startle` puts one up (`speed`, `climb`, gone in
     *  `gone` s), back to a perch after `back` s over `land` */
    crows: {
      body: [0.13, 0.11, 0.3], head: [0.09, 0.09, 0.1], wing: [0.34, 0.02, 0.14], color: 0x121216,
      fear: 1.7, startle: 2.6, speed: [4.5, 6.5], climb: [2.5, 4.5], gone: 2.2, back: [14, 32], land: 1.8, flap: 16,
      band: [9, 24],
    },
    /** a rat put out of a dumpster or a bin: a dash to the nearer gutter */
    flee: { speed: [3.4, 4.6] },
    /** the rush ahead of the horde: let out over `over` s from `from` up the
     *  lane, `kerb` in from the lane's edge (on the asphalt, where the lamps
     *  reach), and down the kerbs in bursts of `run` s at `speed` u/s between
     *  freezes of `freeze` s, `turn` rad/s; `cross` of them cut to the other
     *  kerb below `crossAt`; each dives under something at `exit` down the
     *  lane, but `past` of them run on past the shield. `big` over the
     *  pavement's rat and a warmer coat, so the phone sees them on the
     *  asphalt without their reading as anything but rats */
    rush: { over: 5, from: [24.5, 27], kerb: [0.15, 0.95], speed: [4.2, 6.2], run: [0.45, 1.2], freeze: [0.08, 0.3], cross: 0.3, crossAt: [8, 18], exit: [2.5, 9], past: 0.25, turn: 6, weave: 0.1, big: 1.4, color: 0x6a5a4e },
  },
  /** how much of a painted fire survives daylight */
  fireByDay: 0.3,
  /** a real fire's flame (`PropGlow.mode: 'fire'`) from the set's own sprite
   *  pool and the `vfx.fire` rows, `scatter` about the source, `lift` above */
  torch: { rate: 13, sparkEvery: 5, smokeEvery: 9, scatter: 0.14, lift: -0.06 },
  /** the sprite shadow every standing thing throws (`shadowAt`) */
  shadow: {
    /** how dark one is where it meets its caster */
    opacity: 0.8,
    /** distance at which a lamp's pull on a shadow is half */
    lampFalloff: 5,
    /** the longest one may get per unit of caster height, and a ceiling over
     *  that. Scale by the caster, never a flat cap alone, or a brute throws a
     *  runner's shadow (`test/dress.test.ts` holds both). */
    maxPerHeight: 3.2,
    maxLength: 7,
    /** …nor shorter than this, so everything keeps a mark under it */
    minLength: 0.45,
    /** how much wider than its caster a shadow spreads */
    spread: 0.16,
    /** how far `SkyDef.lamps` must move before the props' sprites are rethrown */
    rethrow: 0.02,
  },
  /** a dying sodium lamp: dropouts and dips rolled at this rate, with these chances */
  flickerHz: 24,
  flickerDrop: 0.1,
  flickerDip: 0.16,
  /** a dead signal's flash: this period, on for this fraction of it */
  blinkPeriod: 1.4,
  blinkDuty: 0.4,
  /** how far a fire wanders below full; the wander's shape is `scenery.ts`'s */
  fireDepth: 0.26,
};
