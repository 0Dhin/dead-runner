import { PlaneGeometry, type DataTexture } from 'three';
import { alphaTexture } from './paint.ts';

/**
 * The soft round falloff every glowing thing in the game is made of.
 *
 * A uniformly transparent shell does NOT read as light — it reads as a
 * translucent solid, because its edge is as bright as its middle. Light needs
 * falloff, and the render budget forbids a post-processing bloom pass, so the
 * falloff is a texture: one small radial ramp, drawn additively on a quad that
 * faces the fixed camera.
 *
 * Sharing one texture and one geometry is also what keeps the ball variants a
 * SET. They differ by hue and size; the shape of the light is the same.
 */
const SIZE = 64;

export function glowTexture(): DataTexture {
  const c = (SIZE - 1) / 2;
  return alphaTexture(SIZE, (x, y) => {
    const d = Math.hypot(x - c, y - c) / c;
    // 1 at the centre to 0 at the rim, squared so the core stays tight and
    // the skirt stays faint — a linear ramp looks like a dinner plate
    return d >= 1 ? 0 : (1 - d) * (1 - d);
  });
}

/** A unit quad for that texture. Scale it to the radius you want. */
export const glowQuad = (): PlaneGeometry => new PlaneGeometry(2, 2);
