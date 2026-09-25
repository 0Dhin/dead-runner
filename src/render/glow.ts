import { PlaneGeometry, type DataTexture } from 'three';
import { alphaTexture } from './paint.ts';

/**
 * The soft round falloff every glow is drawn with: a radial ramp on an additive
 * quad, since there is no bloom pass. Every ball row shares it, so rows differ
 * by hue and size and never by the shape of the light.
 */
const SIZE = 64;

export function glowTexture(): DataTexture {
  const c = (SIZE - 1) / 2;
  return alphaTexture(SIZE, (x, y) => {
    const d = Math.hypot(x - c, y - c) / c;
    // 1 at the centre to 0 at the rim, squared so the core stays tight and the
    // skirt faint — a linear ramp looks like a dinner plate
    return d >= 1 ? 0 : (1 - d) * (1 - d);
  });
}

/** A unit quad for that texture. Scale it to the radius you want. */
export const glowQuad = (): PlaneGeometry => new PlaneGeometry(2, 2);
