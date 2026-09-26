// The cel look every prim shares: soft bands on WebGL 2's MeshToonMaterial (the
// toon UV is dotNL·0.5+0.5, so the ramp's linear filter is the softness), one ramp
// for every cel material. Added per instance, as emission shaded by its own
// direction through the same ramp: the lamps' light (`lampLight`) and the balls'
// (`glowLight`). A leaf takes its crown's normal and a sway (`CEL_FOLIAGE`); a
// shaped box bevels, tapers and shades round (`CEL_SHAPE`), a welded one closes
// its joints (`CEL_WELD`); a character (`CEL_CHARACTER`) takes the character
// light too. See docs/systems/render-light.md.

import {
  type BufferGeometry, Color, DataTexture, DynamicDrawUsage, InstancedBufferAttribute, LinearFilter, MeshToonMaterial, RedFormat, ShaderChunk,
  Vector2, Vector3,
} from 'three';
import { CONFIG } from '../config.ts';
import { bindHaze } from './fog.ts';
import { SHAPE_NORMAL, SHAPE_PARS, SHAPE_POSITION, bindShape } from './shapebox.ts';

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

/** the shade has a hue: the ramp's dark end pulls toward the hour's shadow colour
 *  (hue only) and blends to white at the lit end */
const SHADE_HUE = { value: new Color(1, 1, 1) };
const SHADE_FLOOR = { value: 0.45 };
/** the grounding: cel-lit things darken toward the shade hue over their last half-unit */
const GROUND_K = { value: 0 };
const GROUND_H = { value: 0.5 };

let shadeNow = -1;

/** slide the shade floor for every cel material; a no-op if unchanged */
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

/** the foliage's wind: the set's clock in beats and its gust, once a frame */
const WIND = { value: new Vector2(0, 0) };
export function setWind(beat: number, gust: number): void {
  WIND.value.set(beat, gust);
}

/** the character light's numbers, shared by every character material */
const CH = CONFIG.render.character;
const CHAR_RIM = { value: new Vector3(CH.rim.gain, CH.rim.power, CH.rim.tint) };
const CHAR_TERM = { value: new Vector2(CH.terminator.width, CH.terminator.sat) };
const CHAR_WARM = { value: new Vector3(CH.terminator.warm[0], CH.terminator.warm[1], CH.terminator.warm[2]) };
const CHAR_RAMP = { value: new Vector2(CH.ramp.from, CH.ramp.to) };
const CHAR_RAMP_K = { value: new Vector2(CH.ramp.low, CH.ramp.high) };
/** how far a character's lit colour is pulled back to its own hue, × how night it is */
const CHAR_HUE = { value: 0 };
export function setCharacterHue(k: number): void {
  CHAR_HUE.value = k;
}

/** Everything an hour writes into the cel materials but the wind, as one
 *  value: the live hero borrows the studio's for its pass and gives the
 *  hour's back (`render/hero.ts`). `hue` is the shade hue as `setShadeHue`
 *  takes it; normalising it twice changes nothing. */
export interface CelLight {
  shade: number;
  hue: Color;
  rim: Color;
  rimPower: number;
  groundK: number;
  groundH: number;
  character: number;
  lamp: Color;
}

export const newCelLight = (): CelLight => ({
  shade: 0.45, hue: new Color(1, 1, 1), rim: new Color(0, 0, 0), rimPower: 3, groundK: 0, groundH: 0.5, character: 0, lamp: new Color(0, 0, 0),
});

/** what an hour's sky says of the cel light, as `set/scenery.ts` writes it;
 *  the grounding and the lamps are the caller's */
export function celLightOf(sky: { shade: number; shadow: number; fillSky: number; night: number }, out: CelLight): CelLight {
  out.shade = sky.shade;
  out.hue.set(sky.shadow);
  out.rim.set(sky.fillSky).multiplyScalar(CONFIG.set.rim.gain);
  out.rimPower = CONFIG.set.rim.power;
  out.character = CONFIG.render.character.hue.keep * sky.night;
  return out;
}

export function readCelLight(out: CelLight): CelLight {
  out.shade = SHADE_FLOOR.value;
  out.hue.copy(SHADE_HUE.value);
  out.rim.copy(RIM_COLOR.value);
  out.rimPower = RIM_POWER.value;
  out.groundK = GROUND_K.value;
  out.groundH = GROUND_H.value;
  out.character = CHAR_HUE.value;
  out.lamp.copy(LAMP_TINT.value);
  return out;
}

export function writeCelLight(s: CelLight): void {
  setCelShade(s.shade);
  setShadeHue(s.hue);
  setRim(s.rim, s.rimPower);
  setGrounding(s.groundK, s.groundH);
  setCharacterHue(s.character);
  setLampTint(s.lamp);
}

/** the character light: three's own toon chunk with its direct term replaced (a rim
 *  and a terminator), not a copy to drift from. `vCelKind`: 0 object, 1 cloth, 2 skin. */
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

