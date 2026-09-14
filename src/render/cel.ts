// The cel look every prim shares — the dead kit's three soft-edged light
// bands, on WebGL 2's MeshToonMaterial instead of a TSL lighting model. The
// toon UV is dotNL·0.5+0.5, so the ramp's own linear filtering IS the band
// softness: painterly, not posterised. The cool side is not in the material —
// banding only quantises the key light; the hemisphere fill colours the shade
// bands.
//
// Shade is LIFTED off black, and HOW FAR is the scene's to say (`shade` in
// its row): 0.45 is the soft read the kit was drawn with, where shadows are
// colour rather than absence; down near 0.25 the terminator hardens and the
// place turns eerie. The band SHAPE is fixed and the floor slides under it,
// so a scene changes the mood without redrawing the ramp.
//
// One ramp texture, shared by every cel material in the game — the horde's
// and the set's — so setting it once keeps bodies and street in the same
// light. It is sixteen texels; rewriting it per scene costs nothing.

import { DataTexture, LinearFilter, MeshToonMaterial, RedFormat } from 'three';

/** each band as a fraction of the way from the shade floor to full light */
const BANDS = [
  0, 0, 0, 0, 0, 0, 0, 0, // back hemisphere: flat shade
  0, 0.31, // shade → mid
  0.6, 0.6, // mid band
  0.82, // mid → lit
  1, 1, 1, // full sun
];

const data = new Uint8Array(BANDS.length);
const ramp = new DataTexture(data, BANDS.length, 1, RedFormat);
ramp.minFilter = LinearFilter;
ramp.magFilter = LinearFilter;
ramp.generateMipmaps = false;

/** Slide the shade floor. Called once per scene; affects every cel material. */
export function setCelShade(shade: number): void {
  for (let i = 0; i < BANDS.length; i++) data[i] = Math.round((shade + (1 - shade) * BANDS[i]) * 255);
  ramp.needsUpdate = true;
}
setCelShade(0.45);

export function makeCelMaterial(): MeshToonMaterial {
  return new MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
}
