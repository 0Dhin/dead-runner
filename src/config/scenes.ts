import type { TripDef, WallGapDef } from './board.ts';
import type { SkyDef } from './sky.ts';
import { ARENA_H, CORRIDOR } from './units.ts';
import type { Range } from './units.ts';

/** The places a board is set in. `scenes` grows a row per place. THE
 *  TEMPLE IS LAST (2026-09-22) and stays last: `campaignSeed` hashes a
 *  place's INDEX, so a row added before the Street would re-seed every
 *  level the Street and the Park were tuned on. Where a place is shown
 *  first is `placeOrder`'s (the free places lead), never this list's. */
export type SceneKind = 'street' | 'park' | 'illuminati';

/** Every prop the set can stand up. The box lists are `render/set/props.ts`. */
export type PropKind =
  | 'kerb' | 'jersey' | 'sandbags' | 'hoarding' | 'car' | 'van' | 'police'
  | 'dash'
  | 'cases' | 'binspill' | 'dumpsterlow'
  | 'window' | 'windowwarm'
  | 'lamp' | 'signal' | 'floodlight'
  | 'bin' | 'dumpster' | 'barricade' | 'cone' | 'hydrant' | 'bench' | 'newsbox'
  | 'rooftop' | 'vent' | 'tank' | 'hatch' | 'skylight'
  // THE PARK (2026-09-18): the terrace's edge and what stands beyond it
  | 'railing' | 'balustrade' | 'edging' | 'retaining' | 'steps' | 'rubble' | 'globelamp'
  | 'tree' | 'poplar' | 'treebare' | 'treefar' | 'bush' | 'hedge' | 'bandstand' | 'fountain' | 'flowerbed' | 'tent' | 'cot' | 'noticeboard'
  | 'gate' | 'obelisk' | 'tuft' | 'leaves'
  // THE TEMPLE (2026-09-22): a floor in the void, and what stands on it
  | 'ledge' | 'templeborder' | 'templepaving' | 'templerail' | 'pillarsun' | 'pillarmoon' | 'column' | 'brazier' | 'templedoor';

/**
 * How a scene is DRESSED: a short list of rules the dresser runs in order,
 * from a `Prng` seeded by the encounter, so a board always looks the same and
 * two boards in one place never look identical. Positions are sim units:
 * x across the lane (0..arena.w), y up it (0 at the paddle's edge). Every
 * rule that runs UP the lane takes `from`/`to`; omitted, they are the whole
 * set, from the apron below the paddle to the end of the corridor, so a rule
 * that means "all of it" cannot fall out of step with `render.corridor`.
 *
 *  place    one prop, exactly there — the authored landmarks
 *  repeat   a prop every `every` units up the lane; `mirror` flips it to the
 *           far side on alternate steps, `lights` names the steps that get a
 *           REAL light — a caster slot: baked into the lightmap, lit onto
 *           things and aimed into shadows (`set/light.ts`), never a GPU one,
 *           `flicker` the ones that stutter
 *  line     THE BARRICADE: pieces laid end to end along the lane's edge, both
 *           sides, each flush to the line so the ball visibly meets it.
 *           `kinds[0]` is the fallback where a piece would stand through
 *           something already placed
 *  scatter  `count` of a kind on the pavement bands either side (`band` is
 *           distance out from the pavement's inner edge), rejection placed so
 *           nothing overlaps, `paints` a palette the prop's paint slot is
 *           drawn from (else the prop's own)
 *  facade   a run of low building fronts behind the pavement, segment widths
 *           and heights drawn from ranges, some windows lit
 */
/** A TILT, on a `place` or `repeat`: pitch about the prop's x and roll about
 *  its z, radians, and/or a random PITCH up to `lean` either way — along the
 *  lane, never across it, so a post beside the lane cannot lean into the
 *  ball's box. A tilted thing is dropped until its lowest corner touches
 *  the ground. */
export interface Tilt {
  pitch?: number;
  roll?: number;
  lean?: number;
}

export type DressRule =
  /** …and `face` (2026-09-18) says what a placed prop LOOKS AT, as a sim
   *  point, instead of the yaw that would point it there: a bench that is
   *  meant to face the bandstand says so, and the angle is solved rather
   *  than hand-written and unreadable. A prop's front is its +z. */
  | (Tilt & { rule: 'place'; kind: PropKind; x: number; y: number; yaw?: number; face?: [number, number]; paint?: number; light?: boolean; flicker?: boolean })
  | (Range & Tilt & { rule: 'repeat'; kind: PropKind; x: number; every: number; mirror?: boolean; yaw?: number; lights?: number[]; flicker?: number[]; scale?: [number, number] })
  /** THE BARRICADE LINE. `kinds` is drawn from for both sides unless a side
   *  names its own (`left`, `right` — the Park's railing on one side and
   *  balustrade on the other); `fallen` is what lies in the BOARD's gap,
   *  where the line lays nothing: the street's toppled jersey, the park's
   *  flight of steps. Placed at the lane's edge, centred on the span. */
  | (Range & { rule: 'line'; kinds: PropKind[]; left?: PropKind[]; right?: PropKind[]; gap: [number, number]; fallen?: { kind: PropKind; roll?: number; x?: number }; trip?: PropKind[] })
  /** THE TREELINE: the Park's junction — trees across the lane's end at
   *  `at`, from `reach` beyond either kerb, one every `every` units with
   *  some depth to the row, so the promenade ends in a wood rather than in
   *  mid-air. Silhouettes in the haze, like the street's fronts. */
  | { rule: 'treeline'; at: number; reach: number; kinds: PropKind[]; every: [number, number]; depth: number; scale?: [number, number] }
  /** …`scale` (2026-09-18) on a `repeat`, `scatter` or `treeline`: each
   *  placement at its own size in that range — a stand of trees is not
   *  one tree stamped, and a matrix scale is free */
  | (Range & { rule: 'scatter'; kinds: PropKind[]; count: number; band: [number, number]; paints?: number[]; side?: 'left' | 'right'; scale?: [number, number] })
  /** an ANCHOR placed like a scatter, with SATELLITES at offsets in its own
   *  frame (x across, z along, before its yaw), each with a chance of being
   *  there — bins beside a dumpster, cones round a sawhorse: things that
   *  are found together, so the pavement reads as used, not sprinkled */
  | (Range & { rule: 'cluster'; anchor: PropKind; around: { kind: PropKind; at: [number, number]; yaw?: number; chance?: number }[]; count: number; band: [number, number]; side?: 'left' | 'right' })
  /** low fronts behind the pavement. Under this camera a building is its
   *  ROOF, so a facade is mostly its roof: a surface of its own colour
   *  (`roofPaints`) with a parapet, and clutter from `roof` at `roofDensity`
   *  pieces per square unit */
  | (Range & { rule: 'facade'; setback: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[]; roof: PropKind[]; roofDensity: number })
  /** THE JUNCTION: fronts ACROSS the lane at `at`, facing the player, from
   *  `reach` beyond either kerb — the street ends at a cross street rather
   *  than in mid-air. Blocks side by side of `width`, `depth` deep and
   *  `height` tall, windows on the face toward the player, a parapet and a
   *  roof. No roof clutter: it stands in the haze and is a silhouette. */
  | { rule: 'crossing'; at: number; reach: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[] };

/** One procedural ground surface: how big a tile is on the ground, and how
 *  much variation is in it. */
