// The cel look every prim shares — the dead kit's three soft-edged light
// bands, on WebGL 2's MeshToonMaterial instead of a TSL lighting model. The
// toon UV is dotNL·0.5+0.5, so the ramp's own linear filtering IS the band
// softness: painterly, not posterised. The cool side is not in the material —
// banding only quantises the key light; the hemisphere fill colours the shade
// bands.
//
// Shade is LIFTED off black, and HOW FAR is the hour's to say (`shade` in
// its sky frame): 0.45 is the soft read the kit was drawn with, where shadows
// are colour rather than absence; down near 0.25 the terminator hardens and
// the place turns eerie. The band SHAPE is fixed and the floor slides under
// it, so the sky changes the mood without redrawing the ramp.
//
// One ramp texture, shared by every cel material in the game — the horde's
// and the set's — so setting it once keeps bodies and street in the same
// light. It is sixteen texels; rewriting it every frame costs nothing.
//
// LAMP LIGHT is the one thing added to three's toon. A real lamp is not a
// GPU light here (see `set/light.ts`): what lands on a thing is a float per
// instance, `lampLight`, which the patch below turns into emission — the
// thing's own colour times the lamps' colour times that float. Emission and
// not a brighter albedo, because a lamp has to light the SHADE side of a body
// that walks under it, and albedo can only scale what the key already gave.
// The float is written every frame for the horde and once for the props.
//
// THE BALLS' LIGHT (2026-09-16) is the same idea with a colour: `glowLight`,
// a vec3 per instance, added as emission the same way. A ball is a light
// that moves through the street, and a body it passes has to brighten in
// the ball's own colour or the ball is a sticker on the picture. Written
// every frame for the horde and the bearer; zero on the props.
//
// AND EACH HAS A DIRECTION (`lampDir`, `glowDir`, a vec3 per instance, in
// world space): the lamp term is shaded by the face through the SAME ramp
// the key uses, so the kerb side of a barricade and the lamp side of a
// walker light up and the far side keeps the shade floor — the bounce. A
// light that lands on every face alike is paint; this is what makes the
// orange on a thing read as light falling on it, for the price of one more
// attribute. A GPU point light would give the same and cost every pixel.
//
// FOLIAGE IS LIT BY ITS CROWN (2026-09-18, after the dead kit's tree). A
// leaf box carries the CROWN it belongs to — a centre and a vertical aspect —
// and the vertex shader replaces the box's own normal with the ellipsoid's
// at that vertex. It is the classic foliage trick: a heap of cards (or
// boxes) each lit by its own faces is a heap; the same heap shaded with the
// crown's surface normal is one volume with a light side and a shade side
// under the cel ramp, and the moon, the lamps and the ball grade across it.
// The same attributes carry a SWAY — phase and reach — done here on the
// vertex, in world units, sheared up the box's height, so a crown moves on
// the wind without a matrix write. Two attributes per instance, zero on
// everything that is not a leaf, and no new draw.

import {
  type BufferGeometry, Color, DataTexture, DynamicDrawUsage, InstancedBufferAttribute, LinearFilter, MeshToonMaterial, RedFormat, ShaderChunk,
  Vector2, Vector3,
} from 'three';
import { CONFIG } from '../config.ts';
import { bindHaze } from './fog.ts';
import { SHAPE_NORMAL, SHAPE_PARS, SHAPE_POSITION } from './shapebox.ts';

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

/** THE SHADE HAS A HUE (2026-09-17). BotW's painter's move: a shadow is a
 *  different COLOUR, not a darker one — noon shade runs blue, dusk violet.
 *  The ramp used to be a grey lift; now its dark end pulls toward the
 *  hour's own shadow hue (`SkyDef.shadow`, the same colour the sprite
 *  shadows are drawn in, normalised so it is hue only) and blends to white
 *  at the lit end. The hemisphere fill still colours the shade bands; this
 *  tints the KEY's own terminator, which is where the eye reads it. */
const SHADE_HUE = { value: new Color(1, 1, 1) };
const SHADE_FLOOR = { value: 0.45 };
/** THE GROUNDING (`set.grounding`): everything cel-lit darkens toward the
 *  shade hue over its last half-unit above the road — painted contact
 *  occlusion, the other half of why BotW props sit IN their world. */
const GROUND_K = { value: 0 };
const GROUND_H = { value: 0.5 };

let shadeNow = -1;

