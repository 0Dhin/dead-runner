/** THE NIGHT'S SKY (2026-09-18): a CAST over the hour's light, the whole
 *  night's, drawn from the date (`meta/night.ts`) so everyone who opens the
 *  app that day sees the same moon — a blood moon is a thing to talk
 *  about, not a thing that happens to you. A row is per-channel multipliers
 *  on the hour's colours ([1, 1, 1] leaves a colour alone; over 1 lifts a
 *  channel), applied by how far on the LAMPS are, so a cast belongs to the
 *  dark hours and the morning is the morning. Red is the breach's language
 *  and the walkers' eyes, so the blood moon is WINE — the road stays dark,
 *  the line stays the one pure red on the ground, and `npm run shots`
 *  measures the ball under it like any other hour. */
export type SkyVariantKind = 'clear' | 'blood' | 'frost';

export interface SkyVariant {
  /** the player's line for it, on the board's card; empty says nothing */
  line: string;
  key: [number, number, number];
  intensity: number;
  fill: [number, number, number];
  fog: [number, number, number];
  haze: [number, number, number];
  shadow: [number, number, number];
  mist: [number, number, number];
  bodies: [number, number, number];
}

/** THE LIGHT OF THE HOUR. A row is one moment of the day; `CONFIG.sky.frames`
 *  is the whole day as keyframes, and `render/sky.ts` blends between the two
 *  either side of the clock. A place says what stands where and what colour
 *  its lamps are; the sky says everything about the LIGHT — so the same
 *  street is a different picture at midnight and at nine. Every number here
 *  is written straight into a live light, a fog, a ramp or a uniform, which
 *  is what makes the clock free to turn every frame. */
export interface SkyDef {
  /** the clock, 0..24 */
  hour: number;
  /** THE KEY — moon or sun. `elevation` is degrees above the horizon and is
   *  what makes the shadows: low is long and raking, high is short and flat.
   *  `azimuth` is degrees around, 0 being straight down the arena from
   *  beyond the horde, 90 from the right — so a low azimuth backlights the
   *  horde and throws their shadows toward the player. Blended the short way
   *  round between frames.
   *
   *  THE TWO ARE NOT INDEPENDENT, and this is the rule the shadow map
   *  taught (2026-09-14; before it, nothing rendered the consequence). The
   *  set is a STREET CANYON: buildings 3.2–6.5 tall, set back 4.6 either
   *  side of a lane 9 wide. A key low in the sky and square ACROSS that
   *  canyon — azimuth near 90 or 270 — throws the near wall's shadow over
   *  the entire road, and then there is no sun in the picture at all,
   *  whatever the frame says its sun is doing. Sunrise was authored at
   *  11°/96 and came out as a second night.
   *
   *  So: the lower the key, the nearer its azimuth must run to the LANE'S
   *  OWN AXIS (0 or 180), where the light travels along the canyon and the
   *  walls shade their own side of it instead of all of it. Only a key high
   *  enough to clear the far wall can afford to come across. The day's arc
   *  still reads as an arc — 50 → 165 → 296 — it is simply a wider one. */
  key: { color: number; intensity: number; elevation: number; azimuth: number };
  fill: { sky: number; ground: number; intensity: number };
  /** THE MURK IN THE STREET: the colour of the air the horde walks out of,
   *  at road level. Not the same thing as `haze` and that is the point —
   *  one colour cannot both be the air in the lane and meet the sky without
   *  a seam, which is what it was being asked to do (`render/fog.ts`). */
  fog: number;
  /** …and THE HAZE the far end ends in, which IS the sky behind everything.
   *  The background is set to this, so whatever the murk resolves to up
   *  there has nothing to make an edge against. Keep it the value the top
   *  of the frame should be; keep `fog` the value the road should go. */
  haze: number;
  /** How far up the lane the murk takes to close, against `render.fog.depth`
   *  (see `render/fog.ts`). Under 1 brings it down the street toward the
   *  player, over 1 pushes it back. Night wants it close — the dark is the
   *  reveal — and day only a little further: what separates the two is the
   *  COLOUR of the murk, not how much of it there is. Aerial perspective is
   *  as strong at nine in the morning as it is at midnight. */
  fogSpan: number;
  /** The cel ramp's shade floor (see `render/cel.ts`). 0.45 is the soft
   *  read the kit was drawn with — shadows as colour; down near 0.25 the
   *  terminator hardens and the place turns eerie. */
  shade: number;
  /** how far on the place's lamps are, 0..1: their ground, their light on
   *  things, their halos and their lenses all take it */
  lamps: number;
  /** the colour of ground mist under this sky when no lamp is lighting it */
  mist: number;
  /** what a cast shadow MULTIPLIES the ground by at full darkness. Never
   *  black: blue by day and indigo at night is what makes a painted world
   *  read as painted (`render/shadow.ts`). */
  shadow: number;
  /** HOW THE HORDE READS UNDER THIS LIGHT. The colours in `zombies` (a
   *  kind's skin, an outfit's cloth) are the horde's identity and never change — an hour only declares the
   *  light it stands them in. `tint` MULTIPLIES, normalised so its own
   *  brightness is 1 and `gain` is the only brightness dial: that is the
   *  difference between a light and a wash. Blending toward a pale blue was
   *  tried first and turned the rot greens to grey-white, because mixing in
   *  white is exactly desaturation. Their EYES are unlit and take none of
   *  this at any hour, which keeps the horde legible when it is dark and is
   *  why `gain` can stay modest. */
  bodies: { tint: number; gain: number };
  /** HOW DARK THE KEY'S CAST SHADOW GETS, 0..1 (three's `shadow.intensity`),
   *  BY THE HOUR. 1 takes the key away completely and leaves the hemisphere
   *  fill, which IS a colour at every hour — so a shadow comes out blue by
   *  day and indigo at night without anything tinting it, the same rule
   *  `render/shadow.ts` states for the sprites. It was one number (0.86)
   *  for the whole day until 2026-09-16, and by day that was a slab: at
   *  noon the fill is bright and the world's shadows should be too, the
   *  way BotW's are — light, blue, and soft. Night keeps 0.86, since the
   *  dark is the reveal. The cel ramp's shade floor (`shade`) is a
   *  stylisation a cast shadow does not go through; a little deeper than
   *  the form shadow is right, too much reads as a hole in the road. */
  shadowStrength: number;
  /** …and how SOFT its edge is: the PENUMBRA'S RADIUS IN WORLD UNITS
   *  (2026-09-22). The stage turns it into three's `shadow.radius` through
   *  the fitted box's texel, so a phone's 1024 map and a desktop's 2048
   *  draw the same edge. Crisp under the moon, where a shadow reaching
   *  down the lane toward the player is the creepiest thing in the
   *  picture; wider by day under a sky, the way BotW's noon shadows are.
   *
   *  IT WAS IN TEXELS, AUTHORED 4.5–6.5, and that floor was not a taste —
   *  it was hiding two faults. At three's default of 1 the coarse map
   *  (5.5 cm a texel on a phone, the fixed box's) drew stair-steps on every
   *  edge; wider hid them, at the price of spreading three's five noisy
   *  taps over ten texels, which is where the grain came from. The fit
   *  (`render.keyShadow.fit`) cut a phone's texel to about half and the filter
   *  (`render/shadowmap.ts`) is smooth and still, so a crisp edge is
   *  affordable now — which is what moonlight casts. */
  shadowSoft: number;
}