export interface GrainDef {
  /** tile size in arena units */
  period: number;
  /** amplitude of the slow mottling, and of the per-texel grit */
  coarse: number;
  fine: number;
  /** how far the slow mottling also pulls the HUE warm and cool — the
   *  painter's trick that keeps a flat surface from reading as one flat
   *  grey. 0 for none. */
  tint?: number;
  /** fraction of texels that are a bright or dark fleck */
  specks: number;
  /** amplitude of grain STRETCHED along the lane — wear polish and tar
   *  drag, the directional term that makes a surface read as driven.
   *  0/absent for none (pavement is walked, not driven). */
  streak?: number;
  /** grout lines per tile edge (0 for none), and how dark they cut */
  lines?: number;
  lineDepth?: number;
  /** MOWN STRIPES across the tile (along the lane), and how far they step
   *  the value up and down — a park lawn's cue, 0 for none */
  stripes?: number;
  stripeDepth?: number;
  /** A CHECKERBOARD (2026-09-22, the temple's mosaic pavement): this many
   *  squares along each edge of the tile — EVEN, or the tile's seam shows
   *  — the light ones lifted as far as a texel goes (×1.25 over the
   *  surface's colour), the dark ones cut by `checkerDepth`. So the
   *  surface colour is the LIGHT square's, near enough, and the ball test
   *  is what sets it: a white floor out-shouts the ball. */
  checker?: number;
  checkerDepth?: number;
  /** MARBLE (2026-09-22, the temple): each checker square a cut stone of
   *  its own — VEINS from warped noise running a way of the stone's own
   *  (`veins` across a square, `sharp` how thin, `warp` how far they
   *  wander), soft grey through the pale stone and pale through the dark,
   *  a CLOUD under both, a TONE a few per cent off its neighbours, and a
   *  line of GROUT `grout` of a square wide between them. Baked into the
   *  tile, so it costs nothing to draw; the ball test still holds, because
   *  a vein only ever darkens the pale stone. */
  marble?: { veins: number; sharp: number; warp: number; cloud: number; tone: number; grout: number };
  /** the tile's texels a side, where 512 cannot hold what the tile carries
   *  (the temple's marble: sixty-four stones in a tile) — a power of two */
  size?: number;
}

/** A place. Everything about the picture that is not the game: ground,
 *  light, fog, what stands beside the lane and what the horde walks out of.
 *  The arena, camera, paddle, ball and breach line are the same in every
 *  scene — a scene changes the set, never the game. */
export interface SceneDef {
  /** shown on the card when a board opens somewhere new */
  name: string;
  /** THE ONE RULE OF THE LANE, in the player's words (W19), and the place's
   *  story in a line or two — copy the collection reads off the row */
  rule: string;
  story: string;
  /** …AND THE RULE ITSELF, AS A HAZARD (2026-09-18). A place changes the
   *  set, never the game, so the one thing it may change about play is a
   *  row of the board's own hazard vocabulary, merged onto EVERY board
   *  played here by the generator (`meta/board.ts`, `laneOf`): the Park's
   *  terrace, open from the first tick. `line` is W6's preview of it. */
  lane?: { gap?: WallGapDef; trip?: TripDef; line: string };
  /** …with, on the open wall's side, a stretch a BODY goes over but the
   *  ball rebounds off (`EncounterDef.trip`): a knee-high edging the dead
   *  trip on. The dresser lays the line rule's `trip` pieces across it. */
  /** HOW MUCH HORDE THIS PLACE BRINGS (2026-09-18): every board played
   *  here spends `budget` times the threat's budget and may have `cap`
   *  bodies scheduled at once (the street's are `board.maxBodies`), up to
   *  the live pool. Open ground comes as a crowd — the Park's whole point —
   *  and a crowd is bodies on the BOARD, not a picture of them beside it: a
   *  far crowd of silhouettes beyond the ceiling and at the fences was
   *  built and cut the same day (two draws for something that read as
   *  clutter, and nothing to hit). `pace` stretches every wave's arrival —
   *  when each walks on and the gap between them — because a crowd fed as
   *  fast as it is put down is a short round however big it is: a ball
   *  puts down one a contact, and in a dense crowd every flight is a
   *  contact. The clear rate is measured, not reasoned (`test/park.test.ts`). */
  horde?: { budget: number; cap: number; pace: number };
  ground: {
    /** the lane's surface and its flanks */
    road: number;
    pavement: number;
    /** THE DROP (the Park's terrace): the LEFT flank sits this far BELOW
     *  the road instead of `pavementHeight` above it — a sunken garden the
     *  ball rolls into and a body falls into. Everything that asks how high
     *  the ground is at an x asks `groundHeightAt`, never `pavementHeight`
     *  alone. The right flank is unchanged — unless `sides` says BOTH
     *  (2026-09-22, the temple: a platform with the void either side), and
     *  `void` says THE FLANKS ARE NOTHING: no pavement plane is drawn, and
     *  past the platform's edge the frame shows the sky's own colour — the
     *  temple floats, and what a scatter stands on the flanks stands on the
     *  drop's floor, far below, adrift. A void without the drop is not a
     *  state, which is why it lives here and not beside `pavement`. */
    drop?: { depth: number; sides?: 'left' | 'both'; void?: boolean };
    /** A POLISHED FLOOR (2026-09-22): how much of the key the ground gives
     *  back as a highlight, and how tight it is — the moon caught in the
     *  temple's marble. Unset is matte, which asphalt and grass are. */
    polish?: { strength: number; power: number };
    /** the strip between the lane's edge and the pavement, at road height:
     *  where the barricade stands and the kerb behind it */
    gutter: number;
    /** how far beyond the gutter the pavement runs, and how high it stands */
    pavementWidth: number;
    pavementHeight: number;
    /** the two surfaces' procedural grain — see `render/set/ground.ts` */
    roadGrain: GrainDef;
    pavementGrain: GrainDef;
    /** THE ROAD MACRO (`roadMacroTexture`, 2026-09-17): one composed,
     *  non-repeating layer over the whole street — washes, pours, the
     *  wheels' worn bands, kerb grime, wandering cracks — times the grain
     *  tile. Composition the tile could never carry. */
    macro: { wash: number; washTint: number; pour: number; tracks: number; gutter: number; cracks: number; crackDepth: number };
  };
  /** THE PLACE'S LAMPS: what colour they burn and how hard at full — the
   *  sky says how far on they are (`SkyDef.lamps`). Every lamp the dresser
   *  grants a real light (`repeat.lights`, `place.light`) is baked into the
   *  ground, added onto whatever stands in its reach, and throws a shadow; a
   *  glow without one is painted light, and painted light casts nothing.
   *  `fire` (2026-09-22, the temple's torchères): the place's lamps are
   *  FIRES — the flickering group of the lightmap breathes as a fire does
   *  (`fire` in `scenery.ts`) instead of stuttering as a dying lamp. */
  lamp: { color: number; gain: number; fire?: boolean };
  /** soft dark blotches on the ground: how many, and their size range; and
   *  the four faint tyre tracks down the lane where the traffic ran, at
   *  this darkness (0 for none) */
  stains: { count: number; size: [number, number]; opacity: number; tracks: number };
  /** THE STREET BREATHES (`render/set/life.ts`, 2026-09-17): how much
   *  ambient life this place has — rats in its gutters, bats over its far
   *  lane, steam off its grates (sim x, y per vent). Presentation only,
   *  gameplay-blind; the motion's own numbers are `set.life`'s. */
  life: {
    rats: number; bats: boolean; steam: [number, number][];
    /** CROWS (2026-09-22) perched along the barricade's top, put up by the
     *  ball — how many, and whether the place's trees hold more to flush */
    crows: number;
  };
  /** the one thing that moves: scraps skittering up the lane on the wind */
  litter: { count: number; color: number; speed: [number, number] } | null;
  /** LOW GROUND MIST drifting through a stretch of the lane, lit by whatever
   *  colour the place's lamps are. Named `mist` and not `haze` because
   *  `SkyDef.haze` is the DISTANCE haze — a different thing at the other end
   *  of the lane — and `SkyDef.mist` is already this one's colour. */
  mist: { count: number; color: number; size: [number, number]; from: number; to: number } | null;
  /** THE BACKLIGHT — something burning up the street, past where the camera
   *  can see. Never drawn, only its light: a spill on the road at the top of
   *  the corridor and a glow in the air over it. The fog is already taking
   *  bodies to black up there, so what this buys is the SILHOUETTE — the
   *  horde walks out of a glow instead of out of nothing. It is a row here
   *  and not a prop because nothing may stand in the corridor, and because
   *  the point is that you never see what is burning. */
  backlight: { y: number; height: number; color: number; halo: number; pool: { y: number; radius: number } } | null;
  /** A SKY OF ITS OWN (2026-09-22): the light table is the day's and keyed
   *  by hour, and a place in space has no day. Frames of its own replace
   *  `CONFIG.sky.frames` while a board is played here, and `rate` is its
   *  clock — 0 pins the hour, which a siege wants: it has no dawn to run
   *  to. Everything else about the light is read exactly as it always was. */
  sky?: { frames: SkyDef[]; rate: number };
  /** STARS IN THE VOID: a shell of points all round the set
   *  (`render.stars`, `starField` in `paint.ts`), unfogged and depth-tested,
   *  and the backdrop hidden while they show — which is why a place that
   *  asks for them must paint its `haze` black (a test holds it). A
   *  platform in space is seen from above, and what says space is the
   *  stars past its edges. */
  stars?: boolean;
  /** BEYOND THE PLATFORM (`render.beyond`, `render/beyond.ts`): the void's
   *  own furniture past the edges — sacred geometry turning in lines, the
   *  simulation's grid far below, Penrose's floors adrift and his triangle.
   *  A place in space asks for it; a street has buildings there. */
  beyond?: boolean;
  dress: DressRule[];
}