/** its uniforms, and the luma weights the terminator and the hue share */
const CHARACTER_PARS = `
uniform vec3 uCharRim;
uniform vec2 uCharTerm;
uniform vec3 uCharWarm;
uniform vec2 uCharRamp;
uniform vec2 uCharRampK;
uniform float uCharHue;
const vec3 CEL_LUMA = vec3( 0.2126, 0.7152, 0.0722 );`;

/** A `character` (the horde, the bearer) takes the shaped box, its welds and
 *  the character light; a `shaped` set box the shaped box and the foliage; a
 *  `bark` limb the shaped box and its welds. None takes all three: the shape,
 *  the welds and the foliage with the lamps are 17 vertex attributes, and
 *  WebGL2 has 16 — each of these is 15. */
export interface CelOptions {
  character?: boolean;
  shaped?: boolean;
  bark?: boolean;
}

/** the kind's hue through the moon, in linear light before tone mapping, on the
 *  reflected light only, so emission (lamps, glow, the breach red) keeps its colour */
const CHARACTER_HUE = /* glsl */ `
{
	vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	float lum = dot( lit, CEL_LUMA );
	vec3 own = diffuseColor.rgb / max( dot( diffuseColor.rgb, CEL_LUMA ), 0.02 );
	reflectedLight.directDiffuse = mix( lit, own * lum, uCharHue * min( vCelKind, 1.0 ) );
	reflectedLight.indirectDiffuse = vec3( 0.0 );
}`;

/** the legs' darkening is paint over the finished pixel on purpose: before tone
 *  mapping the shoulder undid it (docs/measurements/ball-test.md) */
const CHARACTER_RAMP = /* glsl */ `
gl_FragColor.rgb *= mix( 1.0, mix( uCharRampK.x, uCharRampK.y, smoothstep( uCharRamp.x, uCharRamp.y, vWorldY ) ), min( vCelKind, 1.0 ) );`;

const FOLIAGE_PARS = 'attribute vec4 crown;\nattribute vec3 leaf;';

