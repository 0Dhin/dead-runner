import { DataTexture, LinearFilter, PlaneGeometry, RGBAFormat } from 'three';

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
  const data = new Uint8Array(SIZE * SIZE * 4);
  const c = (SIZE - 1) / 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = Math.hypot(x - c, y - c) / c;
      // 1 at the centre to 0 at the rim, squared so the core stays tight and
      // the skirt stays faint — a linear ramp looks like a dinner plate
      const a = d >= 1 ? 0 : (1 - d) * (1 - d);
      const i = (y * SIZE + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const tex = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** A unit quad for that texture. Scale it to the radius you want. */
export const glowQuad = (): PlaneGeometry => new PlaneGeometry(2, 2);