/** THE PLACES, one row each — the same shape of table as `zombies` and
 *  `balls`. A board names its row; the dresser (`render/set/dress.ts`)
 *  builds the set from the rules with the board's own seed. What the camera
 *  can show decides where the effort goes: under the orthographic pitch a
 *  phone sees the lane, half a unit of kerb either side, and the corridor,
 *  so the road, the light that falls on it and the far end carry the
 *  picture; pavements and fronts are for the wide screens.
 *
 *  Palette rule: nothing here may sit near a zombie palette
 *  (`zombies[].palette`) or the game colours below — the horde and the ball
 *  stay the brightest things in the frame. */
export const SCENES: Record<SceneKind, SceneDef> = {
  street: {
    name: 'Halloway Street',
    rule: 'The baseline. No tricks in the road — just the horde and the line.',
    story: 'An evacuation corridor, cordoned down the lane. What fled is nosed at you; the checkpoint on the apron is the last line, and your shield is what is left of it.',
    // Real asphalt and paving, not night colours. The old 0x2c2e37 was a
    // road pre-darkened for a painted pool to sit on; now the road is lit
    // — by moon, lamp or sun — its albedo has to be a road's, or no sun
    // can lift it (2026-09-14).
    ground: {
      road: 0x4c4f58,
      pavement: 0x4a4b51,
      gutter: 1.1,
      pavementWidth: 3.5,
      pavementHeight: 0.13,
      // the tile is GRIT ONLY since the macro arrived (2026-09-17): the
      // washes, hue and composition live in `macro`; blob and tint here
      // would fight it at two scales
      roadGrain: { period: 2.4, coarse: 0.09, fine: 0.16, specks: 0.03, tint: 0.04, streak: 0.09 },
      macro: { wash: 0.12, washTint: 0.14, pour: 0.055, tracks: 0.1, gutter: 0.18, cracks: 5, crackDepth: 0.17 },
      pavementGrain: { period: 1.2, coarse: 0.12, fine: 0.06, specks: 0.004, lines: 2, lineDepth: 0.35, tint: 0.06 },
    },
    // Sodium. The sky is cold at night (`sky.frames`) and every warm thing
    // in the street is one of these — one cold, one warm is the rule; the
    // first cut lit key and lamps both sodium and the picture was brown
    // mush. The gain is how hard a lamp burns at full; the hour dims it.
    lamp: { color: 0xffa040, gain: 1.0 },
    // tracks and gutter grime moved INTO the road macro (2026-09-17):
    // decals multiplied the hour's shadow colour and could double-darken
    // under the baked bands; the stains keep only the blotches
    stains: { count: 14, size: [1.0, 2.4], opacity: 0.55, tracks: 0 },
    life: { rats: 5, bats: true, steam: [[-0.55, 8.0], [9.55, 19.5]], crows: 5 },
    litter: { count: 14, color: 0x8f8a7a, speed: [0.35, 0.9] },
    mist: { count: 9, color: 0x6a5238, size: [4, 8], from: ARENA_H - 8, to: ARENA_H + 8 },
    // Something is burning further up Halloway Street. It is never on
    // screen — it sits past the fog, and all it does is put a glow behind
    // the horde as it walks in.
    // Far enough past the top of the frame (22.7) that only the SKIRT of
    // it is ever on screen: a warm wash the horde walks out of, not a
    // sunset. Centred any nearer and it blows the top of the picture out.
    //
    // The radius is what decides whether that is true, and at 11 it was
    // not: the top of the frame sat 4.3 units from the centre, which is
    // 39 % of the way out — the body of the glow, not its skirt. It read
    // as a flat orange plate above the sill. It survived review only
    // because ACES was rolling it off; on the Neutral curve
    // (`render/stage.ts`) the same numbers blew out immediately, which is
    // what a tone map that does not desaturate is FOR — it stops hiding
    // things that are too bright. At 7 the frame's top edge is 61 % out
    // and the glow is a gradient into the corridor again.
    // …and it burns BEHIND THE JUNCTION now (2026-09-16): the glow in the
    // air sits well past the far fronts, so their roofline cuts it and
    // nothing else does — a billboard is tilted toward the camera, and
    // one centred on the fronts had its lower half in front of them,
    // which drew a straight line across a phone. Its light on the road is
    // a separate pool, short of the road's end, where the old one ran out
    // of ground and drew the same line in orange.
    backlight: { y: ARENA_H + CORRIDOR + 14, height: 10, color: 0x8f3f14, halo: 14, pool: { y: ARENA_H + 6, radius: 7 } },
    // THE FICTION: an evacuation corridor was cordoned down the middle of
    // Halloway Street. Barriers line the route so the traffic could get
    // out, the traffic did not, and what it left is nosed toward the
    // player because that is the way people ran. The checkpoint on the
    // apron below the breach line is the last line of the cordon; the
    // paddle is what is left of it. The road itself stays plain — arrows
    // and a crossing were tried and read as clutter (2026-09-14).
    dress: [
      // the pavement's edge, laid stone by stone so the kerb has joints
      { rule: 'repeat', kind: 'kerb', x: -0.85, every: 1 },
      { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
      { rule: 'repeat', kind: 'dash', x: 4.5, every: 3 },
      // the road's history (2026-09-17): a couple of repaving patches and
      // a few tar snakes, seeded per board — the surface stops being one
      // statistical stretch. Surface, never signage (the arrows lesson).
      // patches AND tar were tried on the road and CUT (2026-09-17): a
      // cel-lit box on the Lambert road cannot hold a near-road value
      // across every hour, and both read as objects. The road's history —
      // pours, wear, cracks — is BAKED now (`ground.macro`); the arrows
      // lesson generalises to anything on the road that reads as a thing.
      // left in a hurry: two windows still lit on the fronts, the blue of
      // a screen in a dark room, riding the flicker
      { rule: 'place', kind: 'window', x: -4.62, y: 8.6, flicker: true },
      { rule: 'place', kind: 'window', x: 13.62, y: 18.2, yaw: Math.PI, flicker: true },
      { rule: 'place', kind: 'windowwarm', x: -4.62, y: 21.4 },
      // THE CHECKPOINT, on the apron: a sandbag wall across the lane with
      // a gate in the middle, and a floodlight on a generator aimed up
      // the street — cool light against the sodium, painted only
      { rule: 'place', kind: 'sandbags', x: 1.3, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'sandbags', x: 3.1, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'sandbags', x: 5.9, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'sandbags', x: 7.7, y: -1.9, yaw: Math.PI / 2 },
      { rule: 'place', kind: 'floodlight', x: 6.9, y: -2.7, yaw: 0.25 },
      // Four lamps on the kerb, alternating sides, arms over the barricade,
      // all of them real — the corridor one the horde walks in under is
      // the one that stutters. Placed before the line so no car stands
      // through a post.
      { rule: 'repeat', kind: 'lamp', x: -0.9, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5], flicker: [3], lean: 0.05 },
      // A dead signal on the corner, blinking amber onto the road where the
      // bodies appear — the far end used to be light and nothing else.
      { rule: 'place', kind: 'signal', x: -0.9, y: ARENA_H - 0.4 },
      // THE BARRICADE — what the ball hits. Mostly concrete, with sandbags,
      // plywood and the odd abandoned car worked into it.
      { rule: 'line', kinds: ['jersey', 'jersey', 'jersey', 'sandbags', 'hoarding', 'car', 'jersey', 'sandbags', 'van'], gap: [0, 0.12] },
      {
        rule: 'facade', setback: 4.6, depth: 8, width: [2.6, 5.5], height: [3.2, 6.5],
        paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.14,
        roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30, 0x302c2a], roof: ['rooftop', 'vent', 'vent', 'tank', 'hatch', 'skylight'], roofDensity: 0.09,
      },
      // THE JUNCTION the street runs into: fronts across the lane at the
      // corridor's end, facing the player, tall enough to make a roofline
      // against the backlight. In the haze, so a silhouette (`fog.hazeMax`).
      {
        rule: 'crossing', at: ARENA_H + CORRIDOR, reach: 16, depth: 9, width: [3.5, 8], height: [6, 15],
        paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.12, roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30],
      },
      { rule: 'scatter', kinds: ['police'], count: 1, band: [1.0, 2.4], from: -1, to: 12 },
      { rule: 'scatter', kinds: ['car', 'van'], count: 2, band: [1.0, 2.4] },
      // what is found together: bins round a dumpster, a bus stop, a
      // patch of roadworks — then the rest, loose
      { rule: 'cluster', anchor: 'dumpster', around: [{ kind: 'bin', at: [1.25, 0.15] }, { kind: 'bin', at: [-1.2, -0.1], chance: 0.6 }], count: 2, band: [0.6, 2.2] },
      { rule: 'cluster', anchor: 'bench', around: [{ kind: 'newsbox', at: [1.35, 0], chance: 0.8 }, { kind: 'bin', at: [-1.3, 0.1] }], count: 2, band: [0.4, 2.4] },
      { rule: 'cluster', anchor: 'barricade', around: [{ kind: 'cone', at: [1.0, 0.7] }, { kind: 'cone', at: [-0.9, 0.5] }, { kind: 'cone', at: [0.2, -1.1], chance: 0.7 }], count: 2, band: [0.3, 2.4] },
      { rule: 'scatter', kinds: ['dumpster'], count: 1, band: [0.6, 2.4] },
      { rule: 'scatter', kinds: ['bin', 'newsbox'], count: 3, band: [0.3, 2.6] },
      { rule: 'scatter', kinds: ['cone', 'barricade', 'hydrant', 'bench'], count: 5, band: [0.3, 2.6] },
    ],
  },
  // THE PARK (2026-09-18). Open ground, where the street is a canyon: a
  // tarmac promenade along a raised terrace. The park's iron railings run
  // down the RIGHT, flush to the path, and the ball rebounds off their
  // plinth honestly; on the LEFT the terrace DROPS to a sunken garden
  // behind a stone balustrade, and where the balustrade is down a flight
  // of steps goes over the edge — the one rule of the lane (`lane`):
  // whatever goes over is gone, the ball or a body. THE FICTION is the
  // muster point: the evacuation was told to gather here, the tents and
  // cots on the apron are what it left, and the horde came in across the
  // great lawn at the far end, where the promenade opens onto the field —
  // and it comes as a CROWD (`horde`), against the city burning beyond
  // the trees. Water was designed for
  // the open side and not taken (2026-09-18): a drop reads from this
  // camera as a lip, a dark garden below, and a body going over it.
  park: {
    name: 'The Park',
    rule: 'The terrace drops on the left. A ball down the steps costs the rally, not a life; a body shoved into the edging goes over.',
    story: 'The muster point. Everyone was told to gather on the lawn; the tents on the apron are what they left. The horde came in across the field, and it is still coming.',
    // THE RULE, MEASURED (2026-09-18): a three-unit hole mid-lane cost the
    // reference player 1.4 to 2 balls a board against none on the street
    // — a night-ender, and nearly no body ever went over it. So the ball
    // is lost only down a SHORT flight of steps near the shield, where a
    // loss is a wide return the player could have kept off the edge, and
    // the long stretch above it is a knee-high edging the ball rebounds
    // off and a shoved body trips over. The trade is honest both ways:
    // the edge takes what you push into it, and only the stair takes you.
    // …AND A BALL DOWN THE STEPS COSTS THE RALLY, NOT A LIFE (`Sim.loseBall`):
    // with the hole by the shield the reference still lost a ball a board,
    // every one of them a ricochet coming down that nobody could have
    // played — zero serves, measured over thirty boards. A life a board is
    // a night-ender; a rally a board is the tempo the tide is there to
    // punish. The line says so, because a lives mark that does not drop
    // has to have been promised.
    lane: {
      gap: { wall: 'left', from: 3.6, to: 5.2, open: true },
      trip: { from: 5.2, to: 20 },
      line: 'The terrace drops on the left. The steps by the shield take the ball, not a life; the edging above takes anything shoved into it.',
    },
    // the horde you can SEE: a mass on the lawn beyond the ceiling, in
    // the murk, silhouetted against the fire — never in play
    // THE CROWD IS ON THE BOARD: open ground brings more horde than the
    // street and up to eighty of them at once, and its rounds are the
    // longest in the game — 66 to 273 s against the street's 40 to 98,
    // because a ball puts down about one a contact. Measured against the
    // reference player like the drop was.
    //
    // 3 / 90 / 1.4 until 2026-09-19, when the walker went to two hits and
    // the brute to four and the Park failed every tier's band, its Easy
    // included. A BUDGET IS A CLAIM ABOUT WORK, and the second hit
    // doubled the work behind every point, so 1.3 × two hits is close to
    // the 3 × one hit this was tuned at. What it is NOT is a smaller
    // siege: the DAWN still walks in more bodies than the live pool
    // (`shapes.tide` carries 2.2 of its own, held by `test/park.test.ts`),
    // because a siege that fits in the pool is a big board and not a
    // siege. The PACE went the other way — 1.4 → 2.6, every arrival gap
    // near twice as long — which is where the length came from, and
    // stretching it further stopped helping: past about 2.6 the horde
    // arrives as a dribble of single bodies pressing the line alone,
    // which the shield cannot be in two places for, and Easy started
    // losing levels again (measured over a dozen sweeps).
    horde: { budget: 1.3, cap: 80, pace: 2.6 },
    ground: {
      // tarmac path, a touch warmer than the road; the flanks are GRASS,
      // and the left one is the garden nine tenths of a unit down
      road: 0x4c4b4e,
      pavement: 0x3d4a2e,
      gutter: 1.1,
      // 22 SINCE 2026-09-20, from 9. The street's flanks are pavement and
      // then facades eight deep, so a wide window is full of building to
      // its corners; the park's flanks were lawn to 9 and then NOTHING,
      // and a 1440 × 900 window looks out to x −15 and 24 at the top of
      // its frame (measured by unprojecting the frame's corners onto the
      // ground; a 932 × 430 landscape phone reaches −22 and 31), so its
      // corners were black. The lawn now runs to what the widest frame
      // can see, and what stands on the outer band is dressed thinner
      // than the promenade — it is the middle distance, seen only at the
      // edges of a wide screen. A phone sees x −3 to 12 and nothing here
      // changes for it.
      pavementWidth: 22,
      pavementHeight: 0.08,
      drop: { depth: 0.9 },
      // walked, not driven: no streak, more grit (gravel in the tarmac)
      roadGrain: { period: 1.6, coarse: 0.08, fine: 0.2, specks: 0.05, tint: 0.03, streak: 0 },
      macro: { wash: 0.1, washTint: 0.1, pour: 0.04, tracks: 0, gutter: 0.1, cracks: 4, crackDepth: 0.14 },
      // grass: a big soft mottle with a strong warm/cool pull, no lines,
      // and the mower's stripes along the lane
      pavementGrain: { period: 2.0, coarse: 0.18, fine: 0.14, specks: 0.03, tint: 0.16, stripes: 2, stripeDepth: 0.18 },
    },
    // globe lamps on iron posts: mercury, cold green-white — the park's
    // one cold light against the street's sodium, and against the fire
    lamp: { color: 0xcfe9c4, gain: 0.85 },
    stains: { count: 6, size: [1.0, 2.0], opacity: 0.4, tracks: 0 },
    life: { rats: 2, bats: true, steam: [], crows: 4 },
    // leaves on the wind, not scraps
    litter: { count: 22, color: 0x7a5828, speed: [0.25, 0.7] },
    mist: { count: 10, color: 0x4a5a48, size: [4, 8], from: ARENA_H - 8, to: ARENA_H + 8 },
    // the city burning beyond the treeline: a wider fire than the street's,
    // because the whole far end is sky here and the crowd stands against it
    backlight: { y: ARENA_H + CORRIDOR + 14, height: 11, color: 0x9a3a12, halo: 18, pool: { y: ARENA_H + 6, radius: 8 } },
    dress: [
      // the path's kerb on the right; the terrace's lip on the left, a
      // retaining wall the lower lawn meets, its cap at path height
      { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
      { rule: 'repeat', kind: 'retaining', x: -1.35, every: 2 },
      // THE LINE: railings on the right, the balustrade on the left, and
      // the steps down where the board's gap is
      { rule: 'line', kinds: ['railing'], left: ['balustrade'], right: ['railing'], gap: [0, 0.05], fallen: { kind: 'steps', x: -0.55 }, trip: ['edging'] },
      { rule: 'repeat', kind: 'globelamp', x: -0.7, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5], flicker: [4], lean: 0.03 },
      // THE MUSTER POINT, on the apron: two tents, the cots dragged out of
      // them, a sawhorse, and the floodlight still burning up the path
      // (the apron is three units, so the tents sit at its foot and the
      // lane test's rule — nothing above the loss line — holds)
      { rule: 'place', kind: 'tent', x: 1.5, y: -2.45, yaw: 0.15 },
      { rule: 'place', kind: 'tent', x: 7.4, y: -2.5, yaw: -0.1 },
      { rule: 'place', kind: 'floodlight', x: 4.6, y: -2.9, yaw: 0.1 },
      { rule: 'place', kind: 'cot', x: 4.1, y: -1.7, yaw: 1.4 },
      { rule: 'place', kind: 'cot', x: 5.9, y: -1.8, yaw: -1.2 },
      { rule: 'place', kind: 'barricade', x: 2.7, y: -2.3, yaw: 1.5 },
      { rule: 'place', kind: 'noticeboard', x: 10.7, y: 0.6, yaw: -0.4 },
      // leaves drifted against the path's edges, a few, worn
      { rule: 'repeat', kind: 'leaves', x: 0.9, from: 1, to: ARENA_H + 8, every: 3.7, mirror: true, yaw: 0.4 },
      // THE RIGHT LAWN: an AVENUE of oaks along the railing (their crowns
      // over the lawn, never the path; their shadows across it), the
      // hedge along its back, the memorial beyond, benches on the strip,
      // grass in the grain.
      // THE KIOSK IS GONE (2026-09-20). A hut with a pitched roof, a dark
      // hatch and a striped awning, it stood on the near half of this
      // lawn — and a pitched roof seen from forty units up is the one
      // domestic silhouette in the frame, so it read as A LITTLE HOUSE on
      // the grass rather than as a park's shuttered kiosk. The park's
      // story is open ground; a building on it is a different place. The
      // same call as the swings, the slide and the motorbike: a prop that
      // reads as something else is worse than no prop, and the trees and
      // the scatter close over the spot on their own.
      // THE LAWN WAS A WALL (2026-09-18): nine trees on one flank — four
      // oaks at 6.5, five more scattered behind them — closed into one
      // unbroken mass of foliage the moment the crowns grew. An avenue is
      // trees you can see the path BETWEEN, so it is three at 9, with two
      // behind; the hedge stops at the near half so the far one opens onto
      // the field rather than fencing it. (The oaks stand a unit further
      // out than they did: a grown crown reaches its radius plus half a
      // leaf box, and nothing may stand over the lane — `test/park.test.ts`
      // walks every box.)
      { rule: 'repeat', kind: 'tree', x: 13.0, from: 4, to: ARENA_H + 1, every: 9, lean: 0.04, scale: [0.85, 1.1] },
      { rule: 'repeat', kind: 'hedge', x: 13.6, from: -3, to: 11, every: 4 },
      { rule: 'place', kind: 'obelisk', x: 15.2, y: 21, yaw: 0.2 },
      { rule: 'scatter', kinds: ['poplar', 'tree'], count: 2, band: [5.6, 8.6], from: -3, to: ARENA_H + 3, side: 'right', scale: [0.8, 1.2] },
      // THE OUTER LAWN (2026-09-20), x 19 to 32: what a wide window sees
      // past the avenue. A second, looser rank of oaks half a phase off
      // the first, a few trees and bushes loose on the grass, and the
      // park's EDGE — a hedge with the wood rising behind it — where the
      // lawn ends, so the set is never seen running out the way the
      // street's facades never are. Thinner than the promenade on purpose:
      // this is the middle distance, and a lawn that is a wood to its
      // edge is a wall again.
      { rule: 'repeat', kind: 'tree', x: 23.5, from: 0, to: ARENA_H + 6, every: 11, lean: 0.05, scale: [0.9, 1.25] },
      { rule: 'scatter', kinds: ['tree', 'poplar', 'treebare'], count: 3, band: [10, 19], from: -4, to: ARENA_H + 8, side: 'right', scale: [0.85, 1.25] },
      { rule: 'scatter', kinds: ['bush'], count: 5, band: [9.5, 19.5], from: -4, to: ARENA_H + 8, side: 'right', scale: [0.8, 1.3] },
      { rule: 'repeat', kind: 'hedge', x: 29.6, from: -8, to: ARENA_H + 10, every: 4 },
      { rule: 'repeat', kind: 'treefar', x: 31.6, from: -9, to: ARENA_H + 12, every: 3.4, lean: 0.05, scale: [1.0, 1.4] },
      // bushes at the stand's edge, the kit's scatter rule
      { rule: 'scatter', kinds: ['bush'], count: 3, band: [4.4, 8.6], from: 4, to: ARENA_H + 4, side: 'right', scale: [0.8, 1.3] },
      // A BENCH FACES THE PATH, evenly along it, which is what a
      // promenade's benches do — they were scattered at any angle on a
      // band, so they stood at nothing in particular and some of them
      // sat with their backs to the walk
      { rule: 'repeat', kind: 'bench', x: 11.4, from: 5, to: ARENA_H, every: 7.5, yaw: -Math.PI / 2 },
      { rule: 'scatter', kinds: ['bin'], count: 2, band: [0.5, 2.2], from: 0, to: ARENA_H + 2, side: 'right' },
      // THE GRASS IS CLUMPY (2026-09-18): tufts in clumps of up to five,
      // and a few loose — a field is not random (the kit's grass lesson,
      // and Ghost of Tsushima's: uniform scatter reads as a golf course)
      { rule: 'cluster', anchor: 'tuft', around: [{ kind: 'tuft', at: [0.32, 0.12], chance: 0.9 }, { kind: 'tuft', at: [-0.26, 0.3], chance: 0.85 }, { kind: 'tuft', at: [0.1, -0.34], chance: 0.8 }, { kind: 'tuft', at: [-0.3, -0.18], chance: 0.6 }], count: 9, band: [0.3, 8.6], from: -3, to: ARENA_H + 6 },
      { rule: 'scatter', kinds: ['tuft'], count: 8, band: [0.3, 8.6], from: -3, to: ARENA_H + 6 },
      // …and thinner across the outer lawns, both sides
      { rule: 'cluster', anchor: 'tuft', around: [{ kind: 'tuft', at: [0.32, 0.12], chance: 0.9 }, { kind: 'tuft', at: [-0.26, 0.3], chance: 0.8 }, { kind: 'tuft', at: [0.1, -0.34], chance: 0.7 }], count: 6, band: [9, 20], from: -6, to: ARENA_H + 10 },
      { rule: 'scatter', kinds: ['tuft'], count: 6, band: [9, 20], from: -6, to: ARENA_H + 10 },
      // THE SUNKEN GARDEN: the bandstand with its festoon still lit, a dry
      // fountain, the beds, bare trees and an oak or two — below the
      // terrace, in the dark, where the fallen land
      { rule: 'place', kind: 'bandstand', x: -5.6, y: 13.5, yaw: 0.3 },
      { rule: 'place', kind: 'fountain', x: -4.8, y: 24.5 },
      // THE PLAYGROUND IS GONE, all three of it (the swings and the slide
      // 2026-09-18, the roundabout 2026-09-20). The first two were thin
      // uprights, and a thin upright seen from this camera down in a dark
      // garden is a loose stick. The roundabout was kept because it is
      // FLAT and ROUND, which this camera reads best — and that was the
      // trap: a red disc with four spokes and a rail, looked straight
      // down on, is a FERRIS WHEEL lying in the garden. Reading clearly
      // and reading RIGHT are not the same test, and the sharper the
      // shape the more confidently it says the wrong thing.
      // …and the garden's benches LOOK AT SOMETHING (`face`): two at the
      // bandstand across the grass, one at the fountain. Placed before
      // the scatters below, so the beds and the bare trees keep off them.
      { rule: 'place', kind: 'bench', x: -3.4, y: 11.6, face: [-5.6, 13.5] },
      { rule: 'place', kind: 'bench', x: -8.0, y: 11.4, face: [-5.6, 13.5] },
      { rule: 'place', kind: 'bench', x: -2.9, y: 23.2, face: [-4.8, 24.5] },
      { rule: 'scatter', kinds: ['flowerbed'], count: 4, band: [2.0, 7.5], from: 9, to: ARENA_H + 6, side: 'left' },
      { rule: 'scatter', kinds: ['treebare', 'tree', 'treebare'], count: 5, band: [4, 8.4], from: -3, to: ARENA_H + 4, side: 'left', scale: [0.8, 1.15] },
      { rule: 'scatter', kinds: ['bush'], count: 3, band: [2.4, 8], from: 0, to: ARENA_H + 4, side: 'left', scale: [0.7, 1.1] },
      { rule: 'scatter', kinds: ['bin'], count: 2, band: [1.8, 6], from: 9, to: ARENA_H + 4, side: 'left' },
      // THE GARDEN'S FAR SIDE (2026-09-20), x −10 to −23: the sunken lawn
      // runs on under more bare trees and a bed or two, to its own hedge
      // and the wood behind it — the mirror of the right lawn's edge, at
      // the garden's depth
      { rule: 'scatter', kinds: ['treebare', 'tree', 'treebare', 'poplar'], count: 4, band: [10, 19], from: -4, to: ARENA_H + 8, side: 'left', scale: [0.85, 1.2] },
      { rule: 'scatter', kinds: ['flowerbed'], count: 2, band: [10, 18], from: 2, to: ARENA_H + 6, side: 'left' },
      { rule: 'scatter', kinds: ['bush'], count: 4, band: [9.5, 19.5], from: -4, to: ARENA_H + 8, side: 'left', scale: [0.8, 1.3] },
      { rule: 'repeat', kind: 'hedge', x: -20.6, from: -8, to: ARENA_H + 10, every: 4 },
      { rule: 'repeat', kind: 'treefar', x: -22.6, from: -9, to: ARENA_H + 12, every: 3.4, lean: 0.05, scale: [1.0, 1.4] },
      // THE FIELD: the promenade opens onto the great lawn through the
      // park gate, trees loose across the lawn, and the wood the whole
      // thing ends at — the park's junction, a roofline of canopies
      // against the fire
      { rule: 'place', kind: 'gate', x: 4.5, y: ARENA_H + CORRIDOR - 3.5 },
      // a STAND on the great lawn: bigger trees, the way the kit's scatter
      // grows a stand's trees, with the cheap far tree among them
      { rule: 'scatter', kinds: ['tree', 'treefar', 'poplar'], count: 5, band: [3, 8.5], from: ARENA_H + 4, to: ARENA_H + CORRIDOR - 2, scale: [1.0, 1.35] },
      // …and the stand thins out across the wide far lawns, where the top
      // of a wide frame sees the most ground of all
      { rule: 'scatter', kinds: ['tree', 'treefar', 'poplar'], count: 4, band: [9, 20], from: ARENA_H + 2, to: ARENA_H + CORRIDOR - 2, scale: [1.0, 1.35] },
      // the wood spans the widened lawns: 27 beyond either kerb, where 18
      // ended at the old lawn's edge
      { rule: 'treeline', at: ARENA_H + CORRIDOR - 1, reach: 27, kinds: ['treefar', 'treefar', 'poplar'], every: [2.2, 3.4], depth: 3, scale: [0.9, 1.3] },
    ],
  },
  // ILLUMINATI (2026-09-22): THE FREE PLACE, AND THE SIEGE. A temple floor
  // floating in the dark — a mosaic pavement between two marble
  // balustrades, Boaz and Jachin at the porch the horde comes through,
  // braziers along the edges for light, the eye on the apron behind the
  // bearer where a phone looks hardest, a hexagram inlaid mid-lane — and
  // past the balustrade, nothing: the void on both sides. THE ONE RULE is
  // the edge: the balustrade keeps the ball, and a body shoved against it
  // goes over (`lane`, the Park's trip on both sides and no gap). The
  // campaign is a SIEGE (`CONFIG.campaigns`): one board that never ends,
  // the sky pinned at one hour (`sky`), the kit the day's (`meta/kit.ts`).
  //
  // WHAT A PHONE SEES decides the whole set: at the shipped pitch the top
  // edge lands on the floor at about 35, so the sky is never in frame and
  // "space" has to come from the edges — the void past the balustrade, a
  // body going over it, cold motes over the floor, fragments of the temple
  // adrift far below on a wide screen. The pillars stand just past the
  // ball's ceiling, in frame, and the door at the corridor's end is the
  // wide screens'. THE FLOOR IS THE RISK: a checkerboard is a lot of edge,
  // and the ball has to stay the brightest thing on it, so the light
  // squares are bone and never white, the dark ones near black, and every
  // inlay is dim gold under the ball's value (measured by `npm run shots`).
  illuminati: {
    // THE LAST LODGE (2026-09-22): the player's name for it — a lodge's
    // checkered floor and sun-and-moon pillars adrift among the stars, the
    // last place standing, held for as long as you can. `illuminati` stays
    // the code's word (the row key, `?place=`, a save), the way `paddle` is
    // the code's word for a shield
    name: 'The Last Lodge',
    rule: 'A floor in the void. The balustrade keeps the ball; a body shoved against it goes over the edge.',
    story: 'A lodge adrift among the stars, and the horde comes through its door. Bring light to the floor and hold it for as long as you can — the waves never stop.',
    lane: {
      trip: { from: 0.5, to: ARENA_H, wall: 'both' },
      line: 'The edge is the void on both sides. The balustrade keeps the ball; a body shoved against it goes over.',
    },
    ground: {
      // bone, not white: the light squares are this ×1.25 and the dark
      // ones a quarter of it (`roadGrain.checker`)
      road: 0x6e6a60,
      pavement: 0x000000,
      gutter: 1.1,
      pavementWidth: 18,
      pavementHeight: 0,
      drop: { depth: 6, sides: 'both', void: true },
      polish: { strength: 0.07, power: 220 },
      // MARBLE (2026-09-22): a tile of eight stones a side, each its own
      // cut — the pattern repeats every eight units instead of every two,
      // and at 1024 texels a stone is 128 of them, sharp at the near end
      roadGrain: {
        period: 8, coarse: 0.02, fine: 0.025, specks: 0.002, tint: 0.02, checker: 8, checkerDepth: 0.74, size: 1024,
        marble: { veins: 0.9, sharp: 12, warp: 0.6, cloud: 0.09, tone: 0.06, grout: 0.018 },
      },
      // no history on a temple floor: the macro is nearly nothing
      macro: { wash: 0.04, washTint: 0.03, pour: 0, tracks: 0, gutter: 0, cracks: 0, crackDepth: 0 },
      pavementGrain: { period: 1, coarse: 0, fine: 0, specks: 0 },
    },
    // brazier gold: the warm light against a cold sky
    lamp: { color: 0xffb860, gain: 0.85, fire: true },
    stains: { count: 0, size: [1, 1], opacity: 0, tracks: 0 },
    life: { rats: 0, bats: false, steam: [], crows: 0 },
    litter: null,
    // cold motes over the floor, the whole way: what drifts in a void
    mist: { count: 8, color: 0x3a3c66, size: [3.5, 6], from: -2, to: ARENA_H + 6 },
    backlight: null,
    sky: {
      rate: 0,
      frames: [
        {
          hour: 0,
          // a hard cold moon, HIGH — a low key across a platform with no
          // walls has nothing to rake, and the map wants a shadow under
          // every pillar and body, short and sharp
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
      // THE MARGIN inside the balustrade, both sides, the apron to the door
      { rule: 'repeat', kind: 'templeborder', x: 0.2, every: 1, from: -3, to: ARENA_H + CORRIDOR - 3 },
      { rule: 'repeat', kind: 'templeborder', x: 8.8, every: 1, yaw: Math.PI, from: -3, to: ARENA_H + CORRIDOR - 3 },
      // THE WALK outside it: a paved course over the gutter, where the
      // torchères stand — the checker ran out past the rail before it
      { rule: 'repeat', kind: 'templepaving', x: -0.81, every: 1 },
      { rule: 'repeat', kind: 'templepaving', x: 9.81, every: 1 },
      // BOAZ AND JACHIN at the porch, just past the ball's ceiling and in a
      // phone's frame: the sun's globe left, the moon's right, both real
      // lights — warm against cold, and both against the torchères
      // …ON the platform, their plinths just clear of the lane: the flanks
      // are the void, and a pillar stood past the gutter was dropped six
      // units into it (measured — the porch test found no pillar at all)
      { rule: 'place', kind: 'pillarsun', x: -0.75, y: ARENA_H + 1.6, light: true },
      { rule: 'place', kind: 'pillarmoon', x: 9.75, y: ARENA_H + 1.6, yaw: Math.PI, light: true },
      // torchères along the balustrade, alternating sides, all real
      // …on the lip, clear of the rail pieces' footprint: at −0.85 a bowl
      // stood through the balustrade and the line skipped a piece
      { rule: 'repeat', kind: 'brazier', x: -0.95, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5] },
      // THE LINE: the balustrade both sides, unbroken — what the ball
      // rebounds off and a body goes over
      { rule: 'line', kinds: ['templerail'], gap: [0, 0.02] },
      // THE COLONNADE the corridor runs through, three a side from just
      // past the pillars to the door: the first pair in a phone's frame
      // and the rest receding into the murk, which is what gives the
      // porch its depth
      { rule: 'repeat', kind: 'column', x: -0.75, from: ARENA_H + 4.0, to: ARENA_H + CORRIDOR - 3.0, every: 2.9 },
      { rule: 'repeat', kind: 'column', x: 9.75, from: ARENA_H + 4.0, to: ARENA_H + CORRIDOR - 3.0, every: 2.9 },
      // THE DOOR at the corridor's end the horde comes through, a cold
      // light behind it; the wide screens' — a phone never sees this far
      { rule: 'place', kind: 'templedoor', x: 4.5, y: ARENA_H + CORRIDOR - 2 },
      // (the two ISLANDS and nine FRAGMENTS of the temple that stood out
      // here went on 2026-09-22: the void has furniture of its own now,
      // `beyond`, and a broken column scattered by the board's seed landed
      // across the sacred geometry as often as beside it)
    ],
  },
};