/** Slide the shade floor. Affects every cel material; a no-op if unchanged. */
export function setCelShade(shade: number): void {
  if (shade === shadeNow) return;
  shadeNow = shade;
  SHADE_FLOOR.value = shade;
  for (let i = 0; i < BANDS.length; i++) data[i] = Math.round((shade + (1 - shade) * BANDS[i]) * 255);
  ramp.needsUpdate = true;
}
setCelShade(0.45);

/** the lamps' colour on things, gain folded in — one uniform, every cel material */
const LAMP_TINT = { value: new Color(0, 0, 0) };
/** …and the rim: the sky's colour on every face edge-on to the camera */
const RIM_COLOR = { value: new Color(0, 0, 0) };
const RIM_POWER = { value: 3 };

export function setLampTint(c: Color): void {
  LAMP_TINT.value.copy(c);
}

export function setRim(c: Color, power: number): void {
  RIM_COLOR.value.copy(c);
  RIM_POWER.value = power;
}

export function setShadeHue(c: Color): void {
  const mean = Math.max(1e-4, (c.r + c.g + c.b) / 3);
  SHADE_HUE.value.copy(c).multiplyScalar(1 / mean);
}

export function setGrounding(k: number, h: number): void {
  GROUND_K.value = k;
  GROUND_H.value = Math.max(1e-3, h);
}

/** THE WIND the foliage sways on: the set's clock in beats (`set.foliage.
 *  swayHz` folded in by the caller) and its gust — one uniform, every cel
 *  material, written once a frame by `scenery.update`. */
const WIND = { value: new Vector2(0, 0) };
export function setWind(beat: number, gust: number): void {
  WIND.value.set(beat, gust);
}

/** THE CHARACTER LIGHT's numbers (`render.character`), as uniforms every
 *  character material shares — the rim, the terminator, the ramp, the hue */
const CH = CONFIG.render.character;
const CHAR_RIM = { value: new Vector3(CH.rim.gain, CH.rim.power, CH.rim.tint) };
const CHAR_TERM = { value: new Vector2(CH.terminator.width, CH.terminator.sat) };
const CHAR_WARM = { value: new Vector3(CH.terminator.warm[0], CH.terminator.warm[1], CH.terminator.warm[2]) };
const CHAR_RAMP = { value: new Vector2(CH.ramp.from, CH.ramp.to) };
const CHAR_RAMP_K = { value: new Vector2(CH.ramp.low, CH.ramp.high) };
/** how far a character's lit colour is pulled back to its own hue (at the
 *  same brightness): `render.character.hue.keep` × how night it is, written
 *  with the hour's other cel state (`scenery.ts`, the studio) */
const CHAR_HUE = { value: 0 };
export function setCharacterHue(k: number): void {
  CHAR_HUE.value = k;
}

/** THE TOON LIGHT, for a character (2026-09-23): three's own
 *  `lights_toon_pars_fragment` with its direct term replaced — the rim and
 *  the terminator added (`render.character`) — rather than a copy of the
 *  chunk to drift from three's. `vCelKind` says what the surface is: 0 an
 *  object (a shield's plank: none of it), 1 cloth, 2 skin. */
const TOON_DIRECT = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
const CHARACTER_DIRECT = /* glsl */ `
	vec3 dc = material.diffuseColor;
	float character = min( vCelKind, 1.0 );
	if ( character > 0.0 ) {
		float dotNL = dot( geometryNormal, directLight.direction );
		// the terminator: saturated where the light turns, warmed on skin
		float band = ( 1.0 - smoothstep( 0.0, uCharTerm.x, abs( dotNL ) ) ) * character;
		float l = dot( dc, CEL_LUMA );
		vec3 rich = max( vec3( l ) + ( dc - vec3( l ) ) * ( 1.0 + uCharTerm.y ), vec3( 0.0 ) );
		rich *= mix( vec3( 1.0 ), uCharWarm, clamp( vCelKind - 1.0, 0.0, 1.0 ) );
		dc = mix( dc, rich, band );
		// the rim: the key on the edges that face it and turn from the lens
		float fres = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), uCharRim.y );
		float lit = smoothstep( -0.05, 0.45, dotNL );
		reflectedLight.directDiffuse += directLight.color * ( fres * lit * uCharRim.x * character ) * BRDF_Lambert( mix( vec3( 1.0 ), material.diffuseColor, uCharRim.z ) );
	}
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( dc );`;
const CHARACTER_TOON = (() => {
  const src = ShaderChunk.lights_toon_pars_fragment;
  if (!src.includes(TOON_DIRECT)) throw new Error('cel.ts: three\'s toon direct term has moved — re-read lights_toon_pars_fragment before patching it');
  return src.replace(TOON_DIRECT, CHARACTER_DIRECT);
})();