/**
 * MIDNIGHT — moonlight and sodium, and the look THREE of the frames wear.
 *
 * The moon sits LOW (24°) and up the arena, a little to the left: the horde
 * is rim-lit as it comes on, and everything standing rakes a shadow down the
 * street toward the player, so a body's shadow arrives out of the fog before
 * the body does. `bodies` is a cool light on the horde's colours with a lift, so
 * the horde is not the darkest thing on a street full of lamps.
 *
 * It is authored ONCE because the clock WRAPS: the table has to restate the
 * night at 21:00 to blend back into midnight, and the small hours hold it
 * too. Written out three times, re-tuning the night meant remembering all
 * three — and the day the third was missed, dusk and midnight would have
 * been different nights with nothing on screen to say why (2026-09-20).
 */
const NIGHT_LOOK = {
  key: { color: 0xa9c4f2, intensity: 5.0, elevation: 24, azimuth: 352 },
  fill: { sky: 0x3a5584, ground: 0x14121a, intensity: 0.85 },
  fog: 0x080c18,
  haze: 0x0d1120,
  fogSpan: 0.85,
  shade: 0.32,
  lamps: 1,
  mist: 0x1e2436,
  shadow: 0x10183a,
  bodies: { tint: 0xdde5f7, gain: 1.3 },
  shadowStrength: 0.9, shadowSoft: 0.045,
};

