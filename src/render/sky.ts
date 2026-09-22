// THE LIGHT OF THE HOUR — blends `CONFIG.sky.frames` into one state for
// wherever the clock is. Imports no three, on purpose: colours are hex
// numbers blended channel by channel, and that is what lets
// `test/sky.test.ts` hold the whole day to its frames without a GPU.
//
// Every field here is written straight into a live light, a fog, the cel
// ramp or a uniform by `scenery.ts`, once a frame. Nothing is rebuilt when
// the hour moves — which is the whole reason the day is a table of numbers
// and not a table of scenes.

import { CONFIG, type SkyDef, type SkyVariant, type SkyVariantKind } from '../config.ts';
import { smoothstep } from '../math.ts';
import { scaleHex } from './paint.ts';

const DEG = Math.PI / 180;

/**
 * THE DIRECTION TOWARD THE KEY, from the hour's elevation and azimuth in
 * degrees — the one `Stage.aimKey` puts the light at and the one the ball's
 * shading is lit from, so a sphere's terminator agrees with every shadow.
 * The floor is the shadow map's, and it clamps the LIGHT rather than just
 * its camera: a shadow cast from a different angle than the one the shading
 * is lit from disagrees with its own terminator, which reads worse than a
 * slightly higher sun (`keyShadow.minElevation` has the argument; the
 * shipped frames are authored clear of it). Writes x, y, z into `out`.
 */
export function keyDirection(elevation: number, azimuth: number, out: { x: number; y: number; z: number }): void {
  const KS = CONFIG.render.keyShadow;
  const el = Math.max(KS.on ? KS.minElevation : 0, elevation) * DEG;
  const az = azimuth * DEG;
  out.x = Math.sin(az) * Math.cos(el);
  out.y = Math.sin(el);
  out.z = -Math.cos(az) * Math.cos(el);
}

export interface SkyState {
  keyColor: number;
  keyIntensity: number;
  elevation: number;
  azimuth: number;
  fillSky: number;
  fillGround: number;
  fillIntensity: number;
  fog: number;
  haze: number;
  fogSpan: number;
  shade: number;
  lamps: number;
  /** HOW NIGHT IT IS, 0..1: the hour's `lamps` before a board scales them
   *  (the blackout). What a light that is not a lamp — a ball, a fire, a lit
   *  shield — shows by: in a blackout the lamps go out and the dark does not
   *  get lighter, so the ball's light is exactly as strong as any night's,
   *  which is the special's whole line (2026-09-22; it read the scaled
   *  lamps until then, and a blackout ball lit the road at an eighth). */
  night: number;
  mist: number;
  shadow: number;
  bodyTint: number;
  bodyGain: number;
  /** how dark the key's cast shadow gets, and how soft its edge (`SkyDef`) */
  shadowStrength: number;
  shadowSoft: number;
}

export function createSkyState(): SkyState {
  return {
    keyColor: 0, keyIntensity: 0, elevation: 0, azimuth: 0,
    fillSky: 0, fillGround: 0, fillIntensity: 0,
    fog: 0, haze: 0, fogSpan: 1, shade: 0.45, lamps: 1, night: 1, mist: 0, shadow: 0, bodyTint: 0xffffff, bodyGain: 1,
    shadowStrength: 0.86, shadowSoft: 0.06,
  };
}

const FRAMES = CONFIG.sky.frames;

/** the clock folded into one day — without adding 24 to a value already in
 *  it, which puts 5.4 at 5.399999999999999 and one frame early */
export function wrapHour(h: number): number {
  const r = h % 24;
  return r < 0 ? r + 24 : r;
}

/** a hex colour blended channel by channel, in the space it was authored in */
export function mixHex(a: number, b: number, t: number): number {
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return (r << 16) | (g << 8) | bl;
}