/** the character light's fragment declarations: its uniforms, and the
 *  luma weights its terminator and its hue share */
const CHARACTER_PARS = `
uniform vec3 uCharRim;
uniform vec2 uCharTerm;
uniform vec3 uCharWarm;
uniform vec2 uCharRamp;
uniform vec2 uCharRampK;
uniform float uCharHue;
const vec3 CEL_LUMA = vec3( 0.2126, 0.7152, 0.0722 );`;

/** A CEL MATERIAL, and what it is for. A `character` (the horde, the
 *  bearer) takes the shaped box (`shapebox.ts`: a taper and a bevel per
 *  instance, the geometry's `inset` and an instanced `shape`, whose fourth
 *  number says what the surface is) and the character light
 *  (`render.character`), and has no foliage — the crown and the sway are
 *  the set's leaves', and compiling them out keeps a character's vertex
 *  attributes at 13 of the 16 WebGL2 promises. The set takes the rest. */
export interface CelOptions {
  character?: boolean;
}

/** THE KIND'S HUE THROUGH THE MOON, in LINEAR light, before three
 *  tone-maps and encodes (`aomap_fragment` is the last chunk before
 *  `outgoingLight` is summed), and on the REFLECTED light only: the lit
 *  colour pulled back toward the surface's own hue at the brightness the
 *  light gave it, while the lamps, the balls' glow and the breach line's red
 *  — emission — keep their colour on a body. The first cut ran it after
 *  tone mapping, on encoded colour against a linear albedo, and took the
 *  emission with it (found in review, 2026-09-23). */
const CHARACTER_HUE = /* glsl */ `
{
	vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	float lum = dot( lit, CEL_LUMA );
	vec3 own = diffuseColor.rgb / max( dot( diffuseColor.rgb, CEL_LUMA ), 0.02 );
	reflectedLight.directDiffuse = mix( lit, own * lum, uCharHue * min( vCelKind, 1.0 ) );
	reflectedLight.indirectDiffuse = vec3( 0.0 );
}`;

/** THE RAMP, the legs a little darker than the head, is PAINT over the
 *  finished pixel, like the grounding beside it — on purpose, and measured:
 *  moved before tone mapping with the hue, the darkening a knee-height
 *  highlight took was half undone by the tone curve's shoulder, and the
 *  bearer out-shone the Rift in the noon ball test (0.96 against 0.94). */
const CHARACTER_RAMP = /* glsl */ `
gl_FragColor.rgb *= mix( 1.0, mix( uCharRampK.x, uCharRampK.y, smoothstep( uCharRamp.x, uCharRamp.y, vWorldY ) ), min( vCelKind, 1.0 ) );`;

/** THE SET'S LEAVES, which a character never is: the crown a leaf box is
 *  lit by and its sway (see the header) */
const FOLIAGE_PARS = 'attribute vec4 crown;\nattribute vec3 leaf;';

