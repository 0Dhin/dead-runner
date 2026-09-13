// The cel look every prim shares — the dead kit's three soft-edged light
// bands, on WebGL 2's MeshToonMaterial instead of a TSL lighting model. The
// toon UV is dotNL·0.5+0.5, so the ramp's own linear filtering IS the band
// softness: painterly, not posterised. Shade is LIFTED (0.45, never black):
// shadows read as colour. The cool side is not in the material — banding
// only quantises the key light; the hemisphere fill colours the shade bands.

import { DataTexture, LinearFilter, MeshToonMaterial, RedFormat } from 'three';

const RAMP_TEXELS = [
  0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 0.45, // back hemisphere: flat shade
  0.45, 0.62, // shade → mid
  0.78, 0.78, // mid band
  0.9, // mid → lit
  1.0, 1.0, 1.0, // full sun
];

let ramp: DataTexture | null = null;

export function makeCelRamp(): DataTexture {
  if (ramp) return ramp;
  const data = new Uint8Array(RAMP_TEXELS.map((v) => Math.round(v * 255)));
  ramp = new DataTexture(data, RAMP_TEXELS.length, 1, RedFormat);
  ramp.minFilter = LinearFilter;
  ramp.magFilter = LinearFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

export function makeCelMaterial(): MeshToonMaterial {
  return new MeshToonMaterial({ color: 0xffffff, gradientMap: makeCelRamp() });
}
