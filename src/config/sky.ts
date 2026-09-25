/** The sky: the hour's light as keyframes, and the casts a special round
 *  lays over it. A cast is per-channel multipliers on the hour's colours
 *  ([1, 1, 1] leaves a colour alone), applied by how far on the lamps are,
 *  so it belongs to the dark hours. Red is the breach line's and the eyes',
 *  so the blood moon is wine. See docs/systems/render-light.md. */
export type SkyVariantKind = 'clear' | 'blood' | 'frost';

export interface SkyVariant {
  key: [number, number, number];
  intensity: number;
  fill: [number, number, number];
  fog: [number, number, number];
  haze: [number, number, number];
  shadow: [number, number, number];
  mist: [number, number, number];
  bodies: [number, number, number];
}

/** One moment of the day. `render/sky.ts` blends the two frames either
 *  side of the clock; every number goes straight into a live light, fog,
 *  ramp or uniform. */
export interface SkyDef {
  /** the clock, 0..24 */
  hour: number;
  /** The moon or the sun. `elevation` is degrees above the horizon;
   *  `azimuth` is degrees around, 0 down the arena from beyond the horde,
   *  90 from the right, blended the short way round. The two are tied: the
   *  set is a street canyon, and a low key near 90 or 270 throws a facade's
   *  shadow over the whole road — the lower the key, the nearer its azimuth
   *  runs to the lane's axis (0 or 180). */
  key: { color: number; intensity: number; elevation: number; azimuth: number };
  fill: { sky: number; ground: number; intensity: number };
  /** the murk's colour at road level — the air the horde walks out of */
  fog: number;
  /** the colour the far end and everything high resolve to, and the
   *  background. Not `fog`: one colour cannot be both without a seam. */
  haze: number;
  /** how far up the lane the murk takes to close, × `render.fog.depth`;
   *  under 1 brings it toward the player */
  fogSpan: number;
  /** the cel ramp's shade floor (`render/cel.ts`): 0.45 soft, near 0.25 hard */
  shade: number;
  /** how far on the place's lamps are, 0..1: their ground, their light on
   *  things, their halos and their lenses all take it */
  lamps: number;
  /** the colour of ground mist under this sky when no lamp is lighting it */
  mist: number;
  /** what a cast shadow multiplies the ground by at full darkness — a
   *  colour, never black (`render/shadow.ts`) */
  shadow: number;
  /** the light the horde stands in: `tint` multiplies their colours,
   *  normalised to a brightness of 1, and `gain` is the only brightness
   *  dial. The eyes take none of it. */
  bodies: { tint: number; gain: number };
  /** how dark the key's cast shadow gets, 0..1 (three's `shadow.intensity`);
   *  at 1 the hemisphere fill is what is left, so a shadow is still a colour */
  shadowStrength: number;
  /** the penumbra's radius in world units; the stage converts it to texels
   *  through the fitted box, so every screen draws the same edge */
  shadowSoft: number;
}

/**
 * Midnight: a low moon up the lane (every body's shadow rakes toward the
 * player) and sodium pools. Written once because the clock wraps — 00:00,
 * the small hours and 21:00 all wear it, and three copies drift apart.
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
  // the small hours: the moon lower and further round, less fill
  {
    hour: 4.2,
    ...NIGHT_LOOK,
    key: { ...NIGHT_LOOK.key, elevation: 19, azimuth: 356 },
    fill: { ...NIGHT_LOOK.fill, intensity: 0.45 },
  },
  // predawn: the moon is down, a faint grey-blue from everywhere, the
  // lamps still carrying the street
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
  // sunrise: a hard warm sun barely up, down the lane (the canyon rule),
  // so the horde is backlit and every shadow rakes at the player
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
  // morning: lamps off. The day is warm light and blue shadow — a golden
  // key over a sky-blue fill — and the sun carries the frame, because the
  // Street's blue-grey asphalt pulls warm light back to grey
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
  // noon: high and white, short flat shadows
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
  // mid-afternoon, authored so the blend from noon to five never swings
  // the key across the canyon: high and near the lane's axis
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
  // golden hour: the morning run backward, the sun crossed to the left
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
  // dusk: the lamps come on into a sky that is still not black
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
  // night by nine, the same object as midnight, so the clock wraps seamlessly
  { hour: 21, ...NIGHT_LOOK },
];

const SKY_VARIANTS: Record<SkyVariantKind, SkyVariant> = {
  clear: { key: [1, 1, 1], intensity: 1, fill: [1, 1, 1], fog: [1, 1, 1], haze: [1, 1, 1], shadow: [1, 1, 1], mist: [1, 1, 1], bodies: [1, 1, 1] },
  // wine, not red: a dusky rose moon, a plum sky, the murk maroon and
  // dark, violet shadows. The moon keeps some blue and loses strength, or
  // the moonlit road turns crimson under the breach line.
  blood: {
    key: [1.05, 0.52, 0.72], intensity: 0.9, fill: [1.12, 0.58, 0.9], fog: [1.6, 0.65, 0.72], haze: [1.9, 0.6, 0.68],
    shadow: [1.4, 0.55, 0.78], mist: [1.4, 0.65, 0.72], bodies: [1.06, 0.9, 0.9],
  },
  // a hard cold moon: a step bluer and brighter, the murk paler, the
  // shadows deeper indigo
  frost: {
    key: [0.86, 0.98, 1.22], intensity: 1.12, fill: [0.85, 1.0, 1.28], fog: [0.95, 1.1, 1.35], haze: [0.85, 1.0, 1.3],
    shadow: [0.8, 0.92, 1.3], mist: [0.95, 1.08, 1.3], bodies: [0.9, 1.0, 1.1],
  },
};

/** The day. A board opens at its encounter's `hour` and the clock runs on
 *  at `rate`; the frames between dusk and morning are where the lamps die,
 *  halo first and then the ground. */
export const SKY = {
  /** hours per second of play; 1/90 is about an hour a board. 0 freezes it. */
  rate: 1 / 90,
  frames: SKY_FRAMES,
  /** the cast a special brings (`CONFIG.specials`); a clear night is clear */
  variants: SKY_VARIANTS,
};