export function makeCelMaterial(opts: CelOptions = {}): MeshToonMaterial {
  const m = new MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
  const character = opts.character === true;
  // THE DEFINE IS THE PROGRAM'S KEY: three folds a material's defines into
  // its program cache key, so a character's program is never handed to a
  // prop that shares this hook's source
  if (character) m.defines = { ...m.defines, CEL_CHARACTER: '' };
  m.onBeforeCompile = (shader) => {
    // Setting our own shadows `Material.prototype`'s, which is where the fog
    // chunk's second colour is bound (`render/fog.ts`). Forget this and the
    // murk still works and the HAZE reads black, so the far end of anything
    // cel-shaded goes to a hole. Every material with its own hook owes this.
    bindHaze(shader);
    shader.uniforms.uLampTint = LAMP_TINT;
    shader.uniforms.uRimColor = RIM_COLOR;
    shader.uniforms.uRimPower = RIM_POWER;
    shader.uniforms.uShadeHue = SHADE_HUE;
    shader.uniforms.uShadeFloor = SHADE_FLOOR;
    shader.uniforms.uGroundK = GROUND_K;
    shader.uniforms.uGroundH = GROUND_H;
    shader.uniforms.uWind = WIND;
    shader.uniforms.uCharRim = CHAR_RIM;
    shader.uniforms.uCharTerm = CHAR_TERM;
    shader.uniforms.uCharWarm = CHAR_WARM;
    shader.uniforms.uCharRamp = CHAR_RAMP;
    shader.uniforms.uCharRampK = CHAR_RAMP_K;
    shader.uniforms.uCharHue = CHAR_HUE;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lampLight;\nattribute vec3 lampDir;\nattribute vec3 glowLight;\nattribute vec3 glowDir;\nuniform vec2 uWind;\nvarying float vLampLight;\nvarying vec3 vLampDir;\nvarying vec3 vGlowLight;\nvarying vec3 vGlowDir;\nvarying float vWorldY;\nvarying float vCelKind;\n#ifdef CEL_CHARACTER\n' + SHAPE_PARS + '\n#else\n' + FOLIAGE_PARS + '\n#endif')
      // THE SHAPED BOX's normals, through the taper's own map (`shapebox.ts`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef CEL_CHARACTER\n' + SHAPE_NORMAL + '\n#endif')
      // THE CROWN'S NORMAL: a leaf box's vertex takes the normal of the
      // crown ellipsoid at that vertex (the box's world position against the
      // crown's centre, the vertical squashed by the aspect), blended over
      // the box's own by `leaf.x`. In view space like everything three
      // shades with; the view matrix has no scale, so its rotation is the
      // whole conversion. Before `normal_vertex`, which is where `vNormal`
      // is taken — so the fragment's rim, the key and the lamp faces all
      // see the crown and none of them sees a box.
      .replace('#include <normal_vertex>', '#if defined(USE_INSTANCING) && !defined(CEL_CHARACTER)\nif (leaf.x > 0.0) {\n\tvec3 crownD = (modelMatrix * (instanceMatrix * vec4(position, 1.0))).xyz - crown.xyz;\n\tcrownD.y /= max(1e-3, crown.w * crown.w);\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), mat3(viewMatrix) * normalize(crownD), leaf.x));\n}\n#endif\n#include <normal_vertex>')
      // the directions come in world space and the fragment shades in view
      // space, like three's own lights; the view matrix's rotation is the
      // whole of the difference.
      // THE SWAY: a leaf box SHEARS up the wind — a slow swell under a beat
      // and its overtone, kicked by the gust — by `leaf.z` world units at
      // its top and nothing at its foot, so a crown leans rather than
      // slides. The offset is stated in the world (up the lane, a little
      // across) and taken back through the instance's own basis, so a
      // yawed box leans the same way as its neighbour.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef CEL_CHARACTER\n' + SHAPE_POSITION + '\nvCelKind = shape.w;\n#else\nvCelKind = 0.0;\n#endif\n#if defined(USE_INSTANCING) && !defined(CEL_CHARACTER)\nif (leaf.z > 0.0) {\n\tfloat swell = 0.7 + 0.3 * sin(uWind.x * 0.31 + leaf.y * 0.7);\n\tfloat sw = (sin(uWind.x + leaf.y) + 0.35 * sin(uWind.x * 2.7 + leaf.y * 1.3)) * swell * (1.0 + uWind.y);\n\tvec3 swayW = vec3(0.35, 0.0, -1.0) * (leaf.z * sw * (position.y + 0.5));\n\tmat3 im = mat3(instanceMatrix);\n\ttransformed += (transpose(im) * swayW) / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));\n}\n#endif\nvLampLight = lampLight;\nvGlowLight = glowLight;\nvLampDir = mat3(viewMatrix) * lampDir;\nvGlowDir = mat3(viewMatrix) * glowDir;\nvec3 celWp = transformed;\n#ifdef USE_INSTANCING\ncelWp = (instanceMatrix * vec4(celWp, 1.0)).xyz;\n#endif\nvWorldY = (modelMatrix * vec4(celWp, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLampLight;\nvarying vec3 vLampDir;\nvarying vec3 vGlowLight;\nvarying vec3 vGlowDir;\nvarying float vWorldY;\nvarying float vCelKind;\nuniform vec3 uLampTint;\nuniform vec3 uRimColor;\nuniform float uRimPower;\nuniform vec3 uShadeHue;\nuniform float uShadeFloor;\nuniform float uGroundK;\nuniform float uGroundH;\n#ifdef CEL_CHARACTER' + CHARACTER_PARS + '\n#endif')
      // THE CHARACTER LIGHT: three's toon direct term, with a rim and a
      // terminator (`CHARACTER_TOON`); everything else keeps three's own
      .replace('#include <lights_toon_pars_fragment>', character ? CHARACTER_TOON : '#include <lights_toon_pars_fragment>')
      // THE TINTED RAMP: three's chunk returns a grey band; this one pulls
      // the dark end toward the hour's shadow hue and blends to white at
      // full light — warm light, cool shadow, per material, for free. The
      // lamp/glow face terms keep the SCALAR band (celBand): a lamp's
      // bounce shaded by a blue-tinted ramp would blue the lamp.
      .replace('#include <gradientmap_pars_fragment>', 'uniform sampler2D gradientMap;\nfloat celBand(const in vec3 normal, const in vec3 lightDirection) {\n\tfloat dotNL = dot(normal, lightDirection);\n\treturn texture2D(gradientMap, vec2(dotNL * 0.5 + 0.5, 0.0)).r;\n}\nvec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) {\n\tfloat v = celBand(normal, lightDirection);\n\tfloat w = clamp((v - uShadeFloor) / max(1e-3, 1.0 - uShadeFloor), 0.0, 1.0);\n\treturn v * mix(uShadeHue, vec3(1.0), w);\n}')
      // the grounding, just before the fog has its say
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb *= mix(vec3(1.0), uShadeHue * 0.8, (1.0 - smoothstep(0.0, uGroundH, vWorldY)) * uGroundK);\n#ifdef CEL_CHARACTER' + CHARACTER_RAMP + '\n#endif\n#include <fog_fragment>')
      // THE KIND'S HUE, in linear light, on the reflected light alone
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#ifdef CEL_CHARACTER' + CHARACTER_HUE + '\n#endif')
      // each light shaded by the face it lands on through the toon ramp —
      // the shade floor is the bounce, so the far side is never black
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat lampFace = celBand(normal, normalize(vLampDir + vec3(0.0, 1e-4, 0.0)));\nfloat glowFace = celBand(normal, normalize(vGlowDir + vec3(0.0, 1e-4, 0.0)));\ntotalEmissiveRadiance += diffuseColor.rgb * (uLampTint * vLampLight * lampFace + vGlowLight * glowFace);')
      // the rim: on a box it is the sides — the faces the camera sees
      // edge-on — lit by the sky, and half-tinted by the thing's own colour
      // so a dark coat gets a dark-blue edge and not a white one
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat rim = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), uRimPower);\nreflectedLight.indirectDiffuse += uRimColor * rim * (0.4 + 0.6 * diffuseColor.rgb);');
  };
  return m;
}