/** THE SET's presentation numbers — the ones that are the same wherever a
 *  board is played. What differs by place is a row in `scenes`. */
export const SET = {
  /** how bright a light pool draws, against the additive quad's white …*/
  poolGain: 0.5,
  /** …and the ground mist, which has to stay under the bodies that walk in it */
  mistGain: 0.16,
  /** …and the halo in the air at a light's own source. Lower than the pool:
   *  it is over the set rather than on it, and it is what would bloom. */
  haloGain: 0.34,
  /** what a lamp's lens shows while its light is out: a dead bulb, not a hole */
  lensOff: 0.08,
  /** WHAT A REAL LAMP DOES AT FULL, on top of the scene's own `lamp.gain`.
   *  One field (`set/light.ts`), three users: baked into the ground as a
   *  lightmap, added onto whatever stands in its reach, and aimed into the
   *  shadows. `ground` and `things` are the two brightnesses; they are
   *  separate because a road under a lamp and a face under it read
   *  differently at the same irradiance — the road is flat to the camera
   *  and takes it square, a body takes it on its top and shoulders. */
  lamp: {
    /** In the key's own units, which vary across the day (1.0 predawn to
     *  5.5 at noon) where a sodium lamp does not — so this is deliberately
     *  absolute, and a lamp IS brighter than the hour before dawn.
     *
     *  It was 5, and 5 was tuned against two things that are both gone: a
     *  filmic tone curve that compressed it, and a pool shape that was a
     *  plateau. Under Neutral, with a real core, the same number printed
     *  four orange discs over a predawn street and the road disappeared
     *  under them. Down again from 3 when the core got its own colour
     *  (below), because a skirt that carries the whole brightness is the
     *  stain. */
    ground: 3.0,
    things: 0.7,
    /** A POOL IS A SKIRT AND A CORE (2026-09-16), and the two are what
     *  stop it reading as paint. The skirt is `(1 − d/reach)^skirt`, a
     *  PEAK: falling from the first step out and gone at the hood, with no
     *  level ground anywhere — and the core is a gaussian of `radius`
     *  under the head: bright, tight, and in a colour of its own, the
     *  sodium pulled `mix` of the way to `hot`, a yellower sodium, so a
     *  pool goes from amber under the head to orange at its edge. NEVER
     *  toward white: the core was pulled 60 % to white once, and orange-
     *  white multiplied into a blue-grey road is pink-grey, which is what
     *  bleach looks like on asphalt (2026-09-16). A pool stays saturated
     *  all the way in, the way sodium does.
     *  The lightmap carries skirt and core by group in its four channels;
     *  a THING standing in the pool takes the two as one number
     *  (`things` is the core's weight in it), normalised so that under
     *  the head is 1. `gain` is the core's brightness against the skirt's
     *  `ground`.
     *
     *  What this replaced: one taper over the whole reach (`rim`, 1.0),
     *  which was itself the fix for a plateau — the physical term
     *  `h²/(h²+d²)` barely falls inside a 3-unit hood 4.2 up. A taper
     *  covering the reach gave a disc with a soft edge and no core, and a
     *  disc with a soft edge is a description of a stain. A DOME
     *  `(1 − (d/reach)²)` was tried on the way here and photographed as
     *  four brown discs at predawn: level near the head is a plateau
     *  whatever the edge does. Anything flat anywhere reads as paint. The
     *  pool is also ROUND now (`props.lamp` no longer stretches it along
     *  the lane): the stretch read as a smear down the road.
     *
     *  The brightness is against the road's albedo through a Lambert
     *  divide by π, which is why `ground` is not 1.
     *
     *  `flatten` is how far the road's GRAIN fades where the light is
     *  full. Glare on lit asphalt flattens its speckle; a lit patch with
     *  the same mottle as the dark road beside it reads as a mark on the
     *  surface, not light on it — and that mottle, with the grey, was the
     *  stain. */
    skirt: 1.5,
    core: { radius: 0.8, gain: 1.3, hot: 0xffcf66, mix: 0.7, things: 0.6 },
    flatten: 0.75,
    /** The SKIRT is stepped into flat tones (2026-09-22) by the one rule
     *  every light on the ground takes — `render.groundLight`, which has
     *  the numbers and `render/groundlight.ts` the account. The CORE stays
     *  smooth, the hot spot under the head: stepped as well, a pool drew a
     *  ring for each and photographed as a target. */
    /** the lightmap's grain. Eight texels a unit is soft enough to hide
     *  the texel and sharp enough to keep a kerb's edge in a pool. */
    texelsPerUnit: 8,
  },
  /** THE RIM — a sky-coloured light on every face that is edge-on to the
   *  camera, which on a box world is the sides of everything. What
   *  separates a body from a bright road by day, and what BotW does with
   *  a fresnel; here it is the sky's fill colour at this gain, falling
   *  off by this power. */
  rim: { gain: 0.45, power: 3 },
  /** HOW MUCH OF A BALL'S LIGHT THE SET TAKES (`Scenery.glow`,
   *  2026-09-22), against a body's 1 — a little under, because a barricade
   *  is a big flat face square to the ball and at 1 it out-lit the body
   *  standing in front of it. */
  glow: 0.8,
  /** THE GROUNDING (2026-09-17): everything cel-lit darkens toward the
   *  hour's shadow hue over its last `h` units above the road — painted
   *  contact occlusion, `k` of the way at the ground plane. The other
   *  half of the painterly pass beside the tinted ramp (`cel.ts`). */
  grounding: { k: 0.32, h: 0.5 },
  /** THE FOLIAGE (2026-09-18, after the dead kit's tree). A leaf box is
   *  lit by the normal of its CROWN's surface where it sits, not by its
   *  own six faces (`cel.ts`, `PropBox.leaf`, `PropDef.crown`) — the
   *  trick that turns a heap of cards, or boxes, into one volume with a
   *  light side and a shade side under the cel ramp. `blend` is how far
   *  the crown's normal replaces the box's (1 loses the facets entirely;
   *  a prop may override it). `lot` and `hue` are the per-box paint
   *  jitter a crown takes at dress time — light or dark, warm or cool —
   *  so a crown is a hundred greens rather than one. `sway` is a crown's
   *  lean on the wind at its top, in units, done in the vertex shader so
   *  it costs the CPU nothing; `swayHz` is the beat. */
  /** `hue` was 0.14 and is 0.05 (2026-09-18): a wide hue lot put a yellow
   *  box beside a mint one beside a teal one inside ONE crown, and at a
   *  hue that wide every box reads as its own object — a stack of painted
   *  crates. A crown is one colour with the LIGHT grading across it; the
   *  lot varies value, which reads as depth, and barely touches hue. */
  foliage: { blend: 0.9, lot: 0.13, hue: 0.05, sway: 0.08, swayHz: 1.4 },
  /** sides on a ROUND prop's cylinder (`PropBox.round`). Sixteen reads as
   *  a circle at every distance this camera sees a bandstand from, and is
   *  64 triangles an instance against a box's twelve — on the few dozen
   *  round things a board stands, nothing. */
  roundSides: 16,
  /** THE STREET BREATHES (`render/set/life.ts`): the motion tables for
   *  the ambient life a scene asks for (`SceneDef.life`). None of these
   *  may borrow a drop's motion signature — fast spin, stillness,
   *  heartbeat are taken (`drops.kinds`); a scamper, a flap and a slow
   *  rise are none of them. */
  life: {
    /** the rat: a dark box that waits, then dashes the gutter — u/s, the
     *  dash's length, the wait between, the serpentine's width */
    rats: {
      size: [0.13, 0.09, 0.3], color: 0x1d1c20,
      speed: [2.4, 3.4], run: [2.5, 6.5], wait: [1.5, 7], wobble: 0.09,
      /** a ball's glow this close BOLTS a rat away — read from the light
       *  the ball throws, never from the sim */
      fear: 2.4,
    },
    /** the flight: a loose handful crossing the far lane between long
     *  silences, wings as two boxes rolling counter-phase */
    bats: { wing: [0.38, 0.02, 0.13], color: 0x0e0e13, count: [3, 5], height: [5.2, 7.0], speed: [5.5, 8], every: [24, 46], band: [12, 24], flap: 21 },
    /** the grates: two soft quads per vent looping up `rise` units — and a
     *  ball rolling past one within `stir` STIRS it (2026-09-22): a gout
     *  of steam, `boost` × the gain, dying at `settle` a second */
    steam: { size: [0.7, 1.5], rise: 1.7, speed: [0.3, 0.42], gain: 0.1, drift: 0.55, stir: 1.4, boost: 3, settle: 1.1 },
    /** THE CROWS (2026-09-22): perched on the barricade's top along the far
     *  half, a head and a body and folded wings; a ball's light within
     *  `fear`, or a wall struck within `startle`, puts one up — off and
     *  away from it at `speed`, climbing `climb`, gone in `gone` seconds —
     *  and it flies back in to a perch `back` seconds later over `land`.
     *  A shaken tree puts up the crows in it the same way. Dark boxes,
     *  wings beating like the bats', and never a drop's motion. */
    crows: {
      body: [0.13, 0.11, 0.3], head: [0.09, 0.09, 0.1], wing: [0.34, 0.02, 0.14], color: 0x121216,
      fear: 1.7, startle: 2.6, speed: [4.5, 6.5], climb: [2.5, 4.5], gone: 2.2, back: [14, 32], land: 1.8, flap: 16,
      band: [9, 24],
    },
    /** a rat put out of a dumpster or a bin: a dash to the nearer gutter */
    flee: { speed: [3.4, 4.6] },
  },
  /** how much of a painted fire survives daylight — it is a fire, not a
   *  lamp, and does not go out at dawn; it just stops mattering */
  fireByDay: 0.3,
  /** A TORCHÈRE'S FLAME (2026-09-22): a REAL fire (`PropGlow.mode: 'fire'`
   *  with a light) spawns the fire rows of `vfx` from the set's own sprite
   *  pool — licks a second, a spark every nth and a smoke puff every mth,
   *  scattered `scatter` units about the source and `lift` above it. The
   *  same rows a burning body wears, so a torch and a body alight are one
   *  fire. */
  torch: { rate: 13, sparkEvery: 5, smokeEvery: 9, scatter: 0.14, lift: -0.06 },
  /** THE CAST SHADOW every standing thing throws — the props' baked once
   *  by the dresser, the horde's re-aimed every frame, both from the one
   *  piece of maths in `shadowAt`. Without one a thing is pasted on the
   *  road rather than standing on it; with a low key they are most of what
   *  makes the place eerie. */
  shadow: {
    /** how dark one is where it meets its caster */
    opacity: 0.8,
    /** distance at which a lamp's pull on a shadow is half — the dial that
     *  decides how far from a lamp a body's shadow keeps swinging round it */
    lampFalloff: 5,
    /** HOW LONG ONE MAY GET, per unit of its caster's height, and the
     *  absolute ceiling over that.
     *
     *  `maxLength` alone used to be the whole rule, and it destroyed the
     *  one thing a cast shadow is FOR in a top-down game. Back when the
     *  key was in this maths, the low-sun frames put `1/tan(elevation)`
     *  past 8: a 1.35 runner wanted 11 units, a 1.6 walker 13 and a 2.05
     *  brute 16.7, and all three came out of the clamp at exactly 4.6.
     *  Every body on the street threw the same shadow and a brute stopped
     *  reading as big.
     *
     *  The key has its own depth map now and is not what these govern —
     *  but the failure was never about the key. It is what a flat ceiling
     *  does to any light low enough to reach it, and a lamp 4.2 up over a
     *  body several units away is one: `d·h/(lampHeight − h)` grows with
     *  the distance without bound, which is exactly the shape that hit the
     *  old clamp. Scaling by the caster keeps the three apart whatever the
     *  light is doing; the ceiling is what a TALL prop runs into (a 6.5
     *  facade would want 20), and `test/dress.test.ts` holds the field to
     *  both. */
    maxPerHeight: 3.2,
    maxLength: 7,
    /** …nor shorter than this, so everything keeps a mark under it even
     *  directly beneath a lamp */
    minLength: 0.45,
    /** how much wider than its caster a shadow spreads */
    spread: 0.16,
    /** The props' sprites are baked, and the LAMPS moving this far (0..1,
     *  `SkyDef.lamps`) is what gets them thrown again. It was the key
     *  moving in degrees, which stopped meaning anything the moment the
     *  key got a depth map — a sprite is a lamp's shadow now, so dawn
     *  switching the lamps off is the event it has to follow. 0.02 is
     *  about fifty re-throws across the whole dimming, which at a few
     *  dozen props is nothing and is smooth. */
    rethrow: 0.02,
  },
  /** A sodium lamp on its way out: dropouts and dips rolled at this rate,
   *  with those chances, and a faint hum in between. */
  flickerHz: 24,
  flickerDrop: 0.1,
  flickerDip: 0.16,
  /** a dead signal's flash: this period, on for this fraction of it */
  blinkPeriod: 1.4,
  blinkDuty: 0.4,
  /** …and how far a fire wanders below full. The SHAPE of the wander is
   *  three sines in `scenery.ts`, the way the cel ramp's band shape is
   *  fixed and only its floor is a scene's to move. */
  fireDepth: 0.26,
};