const SKY_FRAMES: SkyDef[] = [
  { hour: 0, ...NIGHT_LOOK },
  // the small hours hold — the same night, the moon a little lower and
  // further round, and a touch more fill; the sky only starts to grey
  // after four
  {
    hour: 4.2,
    ...NIGHT_LOOK,
    key: { ...NIGHT_LOOK.key, elevation: 19, azimuth: 356 },
    fill: { ...NIGHT_LOOK.fill, intensity: 0.45 },
  },
  // PREDAWN — the moon is down and nothing has replaced it yet: a faint
  // grey-blue from everywhere, lamps still carrying the street
  {
    hour: 5.4,
    key: { color: 0x9aa6c8, intensity: 2.2, elevation: 14, azimuth: 20 },
    fill: { sky: 0x6c7aa0, ground: 0x1c1a1e, intensity: 3.3 },
    fog: 0x171a26,
    haze: 0x3c4459,
    fogSpan: 1,
    shade: 0.36,
    lamps: 1,
    mist: 0x3a3e4a,
    shadow: 0x1c2230,
    bodies: { tint: 0xd8dce8, gain: 1.08 },
    shadowStrength: 0.8, shadowSoft: 0.065,
  },
  // SUNRISE — a hard warm sun barely off the horizon, DOWN THE LANE and
  // a little to the right, so the horde is backlit walking out of it and
  // every shadow rakes straight at the player. The lamps are losing.
  //
  // It was 96° — square across the lane — and that is the frame the
  // canyon rule in `SkyDef.key` was written for: at 11° a 6.5-tall
  // facade 4.6 back throws 33 units, so across the lane meant the whole
  // road, and sunrise rendered as a second night. Down the lane is what
  // the geometry allows, and it is the better picture: a low sun on a
  // flat road gives it sin(12°) of itself whatever the azimuth, so the
  // road is dark at this hour no matter what — the drama has to come
  // from the silhouettes and the sky, and this is the aim that gives
  // both.
  {
    hour: 6.6,
    key: { color: 0xffb474, intensity: 5.2, elevation: 12, azimuth: 14 },
    fill: { sky: 0x8898c0, ground: 0x3a2c22, intensity: 3.8 },
    fog: 0x2a2a36,
    haze: 0xc09a86,
    fogSpan: 1.05,
    shade: 0.4,
    lamps: 0.35,
    mist: 0x525866,
    shadow: 0x283052,
    bodies: { tint: 0xffe4cc, gain: 1.0 },
    shadowStrength: 0.74, shadowSoft: 0.08,
  },
  // MORNING — the sun has colour still but is up; lamps are off and the
  // street is a street.
  //
  // THE DAY IS WARM LIGHT AND BLUE SHADOW, NOT GREY (2026-09-22). Every
  // daytime frame measured 11–18 % saturation on the lane — an overcast
  // street in a game with no weather — because each of its colours was a
  // grey with a lean: a cream key, a blue-GREY sky fill, a slate haze. BotW's
  // day is the other way round: a golden key, a sky fill that is SKY blue,
  // a warm bounce off the ground, and shadows that are a saturated blue
  // because the sky is what lights them. The road stays asphalt — the
  // Street's is a blue-grey, which is right for its moonlit nights and
  // pulls any warm light back to grey — so the SUN has to carry the frame:
  // a stronger, warmer key over a smaller, bluer fill, and the shadow a step
  // deeper, the contrast midday sun has. The 17:00 frame goes golden-hour
  // on the same rule, so the afternoon is an arc and not a fade.
  {
    hour: 8.5,
    key: { color: 0xffd49a, intensity: 6.4, elevation: 36, azimuth: 40 },
    fill: { sky: 0x80acf6, ground: 0x6e5a3c, intensity: 1.5 },
    fog: 0x3f5478,
    haze: 0xaecbee,
    fogSpan: 1.2,
    shade: 0.45,
    lamps: 0,
    mist: 0x51628a,
    shadow: 0x3550a8,
    bodies: { tint: 0xfff4e4, gain: 1.0 },
    shadowStrength: 0.62, shadowSoft: 0.1,
  },
  // DAY — high and white; short flat shadows
  {
    hour: 12,
    key: { color: 0xffe8c0, intensity: 6.2, elevation: 56, azimuth: 165 },
    fill: { sky: 0x8cbaf8, ground: 0x857150, intensity: 2.0 },
    fog: 0x5872a0,
    haze: 0xc6dcf6,
    fogSpan: 1.25,
    shade: 0.48,
    lamps: 0,
    mist: 0x5a6a90,
    shadow: 0x4462b8,
    bodies: { tint: 0xffffff, gain: 1.0 },
    shadowStrength: 0.62, shadowSoft: 0.13,
  },
  // MID-AFTERNOON — authored (2026-09-16), because the blend from noon to
  // five swung the key square across the canyon on its way round and a
  // facade's shadow crossed the whole lane. Kept high and nearer the
  // lane's axis, so the shadow is a strip along one kerb.
  {
    hour: 15,
    key: { color: 0xffdeae, intensity: 5.8, elevation: 44, azimuth: 300 },
    fill: { sky: 0x8ab6f4, ground: 0x80684a, intensity: 2.0 },
    fog: 0x546c98,
    haze: 0xc2d6f0,
    fogSpan: 1.22,
    shade: 0.47,
    lamps: 0,
    mist: 0x58688c,
    shadow: 0x405cb0,
    bodies: { tint: 0xffffff, gain: 1.0 },
    shadowStrength: 0.64, shadowSoft: 0.12,
  },
  // the afternoon runs the morning backward; the sun crosses to the left
  {
    hour: 17,
    key: { color: 0xffcc8c, intensity: 4.6, elevation: 26, azimuth: 325 },
    fill: { sky: 0x8ea4d8, ground: 0x6a5238, intensity: 2.0 },
    fog: 0x4c5274,
    haze: 0xd0bcb4,
    fogSpan: 1.2,
    shade: 0.44,
    lamps: 0,
    mist: 0x585a78,
    shadow: 0x3a3e88,
    bodies: { tint: 0xfff4e6, gain: 1.0 },
    shadowStrength: 0.64, shadowSoft: 0.1,
  },
  // DUSK — the lamps come on into a sky that is still not black
  {
    hour: 19,
    key: { color: 0xd8a890, intensity: 2.2, elevation: 12, azimuth: 330 },
    fill: { sky: 0x606c90, ground: 0x2a201c, intensity: 1.3 },
    fog: 0x1d1b26,
    haze: 0x4e4757,
    fogSpan: 1,
    shade: 0.36,
    lamps: 0.6,
    mist: 0x3c3846,
    shadow: 0x262038,
    bodies: { tint: 0xe8dcd8, gain: 1.05 },
    shadowStrength: 0.76, shadowSoft: 0.07,
  },
  // NIGHT again by nine, and it is the SAME object as midnight — that is
  // what makes the clock wrap without a seam
  { hour: 21, ...NIGHT_LOOK },
];