/** a light's two per-instance attributes: how much, and from where */
export interface LightAttributes {
  light: InstancedBufferAttribute;
  /** world-space direction toward the light, three floats per instance */
  dir: InstancedBufferAttribute;
}

function attribute(geometry: BufferGeometry, name: string, count: number, size: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(count * size), size);
  a.setUsage(DynamicDrawUsage);
  geometry.setAttribute(name, a);
  return a;
}

/**
 * The per-instance lamp light — a float and a direction — on a geometry
 * that is drawn instanced under a cel material. Every such geometry gets
 * them: a mesh whose geometry lacked them would read GL's disabled-attribute
 * default, which happens to be zero and happens to be right, but "happens
 * to" is how the shadows went invisible once (see `shadow.ts`). Write the
 * arrays and flag `needsUpdate`.
 */
export function lampAttribute(geometry: BufferGeometry, count: number): LightAttributes {
  return { light: attribute(geometry, 'lampLight', count, 1), dir: attribute(geometry, 'lampDir', count, 3) };
}

/** …and the balls' light, a colour and a direction per instance, on the
 *  same terms. Every cel geometry gets them — zero on the things a ball
 *  never lights. */
export function glowAttribute(geometry: BufferGeometry, count: number): LightAttributes {
  return { light: attribute(geometry, 'glowLight', count, 3), dir: attribute(geometry, 'glowDir', count, 3) };
}

/** THE FOLIAGE's two attributes (see the header): the crown a leaf box is
 *  lit by — centre in world space, and its vertical aspect in w — and the
 *  leaf's own three numbers: how far the crown's normal replaces the box's,
 *  its sway phase, and its sway in world units at the box's top. Every cel
 *  geometry that is not a CHARACTER's gets them (a character's material
 *  never declares them), zeroed, on `lampAttribute`'s own argument: GL's
 *  default for an attribute nobody bound is (0, 0, 0, 1), and only the
 *  switches living in `leaf`, whose default is all zeros, makes that off
 *  rather than a crown at the origin. Written once, at dress time. */
export interface FoliageAttributes {
  crown: InstancedBufferAttribute;
  leaf: InstancedBufferAttribute;
}

export function foliageAttribute(geometry: BufferGeometry, count: number): FoliageAttributes {
  return { crown: attribute(geometry, 'crown', count, 4), leaf: attribute(geometry, 'leaf', count, 3) };
}