export function makeCelMaterial(opts: CelOptions = {}): MeshToonMaterial {
  const m = new MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
  const character = opts.character === true;
  const weld = character || opts.bark === true;
  const shape = weld || opts.shaped === true;
  // the defines are the program's key, so a character's program is never handed to a prop
  m.defines = {
    ...m.defines,
    ...(character ? { CEL_CHARACTER: '' } : {}),
    ...(shape ? { CEL_SHAPE: '' } : {}),
    ...(weld ? { CEL_WELD: '' } : {}),
    ...(character || weld ? {} : { CEL_FOLIAGE: '' }),
  };
  m.onBeforeCompile = (shader) => {
    // our hook shadows `Material.prototype`'s, which binds the haze; without this the
    // far end of anything cel goes black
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
    if (shape) bindShape(shader.uniforms, !character);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lampLight;\nattribute vec3 lampDir;\nattribute vec3 glowLight;\nattribute vec3 glowDir;\nuniform vec2 uWind;\nvarying float vLampLight;\nvarying vec3 vLampDir;\nvarying vec3 vGlowLight;\nvarying vec3 vGlowDir;\nvarying float vWorldY;\nvarying float vCelKind;\n#ifdef CEL_SHAPE\n' + SHAPE_PARS + '\n#endif\n#ifdef CEL_FOLIAGE\n' + FOLIAGE_PARS + '\n#endif')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef CEL_SHAPE\n' + SHAPE_NORMAL + '\n#endif')
      // a leaf's vertex takes the crown ellipsoid's normal, before `normal_vertex` takes
      // `vNormal`, so the rim, key and lamps all see the crown
      .replace('#include <normal_vertex>', '#if defined(USE_INSTANCING) && defined(CEL_FOLIAGE)\nif (leaf.x > 0.0) {\n\tvec3 crownD = (modelMatrix * (instanceMatrix * vec4(position, 1.0))).xyz - crown.xyz;\n\tcrownD.y /= max(1e-3, crown.w * crown.w);\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), mat3(viewMatrix) * normalize(crownD), leaf.x));\n}\n#endif\n#include <normal_vertex>')
      // the sway shears a leaf box up the wind by `leaf.z` at its top, through the
      // instance's basis so a yawed box leans with its neighbours; light directions come
      // in world space and shade in view space
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef CEL_SHAPE\n' + SHAPE_POSITION + '\n#endif\n#ifdef CEL_CHARACTER\nvCelKind = shape.w > 2.5 ? 0.0 : shape.w;\n#else\nvCelKind = 0.0;\n#endif\n#if defined(USE_INSTANCING) && defined(CEL_FOLIAGE)\nif (leaf.z > 0.0) {\n\tfloat swell = 0.7 + 0.3 * sin(uWind.x * 0.31 + leaf.y * 0.7);\n\tfloat sw = (sin(uWind.x + leaf.y) + 0.35 * sin(uWind.x * 2.7 + leaf.y * 1.3)) * swell * (1.0 + uWind.y);\n\tvec3 swayW = vec3(0.35, 0.0, -1.0) * (leaf.z * sw * (position.y + 0.5));\n\tmat3 im = mat3(instanceMatrix);\n\ttransformed += (transpose(im) * swayW) / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));\n}\n#endif\nvLampLight = lampLight;\nvGlowLight = glowLight;\nvLampDir = mat3(viewMatrix) * lampDir;\nvGlowDir = mat3(viewMatrix) * glowDir;\nvec3 celWp = transformed;\n#ifdef USE_INSTANCING\ncelWp = (instanceMatrix * vec4(celWp, 1.0)).xyz;\n#endif\nvWorldY = (modelMatrix * vec4(celWp, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLampLight;\nvarying vec3 vLampDir;\nvarying vec3 vGlowLight;\nvarying vec3 vGlowDir;\nvarying float vWorldY;\nvarying float vCelKind;\nuniform vec3 uLampTint;\nuniform vec3 uRimColor;\nuniform float uRimPower;\nuniform vec3 uShadeHue;\nuniform float uShadeFloor;\nuniform float uGroundK;\nuniform float uGroundH;\n#ifdef CEL_CHARACTER' + CHARACTER_PARS + '\n#endif')
      .replace('#include <lights_toon_pars_fragment>', character ? CHARACTER_TOON : '#include <lights_toon_pars_fragment>')
      // the tinted ramp; lamp and glow keep the scalar band, or a blue ramp would blue a lamp
      .replace('#include <gradientmap_pars_fragment>', 'uniform sampler2D gradientMap;\nfloat celBand(const in vec3 normal, const in vec3 lightDirection) {\n\tfloat dotNL = dot(normal, lightDirection);\n\treturn texture2D(gradientMap, vec2(dotNL * 0.5 + 0.5, 0.0)).r;\n}\nvec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) {\n\tfloat v = celBand(normal, lightDirection);\n\tfloat w = clamp((v - uShadeFloor) / max(1e-3, 1.0 - uShadeFloor), 0.0, 1.0);\n\treturn v * mix(uShadeHue, vec3(1.0), w);\n}')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb *= mix(vec3(1.0), uShadeHue * 0.8, (1.0 - smoothstep(0.0, uGroundH, vWorldY)) * uGroundK);\n#ifdef CEL_CHARACTER' + CHARACTER_RAMP + '\n#endif\n#include <fog_fragment>')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#ifdef CEL_CHARACTER' + CHARACTER_HUE + '\n#endif')
      // each light through the ramp by the face it lands on; the floor is the bounce
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat lampFace = celBand(normal, normalize(vLampDir + vec3(0.0, 1e-4, 0.0)));\nfloat glowFace = celBand(normal, normalize(vGlowDir + vec3(0.0, 1e-4, 0.0)));\ntotalEmissiveRadiance += diffuseColor.rgb * (uLampTint * vLampLight * lampFace + vGlowLight * glowFace);')
      // the rim: faces edge-on to the camera lit by the sky, half-tinted by the thing's own colour
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat rim = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), uRimPower);\nreflectedLight.indirectDiffuse += uRimColor * rim * (0.4 + 0.6 * diffuseColor.rgb);');
  };
  return m;
}

export interface LightAttributes {
  light: InstancedBufferAttribute;
  /** world-space direction toward the light, three floats an instance */
  dir: InstancedBufferAttribute;
}

function attribute(geometry: BufferGeometry, name: string, count: number, size: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(count * size), size);
  a.setUsage(DynamicDrawUsage);
  geometry.setAttribute(name, a);
  return a;
}

/** the lamp light, a float and a direction per instance; every instanced cel
 *  geometry gets it rather than leaning on GL's default. Flag `needsUpdate`. */
export function lampAttribute(geometry: BufferGeometry, count: number): LightAttributes {
  return { light: attribute(geometry, 'lampLight', count, 1), dir: attribute(geometry, 'lampDir', count, 3) };
}

/** …and the balls' light, a colour and a direction */
export function glowAttribute(geometry: BufferGeometry, count: number): LightAttributes {
  return { light: attribute(geometry, 'glowLight', count, 3), dir: attribute(geometry, 'glowDir', count, 3) };
}

/** The foliage attributes: a leaf box's crown (centre, vertical aspect in w) and
 *  its three numbers (crown normal weight, sway phase, sway at the top). Every
 *  non-character cel geometry gets them zeroed: the switches live in `leaf`, whose
 *  unbound default is zeros. Written at dress time. */
export interface FoliageAttributes {
  crown: InstancedBufferAttribute;
  leaf: InstancedBufferAttribute;
}

export function foliageAttribute(geometry: BufferGeometry, count: number): FoliageAttributes {
  return { crown: attribute(geometry, 'crown', count, 4), leaf: attribute(geometry, 'leaf', count, 3) };
}
