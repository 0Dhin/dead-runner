// The hour's light on a body: the one colour the horde's looks and the bearer's
// palette are both multiplied by (`Puppets.light`, the rig's `relight`) — the
// sky's `bodies` row, normalised so its gain is the only brightness dial. A kind's
// hue through the moon is per pixel in `cel.ts`; a palette counter-tint here
// would turn every body orange under a lamp.

import type { Color } from 'three';
import type { SkyState } from './sky.ts';

/** the multiplier for a body's colours at this hour, into `out` (linear) */
export function bodyLight(sky: SkyState, out: Color): Color {
  out.set(sky.bodyTint);
  return out.multiplyScalar(sky.bodyGain / Math.max(1e-4, (out.r + out.g + out.b) / 3));
}
