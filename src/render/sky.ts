// The light of the hour: `CONFIG.sky.frames` blended for wherever the clock is.
// No three, so `test/sky.test.ts` holds the day without a GPU. `scenery.ts` writes
// every field into lights and uniforms each frame; nothing is rebuilt.

import { CONFIG, type SkyDef, type SkyVariant, type SkyVariantKind } from '../config.ts';
import { smoothstep } from '../math.ts';
import { scaleHex } from './paint.ts';

const DEG = Math.PI / 180;

/** The direction toward the key from elevation and azimuth in degrees, into `out`.
 *  The floor clamps the light itself, not just its shadow camera, so a shadow never
 *  disagrees with its terminator. */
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
  /** how night it is: the hour's `lamps` before a board scales them, which every
   *  light that is not a lamp shows by, so a blackout's ball is as bright as any night's */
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

/** The studio's one light (`CONFIG.studio.sky`) as an hour of no place: the
 *  portraits are shot in it and the live hero is drawn in it, so a survivor
 *  reads the same at noon on the Street and in the Lodge's dark. No lamps, no
 *  night, no murk. */
export function studioSky(out: SkyState = createSkyState()): SkyState {
  const S = CONFIG.studio.sky;
  out.keyColor = S.key.color;
  out.keyIntensity = S.key.intensity;
  out.elevation = S.key.elevation;
  out.azimuth = S.key.azimuth;
  out.fillSky = S.fill.sky;
  out.fillGround = S.fill.ground;
  out.fillIntensity = S.fill.intensity;
  out.shade = S.shade;
  out.shadow = S.shadow;
  out.bodyTint = S.bodies.tint;
  out.bodyGain = S.bodies.gain;
  out.shadowStrength = S.shadowStrength;
  out.shadowSoft = S.shadowSoft;
  out.lamps = 0;
  out.night = 0;
  out.mist = 0;
  out.fog = 0x000000;
  out.haze = 0x000000;
  out.fogSpan = 1;
  return out;
}

const FRAMES = CONFIG.sky.frames;

/** the clock folded into one day, without adding 24 to a value already in it (5.4
 *  would become 5.399999999999999, a frame early) */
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

/** The state at `hour`: the frames either side, eased so the day rests on each
 *  authored look. A place may bring its own frames; one frame pins the sky. */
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

/** A special's cast over the hour's state, in place, by `gain` × how far on the
 *  lamps are: it belongs to the dark hours and leaves the morning untouched. */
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