/** …and an angle in degrees, the short way round */
export function mixAngle(a: number, b: number, t: number): number {
  const d = ((b - a + 540) % 360) - 180;
  return (((a + d * t) % 360) + 360) % 360;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * The state at `hour`. The two frames either side are found by walking the
 * table (it is nine rows; a search would be slower), and the blend between
 * them is EASED, so the day rests on each authored look for a moment rather
 * than passing straight through it — the frames are the pictures, and the
 * bits between are only how one becomes the next. A PLACE may bring frames
 * of its own (`SceneDef.sky`, 2026-09-22): a table of one is a pinned sky.
 */
export function skyAt(hour: number, out: SkyState, frames: readonly SkyDef[] = FRAMES): void {
  const h = wrapHour(hour);
  let i = frames.length - 1;
  for (let k = 0; k < frames.length; k++) {
    if (frames[k].hour > h) break;
    i = k;
  }
  const a = frames[i];
  const b = frames[(i + 1) % frames.length];
  // the last frame wraps to the first across midnight
  const h0 = a.hour;
  const h1 = b.hour <= h0 ? b.hour + 24 : b.hour;
  const hh = h < h0 ? h + 24 : h;
  const t = smoothstep((hh - h0) / Math.max(1e-6, h1 - h0));
  blend(a, b, t, out);
}

/**
 * THE NIGHT'S CAST (`CONFIG.sky.variants`) over the hour's state, in place:
 * every colour pulled toward its scaled self by `gain` × how far on the
 * lamps are — so the cast is the dark hours' and the morning is untouched,
 * whatever the night was. `clear` is every channel at 1 and costs the same
 * as any other, which keeps the path one path.
 */
export function castSky(kind: SkyVariantKind | undefined, out: SkyState, gain = 1): void {
  const v: SkyVariant = CONFIG.sky.variants[kind ?? 'clear'];
  const k = gain * out.lamps;
  if (k <= 0) return;
  out.keyColor = mixHex(out.keyColor, scaleHex(out.keyColor, v.key), k);
  out.keyIntensity = mix(out.keyIntensity, out.keyIntensity * v.intensity, k);
  out.fillSky = mixHex(out.fillSky, scaleHex(out.fillSky, v.fill), k);
  out.fog = mixHex(out.fog, scaleHex(out.fog, v.fog), k);
  out.haze = mixHex(out.haze, scaleHex(out.haze, v.haze), k);
  out.shadow = mixHex(out.shadow, scaleHex(out.shadow, v.shadow), k);
  out.mist = mixHex(out.mist, scaleHex(out.mist, v.mist), k);
  out.bodyTint = mixHex(out.bodyTint, scaleHex(out.bodyTint, v.bodies), k);
}

function blend(a: SkyDef, b: SkyDef, t: number, out: SkyState): void {
  out.keyColor = mixHex(a.key.color, b.key.color, t);
  out.keyIntensity = mix(a.key.intensity, b.key.intensity, t);
  out.elevation = mix(a.key.elevation, b.key.elevation, t);
  out.azimuth = mixAngle(a.key.azimuth, b.key.azimuth, t);
  out.fillSky = mixHex(a.fill.sky, b.fill.sky, t);
  out.fillGround = mixHex(a.fill.ground, b.fill.ground, t);
  out.fillIntensity = mix(a.fill.intensity, b.fill.intensity, t);
  out.shadowStrength = mix(a.shadowStrength, b.shadowStrength, t);
  out.shadowSoft = mix(a.shadowSoft, b.shadowSoft, t);
  out.fog = mixHex(a.fog, b.fog, t);
  out.haze = mixHex(a.haze, b.haze, t);
  out.fogSpan = mix(a.fogSpan, b.fogSpan, t);
  out.shade = mix(a.shade, b.shade, t);
  out.lamps = mix(a.lamps, b.lamps, t);
  out.night = out.lamps;
  out.mist = mixHex(a.mist, b.mist, t);
  out.shadow = mixHex(a.shadow, b.shadow, t);
  out.bodyTint = mixHex(a.bodies.tint, b.bodies.tint, t);
  out.bodyGain = mix(a.bodies.gain, b.bodies.gain, t);
}
