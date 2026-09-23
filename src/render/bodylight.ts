// THE HOUR'S LIGHT ON A BODY — one colour the horde's looks and the
// bearer's palette are multiplied by (`Puppets.light`, the rig's `relight`),
// so the two are always the same world: the sky's `bodies` row, normalised
// so its gain is the only brightness dial. It was written out twice, once
// per rig, until the character pass (2026-09-23).
//
// What the character pass added is NOT here: a kind's hue kept through the
// moon is a per-pixel matter (`cel.ts`, `render.character.hue`), because what the
// camera sees of a walker at night is its SHADE side — the moon is up the
// lane behind it — and the shade is tinted by the hour's shadow hue, which
// no palette can divide back out without turning every body orange the
// moment it walks under a lamp.

import type { Color } from 'three';
import type { SkyState } from './sky.ts';

/** the multiplier for a body's colours at this hour, into `out` (linear) */
export function bodyLight(sky: SkyState, out: Color): Color {
  out.set(sky.bodyTint);
  return out.multiplyScalar(sky.bodyGain / Math.max(1e-4, (out.r + out.g + out.b) / 3));
}