const SKY_VARIANTS: Record<SkyVariantKind, SkyVariant> = {
  clear: { line: '', key: [1, 1, 1], intensity: 1, fill: [1, 1, 1], fog: [1, 1, 1], haze: [1, 1, 1], shadow: [1, 1, 1], mist: [1, 1, 1], bodies: [1, 1, 1] },
  // WINE, not red: the moon a dusky rose, the sky plum, the murk and
  // the haze pulled toward maroon and kept dark, the shadows violet.
  // The breach line and the eyes keep pure red to themselves. The moon's
  // blue held up and its strength brought down on 2026-09-22: once the
  // night pass made the moon the street's main light, the old cast turned
  // the whole road crimson under the line it is meant to leave alone.
  blood: {
    line: 'A blood moon.',
    key: [1.05, 0.52, 0.72], intensity: 0.9, fill: [1.12, 0.58, 0.9], fog: [1.6, 0.65, 0.72], haze: [1.9, 0.6, 0.68],
    shadow: [1.4, 0.55, 0.78], mist: [1.4, 0.65, 0.72], bodies: [1.06, 0.9, 0.9],
  },
  // a hard cold moon: everything a step bluer and brighter, the murk
  // paler, the shadows deeper indigo — the night the frost came
  frost: {
    line: 'A hard frost.',
    key: [0.86, 0.98, 1.22], intensity: 1.12, fill: [0.85, 1.0, 1.28], fog: [0.95, 1.1, 1.35], haze: [0.85, 1.0, 1.3],
    shadow: [0.8, 0.92, 1.3], mist: [0.95, 1.08, 1.3], bodies: [0.9, 1.0, 1.1],
  },
};

/** THE DAY. Keyframes by hour, blended in `render/sky.ts`; a board opens
 *  at its encounter's `hour` and the clock runs on at `rate`. The run is
 *  authored to walk from night into morning — the first board is dark,
 *  the second sees the sun come up, the third is played by daylight.
 *
 *  Night is the picture the street was built for: the dark is the reveal,
 *  bodies walk out of black, the eyes carry the read. Day gives that up
 *  and has to earn its keep another way — a hard low sun across the lane
 *  at sunrise, and by morning a clean bright road the horde stands out on.
 *  The frames between are where the lamps die: halo first, then the
 *  ground, so a lamp reads as fading rather than being switched. */
export const SKY = {
  /** hours per second of play. 1/90 is about an hour a board — slow enough
   *  that nothing visibly moves, fast enough that a board opened before
   *  dawn ends in daylight. 0 freezes the clock. */
  rate: 1 / 90,
  frames: SKY_FRAMES,
  /** THE CAST A SPECIAL BRINGS (`SkyVariant`). It was drawn per DATE until
   *  2026-09-18 — a weighted roll, the whole night's — and a level you can
   *  learn cannot also be a different colour each time you walk it, so the
   *  weights went with the daily: a clear night is clear, and a cast now
   *  belongs to a special round you chose to walk into (`CONFIG.specials`).
   *  Authored against the night frames and gated by the lamps, so the
   *  morning is always the morning. */
  variants: SKY_VARIANTS,
};
