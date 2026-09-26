// How a survivor looks (docs/systems/survivors.md): a `Look` for the rig,
// drawn from the person's seed on a stream of its own. Pure, so a person looks
// the same on every read. The seed chooses the role's garment and palette,
// then the features (`Features`): a build, a head, colours, a hair style,
// what grows on the face; then the look is built
// off the head's own box, never placed by hand — a feature sits on the head's
// front plane, inside its bevelled flat; hair is the head grown by the hair's
// depth, a cap flush with the face whose lower bevel dives into the forehead
// as the hairline, then sides and a back flush with it and rising inside it.
// What meets OVERLAPS, never abuts, or the taper and the bevels open a gap.

import {
  BUILD_KINDS, CONFIG, FACIAL_HAIR, HAIR_STYLES, mergeMorph, type Augment, type Body, type BodyDef, type BoneMorph, type BuildDef, type BuildKind,
  PLAIN_MANNER, type FacialHair, type GarmentGear, type Gear, type HairStyle, type HeadShape, type Kind, type Look, type Manner, type RoleDef,
  type RoleKind, type Tone, type TraitId,
} from '../config.ts';
import { mixHex, scaleHex } from '../math.ts';
import { Prng } from '../sim/prng.ts';
import { weighted } from './people.ts';

/** what shows of a person: the parts of them a look is drawn from */
export interface Sitter {
  seed: number;
  kind: Kind;
  body: Body;
  role: RoleKind;
  augment: Augment | null;
  /** a person's traits, for how they move (`Manner`); a sitter without them moves plainly */
  traits?: readonly TraitId[];
}

/** what the seed chose, before anything is built: what a test or a probe
 *  asks of a look */
export interface Features {
  build: BuildKind;
  /** a person's hair, or none for a machine */
  hair: HairStyle | null;
  facial: FacialHair | 'none';
  scar: boolean;
  glasses: boolean;
  /** a cyborg's steel plate in the scalp, beside the augment */
  plate: boolean;
}

/** Some of what the seed draws, set by hand (the line-up, `people.html`): an
 *  index into the body's heads, the role's palettes or the skins, or a
 *  feature itself. The stream is drawn whole either way, so every feature a
 *  pin leaves alone is the seed's; only where what is built after it lands
 *  may move. A pin is worn as set, whatever the body's weights say; a
 *  machine wears none of a person's (hair, a face, skin). */
export interface Pin {
  build?: BuildKind;
  head?: number;
  palette?: number;
  skin?: number;
  hair?: HairStyle;
  facial?: FacialHair | 'none';
  scar?: boolean;
  glasses?: boolean;
  plate?: boolean;
}
const NO_PIN: Pin = {};

const LOOK_SALT = 0x7c3a91e5;
const P = CONFIG.people;
/** the body a role's garment is cut for: its gear is laid out on this body's
 *  bones, in the garment, at the average build (`Look.cut`) */
const CUT: Body = 'masc';
/** a machine's metal, a joint's dark, a tooth's bright steel */
const METAL = 0x7c828a;
const JOINT = 0x33373e;
const STEEL = 0x9aa1a8;
/** the eyes that burn — a machine's, and a cyborg's replaced one */
const EMBER = { lit: 0xff5a36, dim: 0x8a2418 };

const within = (r: Prng, [lo, hi]: readonly [number, number]): number => lo + (hi - lo) * r.next();
const shade = (hex: number, k: number): number => scaleHex(hex, [k, k, k]);
/** the drawn weights of a table's keys, the ones it holds */
const drawn = <K extends string>(r: Prng, keys: readonly K[], weights: Partial<Record<K, number>>): K =>
  weighted(r, keys.filter((k) => (weights[k] ?? 0) > 0), (k) => weights[k] ?? 0);

// ── the head as geometry ──────────────────────────────────────────────────

/** a head box at scale 1 */
interface Shell { w: number; h: number; d: number; cy: number; taper: number }
/** …a person's, with its bevel as the rig draws it (× the role's): a face sits inside it */
interface Head extends Shell { bevel: number }

const bottom = (H: Shell): number => H.cy - H.h / 2;
const top = (H: Shell): number => H.cy + H.h / 2;
/** the head's front plane, where a face sits */
const front = (H: Shell): number => -H.d / 2;
/** the head's half-width at height `y`: the taper narrows it toward the chin */
function halfW(H: Shell, y: number): number {
  const u = Math.min(1, Math.max(0, (y - bottom(H)) / H.h));
  return (H.w / 2) * (1 + Math.min(H.taper, 0) * (1 - u));
}
/** a taper that runs a box from `hwTop` down to `hwBot`, as the shaped box reads it */
const taperTo = (hwTop: number, hwBot: number): [number, number] => [hwBot / hwTop - 1, 0];

/** where the face's features fall, for what is laid over them */
interface FaceAt { eyeX: number; eyeY: number; eyeW: number; eyeH: number; browY: number; noseY: number; mouthY: number; mouthW: number }

// ── a look ────────────────────────────────────────────────────────────────

/** looks drawn, by sitter, the least recently read first: the rig compares a
 *  look by identity (`PaddleRig.wear`), so the same person must be the same
 *  object. Past the cap (a long memorial listed) the least recently read
 *  goes, so whoever was just worn or shown is kept */
const made = new Map<string, { look: Look; features: Features }>();
const MADE_MAX = 256;

/** who a look is drawn for, as a key: two people who look alike are one */
export const sitterKey = (s: Sitter): string => `${s.seed}|${s.kind}|${s.body}|${s.role}|${s.augment ?? ''}|${s.traits?.join(',') ?? ''}`;

function memo(s: Sitter, pin: Pin): { look: Look; features: Features } {
  const key = pin === NO_PIN ? sitterKey(s) : `${sitterKey(s)}|${JSON.stringify(pin)}`;
  let m = made.get(key);
  if (m) made.delete(key);
  else {
    if (made.size >= MADE_MAX) for (const oldest of made.keys()) { made.delete(oldest); break; }
    m = draw(s, pin);
  }
  made.set(key, m);
  return m;
}

/** how a person looks, the same object on every read */
export const lookOf = (s: Sitter, pin: Pin = NO_PIN): Look => memo(s, pin).look;
/** what their seed chose, and what a pin set */
export const featuresOf = (s: Sitter, pin: Pin = NO_PIN): Features => memo(s, pin).features;

/** How a person moves past their role: their build's weight, and each trait's
 *  mannerism (`TraitDef.manner`) folded in the order they were held — weight
 *  and restlessness multiply, a tilt and a proud chest add, a habit or a low
 *  hour is the last trait's to name one. Pure. */
export function mannerOf(weight: number, traits: readonly TraitId[] = []): Manner {
  const m: Manner = { ...PLAIN_MANNER, weight };
  for (const id of traits) {
    const t = CONFIG.traits[id].manner;
    if (!t) continue;
    m.weight *= t.weight ?? 1;
    m.restless *= t.restless ?? 1;
    m.tilt += t.tilt ?? 0;
    m.proud += t.proud ?? 0;
    if (t.stoic) m.stoic = true;
    if (t.habit) m.habit = t.habit;
    if (t.drowsy) m.drowsy = t.drowsy;
  }
  return m;
}

function draw(s: Sitter, pin: Pin): { look: Look; features: Features } {
  const r = new Prng((s.seed ^ LOOK_SALT) >>> 0);
  const role = CONFIG.roles[s.role];
  const body = P.bodies[s.body];
  const bevelK = role.garment.bevel;
  const kit = r.pick(role.palettes);
  const [jacket, own, gloves, trim] = pin.palette !== undefined ? role.palettes[pin.palette % role.palettes.length] : kit;
  // trousers off another of the role's kits now and then, so two people in
  // one kit are rarely dressed alike; a pinned kit is worn whole
  const other = r.next() < 0.45 ? r.pick(role.palettes)[1] : own;
  const trousers = pin.palette !== undefined ? own : other;
  const tone = (t: Tone): number => (t === 'jacket' ? jacket : t === 'trousers' ? trousers : t === 'gloves' ? gloves : t === 'trim' ? trim : t);
  const coloured = (g: GarmentGear): Gear => ({ ...g, color: g.color === 'jacket' || g.color === 'trousers' || g.color === 'gloves' || g.color === 'trim' ? tone(g.color) : g.color });

  const seedBuild = drawn(r, BUILD_KINDS, body.builds);
  const build = pin.build ?? seedBuild;
  const frame = P.builds[build];
  const seedShape = weighted(r, body.heads, (h) => h.weight).shape;
  const shape = pin.head !== undefined ? body.heads[pin.head % body.heads.length].shape : seedShape;
  // the body's hardware and the role's garment over it; the build is a frame
  // the rig lays on with the bone table, carrying what is worn with each bone
  const morph = mergeMorph(body.morph, role.garment.morph);
  for (const [bone, t] of [...Object.entries(body.tint ?? {}), ...Object.entries(role.garment.tint ?? {})]) morph[bone] = { ...morph[bone], color: tone(t) };
  const framed = byBone(frame.scale);

  const look: Look = {
    palette: [jacket, trousers, gloves],
    ...(role.garment.gauntlets ? { gauntlets: true as const } : {}),
    ...(role.garment.bareArms ? { bareArms: true as const } : {}),
    build: {
      height: within(r, body.height) * frame.height, girth: within(r, body.girth) * frame.girth, bevel: bevelK,
      ...(Object.keys(framed).length ? { frame: framed } : {}),
    },
    eyes: 0x0b0d10,
    gear: [...(body.gear ?? []), ...role.garment.gear].map(coloured),
    morph,
    // a garment's gear on a body it was not cut for; a machine's is its own
    ...(!body.chassis && s.body !== CUT ? { cut: cutOf(role) } : {}),
    motion: role.motion,
    manner: mannerOf(frame.weight, s.traits),
    cloth: { ...role.garment.cloth },
  };
  const features: Features = { build, hair: null, facial: 'none', scar: false, glasses: false, plate: false };
  if (body.chassis === 'unit') unit(look, r, shape, trim);
  else if (body.chassis === 'endo') endo(look, r, shape, tone('gloves'), trim);
  else person(look, r, s, shape, body, bevelK, features, pin);
  return { look, features };
}

type V3 = [number, number, number];
type BuildPart = keyof BuildDef['scale'];

/** the bones each part a build scales names: the trunk's by name, a limb's on both sides */
const PART_BONES: Record<BuildPart, string[]> = {
  chest: ['chest'], belly: ['belly'], pelvis: ['pelvis'],
  shoulder: ['shoulderL', 'shoulderR'], arm: ['armL', 'armR'], foreArm: ['foreArmL', 'foreArmR'],
  thigh: ['thighL', 'thighR'], shin: ['shinL', 'shinR'],
};
const BUILD_PARTS = Object.keys(PART_BONES) as BuildPart[];

/** a build's scale by bone (`Look.build.frame`) */
function byBone(scale: BuildDef['scale']): Record<string, V3> {
  const out: Record<string, V3> = {};
  for (const part of BUILD_PARTS) {
    const k = scale[part];
    if (k) for (const bone of PART_BONES[part]) out[bone] = [k[0], k[1], k[2]];
  }
  return out;
}

/** the bones a role's garment is laid out on: the cut's body in it (`CUT`) */
function cutOf(role: RoleDef): Record<string, V3> {
  const out: Record<string, V3> = {};
  for (const [bone, m] of Object.entries(mergeMorph(P.bodies[CUT].morph, role.garment.morph))) if (m.size) out[bone] = [m.size[0], m.size[1], m.size[2]];
  return out;
}

// ── a person ──────────────────────────────────────────────────────────────

/** a person's head: their skin, face, hair, what grows on the face, a scar
 *  or glasses, and a cyborg's steel */
function person(look: Look, r: Prng, s: Sitter, shape: HeadShape, body: BodyDef, bevelK: number, f: Features, pin: Pin): void {
  const morph = look.morph!;
  // a head a little wider or narrower than its shape, never deeper: the face's plane holds
  const w = shape.size[0] * within(r, [0.97, 1.03]);
  const H: Head = { w, h: shape.size[1], d: shape.size[2], cy: shape.offset[1], taper: shape.taper, bevel: shape.bevel * bevelK };
  morph.head = { size: [w, H.h, H.d], offset: shape.offset, taper: [shape.taper, 0], bevel: shape.bevel };
  // a face of their own: the horde's is the fallen's
  for (const bone of ['eyeL', 'eyeR', 'maw', 'brow', 'jaw']) morph[bone] = { hide: true };
  const seedSkin = r.pick(P.skins);
  const [skin, neck] = pin.skin !== undefined ? P.skins[pin.skin % P.skins.length] : seedSkin;
  look.skin = skin;
  // the nape a shade down, unless the garment has a collar there
  if (!morph.neck?.color) {
    morph.neck = { ...morph.neck, color: neck };
    look.flesh = ['neck'];
  }
  look.eyes = r.pick(P.irises);
  const hairColour = r.pick(P.hairColours);
  const seedHair = drawn(r, HAIR_STYLES, body.hair);
  const seedFacial = drawn(r, FACIAL_HAIR, body.facial);
  const seedScar = r.next() < body.scar;
  const seedGlasses = r.next() < body.glasses;
  const seedPlate = s.kind === 'cyborg' && r.next() < 0.5;
  f.hair = pin.hair ?? seedHair;
  f.facial = pin.facial ?? seedFacial;
  f.scar = pin.scar ?? seedScar;
  // an optic lens has no room for glasses
  f.glasses = (pin.glasses ?? seedGlasses) && s.augment !== 'optic';
  f.plate = (pin.plate ?? seedPlate) && s.kind === 'cyborg';
  // a crest dyed now and then (drawn off the seed's own style, so a pin
  // moves nothing after it); brows and beards keep the hair's own colour
  const dye = seedHair === 'mohawk' && r.next() < 0.35 ? r.pick(P.dyes) : null;
  const crest = f.hair === 'mohawk' && dye !== null ? dye : hairColour;
  const side = r.next() < 0.5 ? -1 : 1;

  const bearded = f.facial === 'beard' || f.facial === 'full' || f.facial === 'goatee';
  const at = face(look.gear, r, H, body, skin, hairColour, bearded, bevelK);
  facialHair(look.gear, H, f.facial, at, shade(hairColour, 0.9), skin, bevelK);
  const crown = hair(look, r, H, f.hair, crest, skin, bevelK);
  if (f.scar) scar(look.gear, r, H, at, skin, bevelK);
  if (f.glasses) glasses(look.gear, H, at, bevelK);
  if (s.augment) augment(look, s.augment, side, H, at);
  if (f.plate && crown !== null) plate(look.gear, H, -side, crown);
  else f.plate = false;
}

/** the face on the head's front plane, each part inside its bevelled flat */
function face(out: Gear[], r: Prng, H: Head, body: BodyDef, skin: number, hairColour: number, bearded: boolean, bevelK: number): FaceAt {
  const z = front(H);
  const eyeY = H.cy + within(r, [0, 0.008]);
  const browY = eyeY + within(r, [0.03, 0.036]);
  const noseY = H.cy - within(r, [0.03, 0.037]);
  const mouthY = H.cy - within(r, [0.082, 0.09]);
  const eyeW = within(r, [0.048, 0.056]);
  const eyeH = within(r, [0.028, 0.034]);
  const irisW = Math.min(eyeW - 0.016, within(r, [0.026, 0.03]));
  // the eyes' outer edges inside the flat, where the head's bevel has not begun
  const flat = (y: number): number => halfW(H, y) - H.bevel - 0.004;
  const eyeX = Math.min(within(r, [0.047, 0.053]), flat(eyeY) - eyeW / 2);
  const browW = Math.min(within(r, [0.052, 0.066]), 2 * (flat(browY) - eyeX));
  const thick = within(r, body.brow.thick);
  const tilt = within(r, body.brow.tilt);
  const browColour = shade(hairColour, 0.9);
  const b = (m: number): number => m / bevelK;
  for (const sgn of [-1, 1]) {
    out.push({ bone: 'head', offset: [sgn * eyeX, browY, z - 0.006], size: [browW, thick, 0.014], color: browColour, bevel: b(0.005), rot: [0, 0, sgn * tilt], face: 'brow' });
    out.push({ bone: 'head', offset: [sgn * eyeX, eyeY, z - 0.0025], size: [eyeW, eyeH, 0.006], color: P.sclera, bevel: b(0.003), face: 'eye' });
    out.push({ bone: 'head', offset: [sgn * eyeX, eyeY, z - 0.0045], size: [irisW, eyeH, 0.006], color: 'eyes', bevel: b(0.003), face: 'iris' });
  }
  const noseD = within(r, [0.024, 0.03]);
  out.push({ bone: 'head', offset: [0, noseY, z - noseD / 2 + 0.002], size: [within(r, [0.034, 0.048]), within(r, [0.048, 0.06]), noseD], color: 'skin', bevel: b(0.009), taper: [0.3, 0.4] });
  const mouthW = within(r, [0.05, 0.07]);
  out.push({ bone: 'head', offset: [0, mouthY, z - (bearded ? 0.008 : 0.0025)], size: [mouthW, 0.012, 0.006], color: shade(skin, P.lip), bevel: b(0.003) });
  // the ears on the sides, under the hair
  const earY = H.cy - 0.012;
  for (const sgn of [-1, 1]) out.push({ bone: 'head', offset: [sgn * (halfW(H, earY) + 0.007), earY, 0], size: [0.023, 0.058, 0.044], color: 'skin', bevel: b(0.008) });
  return { eyeX, eyeY, eyeW, eyeH, browY, noseY, mouthY, mouthW };
}

/** what grows below the eyes: a beard wraps the jaw, proud of the face, and
 *  a full one hangs below the chin; stubble is the wrap flush, the skin
 *  shadowed toward the hair's colour */
function facialHair(out: Gear[], H: Head, kind: FacialHair | 'none', at: FaceAt, colour: number, skin: number, bevelK: number): void {
  if (kind === 'none') return;
  const z = front(H);
  const b = (m: number): number => m / bevelK;
  const stubble = kind === 'stubble';
  const tint = stubble ? mixHex(skin, shade(colour, 0.6), 0.45) : colour;
  const moustache = (): void => {
    out.push({ bone: 'head', offset: [0, at.mouthY + 0.016, z - (stubble ? 0.003 : 0.006)], size: [at.mouthW + 0.012, stubble ? 0.012 : 0.014, 0.008], color: tint, bevel: b(0.004) });
  };
  if (kind === 'beard' || kind === 'full' || stubble) {
    const y1 = at.mouthY + 0.012;
    const y0 = bottom(H) + 0.002;
    const hw1 = halfW(H, y1) + 0.003;
    const hw0 = halfW(H, y0) + 0.003;
    const proud = stubble ? 0.0015 : 0.005;
    const depth = 0.12;
    out.push({ bone: 'head', offset: [0, (y0 + y1) / 2, z - proud + depth / 2], size: [2 * hw1, y1 - y0, depth], color: tint, bevel: b(0.012), taper: taperTo(hw1, hw0) });
  }
  if (kind === 'full') {
    // hanging below the jaw, narrowing to the point, sunk up into the wrap
    const y1 = bottom(H) + 0.03;
    const y0 = bottom(H) - 0.04;
    const hw1 = halfW(H, y1) * 0.8;
    out.push({ bone: 'head', offset: [0, (y0 + y1) / 2, z - 0.004 + 0.035], size: [2 * hw1, y1 - y0, 0.07], color: shade(colour, 0.94), bevel: b(0.02), taper: taperTo(hw1, hw1 * 0.55) });
  }
  if (kind === 'goatee') {
    // the chin alone, under the lip
    const y1 = at.mouthY - 0.009;
    const y0 = bottom(H) + 0.004;
    out.push({ bone: 'head', offset: [0, (y0 + y1) / 2, z + 0.01], size: [at.mouthW * 0.95, y1 - y0, 0.03], color: tint, bevel: b(0.008) });
  }
  moustache();
}

/** Hair as the head grown by `t`: a cap to the hairline, then bands down the
 *  sides and the back, each flush with the cap and rising into it. Returns
 *  the top of what covers the crown to either side of its middle, where a
 *  plate may be let in, or null where the hair stands up over it. */
function hair(look: Look, r: Prng, H: Head, style: HairStyle | null, colour: number, skin: number, bevelK: number): number | null {
  if (style === null || style === 'bald') return top(H);
  const out = look.gear;
  const b = (m: number): number => m / bevelK;
  const temple = front(H) + 0.07;
  if (style === 'balding') {
    // the ring left round the back of the head, the crown bare
    const t = 0.009;
    const high = H.cy + 0.075;
    band(out, H, H.cy + 0.02, high, temple, t, colour, bevelK);
    band(out, H, H.cy - 0.08, high, 0.02, t, colour, bevelK);
    return top(H);
  }
  if (style === 'mohawk') {
    // the sides shaved to a shadow, a crest from the brow to the nape
    const shaved = 0.003;
    cap(out, H, H.cy + 0.104, shaved, Math.min(0.05, H.bevel + 0.001), mixHex(skin, shade(colour, 0.6), 0.4), bevelK);
    const z0 = front(H) + 0.03;
    const z1 = H.d / 2 + 0.012;
    out.push({ bone: 'head', offset: [0, top(H) + 0.02, (z0 + z1) / 2], size: [0.052, 0.07, z1 - z0], color: colour, bevel: b(0.014), taper: [-0.25, 0] });
    out.push({ bone: 'head', offset: [0, (H.cy - 0.06 + top(H)) / 2, H.d / 2 + 0.008], size: [0.05, top(H) - H.cy + 0.06, 0.022], color: colour, bevel: b(0.01) });
    return top(H) + shaved;
  }
  const t = style === 'buzz' || style === 'topknot' ? 0.008 : style === 'curly' ? 0.02 : style === 'afro' ? 0.036 : within(r, P.hairDepth);
  const tied = style === 'ponytail' || style === 'bun' || style === 'braid';
  const hairline = H.cy + (style === 'buzz' || style === 'topknot' ? 0.106 : style === 'slick' ? 0.106 : tied ? 0.095 : style === 'afro' ? 0.097 : 0.101);
  const capBevel = Math.min(style === 'afro' ? 0.075 : style === 'curly' ? 0.062 : 0.05, H.bevel + t - 0.002);
  const capLow = cap(out, H, hairline, t, capBevel, colour, bevelK);
  const into = Math.min(top(H), capLow + capBevel + 0.012);
  const short = style !== 'long' && !tied;
  band(out, H, H.cy + (style === 'long' ? -0.1 : short ? 0.02 : 0.015), into, temple, t, colour, bevelK);
  band(out, H, H.cy - (short ? (style === 'pixie' ? 0.06 : 0.08) : 0.115), into, 0.02, t, colour, bevelK);
  if (style === 'crew' || style === 'curly' || style === 'slick') {
    // short sideburns just before the temple, sunk into the cheek
    const y = H.cy + 0.025;
    for (const sgn of [-1, 1]) out.push({ bone: 'head', offset: [sgn * (halfW(H, y) + 0.001), y, temple - 0.012], size: [0.02, 0.05, 0.026], color: colour, bevel: b(0.006) });
  }
  if (style === 'curly') {
    // curls: a few rounded lumps over the crown, each sunk into the cap, so
    // the top's line is broken and never a slab's
    for (const [x, z, k] of [[-0.05, -0.04, 1], [0.045, -0.02, 0.9], [-0.02, 0.05, 1.05], [0.05, 0.07, 0.85]] as const) {
      out.push({ bone: 'head', offset: [x, top(H) + t + 0.004, z], size: [0.1 * k, 0.045 * k, 0.1 * k], color: colour, bevel: b(0.02) });
    }
  }
  if (style === 'afro') {
    // a dome over the cap from where its top starts to round, a little wider
    // and rounding in above and below, so the two are one mass and no brim
    const y0 = top(H) + t - capBevel;
    const y1 = top(H) + t + 0.085;
    out.push({ bone: 'head', offset: [0, (y0 + y1) / 2, (t - 0.002) / 2 + 0.009], size: [H.w + 2 * t + 0.016, y1 - y0, H.d + t + 0.02], color: colour, bevel: b(0.045), taper: [0.28, 0.22] });
  }
  if (style === 'slick') {
    // swept back: a rounded crest over the brow, lifted at the front and sunk
    // into the cap behind
    out.push({ bone: 'head', offset: [0, top(H) + t + 0.004, front(H) + 0.074], size: [H.w * 0.9, 0.058, 0.16], color: shade(colour, 1.08), bevel: b(0.026), rot: [0.16, 0, 0], taper: [0.18, 0.1] });
  }
  if (style === 'pixie') {
    // a fringe swept to one side, flush on the forehead, rising into the cap
    const sgn = r.next() < 0.5 ? -1 : 1;
    out.push({ bone: 'head', offset: [sgn * 0.045, hairline - 0.012, front(H) - 0.0035], size: [0.11, 0.036, 0.007], color: colour, bevel: b(0.006), rot: [0, 0, sgn * 0.22] });
  }
  if (style === 'topknot') {
    // tied up on the crown, the tie the kit's one accent
    out.push({ bone: 'head', offset: [0, top(H) + t + 0.032, 0.03], size: [0.075, 0.07, 0.075], color: colour, bevel: b(0.03) });
    out.push({ bone: 'head', offset: [0, top(H) + t + 0.004, 0.03], size: [0.07, 0.016, 0.07], color: 'row', bevel: b(0.006) });
  }
  if (tied || style === 'long') strands(out, H, temple, colour, bevelK);
  if (style === 'ponytail') tail(look, H, H.cy + 0.115, t, { size: [0.085, 0.27, 0.085], offset: [0, -0.12, 0.015], taper: [-0.45, -0.35] }, colour, -0.015, bevelK);
  if (style === 'braid') tail(look, H, H.cy - 0.02, t, { size: [0.052, 0.36, 0.052], offset: [0, -0.17, 0.012], taper: [-0.35, -0.3] }, colour, -0.3, bevelK);
  if (style === 'long') tail(look, H, H.cy + 0.06, t, { size: [H.w * 0.84, 0.24, 0.045], offset: [0, -0.11, 0.012], taper: [-0.08, -0.25] }, colour, null, bevelK);
  if (style === 'bun') out.push({ bone: 'head', offset: [0, top(H) - 0.035, H.d / 2 + t + 0.025], size: [0.105, 0.09, 0.09], color: colour, bevel: b(0.035) });
  // curls, a dome and a swept crest stand over the crown; the rest lie on the cap
  return style === 'curly' || style === 'afro' || style === 'slick' ? null : top(H) + t;
}

/** the cap: the head grown by `t` on top, the sides and the back, its front
 *  flush with the face, its lower bevel diving into the forehead at the
 *  hairline. Returns where its box ends below */
function cap(out: Gear[], H: Head, hairline: number, t: number, bevel: number, colour: number, bevelK: number): number {
  const low = hairline - (bevel - 0.002);
  const high = top(H) + t;
  const hwTop = H.w / 2 + t;
  const hwLow = halfW(H, low) + t;
  out.push({
    bone: 'head', offset: [0, (low + high) / 2, (t - 0.002) / 2], size: [2 * hwTop, high - low, H.d + t + 0.002],
    color: colour, bevel: bevel / bevelK, taper: taperTo(hwTop, hwLow),
  });
  return low;
}

/** a band of hair from `low` up into the cap, from `zFront` round to the back,
 *  flush with the cap's sides so no seam shows */
function band(out: Gear[], H: Head, low: number, high: number, zFront: number, t: number, colour: number, bevelK: number): void {
  const zBack = H.d / 2 + t;
  const hwTop = halfW(H, high) + t;
  const hwLow = halfW(H, low) + t;
  out.push({
    bone: 'head', offset: [0, (low + high) / 2, (zFront + zBack) / 2], size: [2 * hwTop, high - low, zBack - zFront],
    color: colour, bevel: 0.014 / bevelK, taper: taperTo(hwTop, hwLow),
  });
}

/** a loose strand before each ear, leaning with the cheek, sunk into it along
 *  its length and rising into the cap */
function strands(out: Gear[], H: Head, temple: number, colour: number, bevelK: number): void {
  const y = H.cy - 0.015;
  const slope = ((H.w / 2) * -Math.min(H.taper, 0)) / H.h;
  for (const sgn of [-1, 1]) {
    out.push({ bone: 'head', offset: [sgn * (halfW(H, y) + 0.007), y, temple - 0.03], size: [0.024, 0.22, 0.036], color: colour, bevel: 0.008 / bevelK, rot: [0, 0, -sgn * slope] });
  }
}

/** hair that hangs — a ponytail, a braid, long hair — on the `hair` bone,
 *  rooted high on the back of the head or at the nape, swinging on its
 *  spring; a tie, where there is one, is the kit's one accent */
function tail(look: Look, H: Head, rootY: number, t: number, shape: Pick<BoneMorph, 'size' | 'offset' | 'taper'>, colour: number, tieY: number | null, bevelK: number): void {
  look.morph!.hair = { ...shape, anchor: [0, (rootY - H.cy) / H.h, 0.5], pivot: [0, 0, t + 0.018], color: colour, bevel: 0.028 / bevelK };
  look.cloth!.hair = { swing: 1, hang: true };
  if (tieY === null) return;
  const w = (shape.size?.[0] ?? 0.06) + 0.006;
  look.gear.push({ bone: 'hair', offset: [0, tieY, 0.013], size: [w, 0.026, w], color: 'row', bevel: 0.008 / bevelK });
}

/** a healed cut through one brow, paler than the skin, proud of the brow */
function scar(out: Gear[], r: Prng, H: Head, at: FaceAt, skin: number, bevelK: number): void {
  const sgn = r.next() < 0.5 ? -1 : 1;
  out.push({ bone: 'head', offset: [sgn * (at.eyeX + 0.008), at.browY - 0.014, front(H) - 0.0075], size: [0.011, 0.09, 0.004], color: mixHex(skin, 0xf2c4bc, 0.6), bevel: 0.002 / bevelK, rot: [0, 0, sgn * 0.32] });
}

/** a frame over the eyes: a bar across the brows' foot, a rim under each eye,
 *  and an arm back to each ear */
function glasses(out: Gear[], H: Head, at: FaceAt, bevelK: number): void {
  const z = front(H);
  const ink = 0x1c1e22;
  const b = 0.002 / bevelK;
  const topY = at.eyeY + at.eyeH / 2 + 0.006;
  out.push({ bone: 'head', offset: [0, topY, z - 0.009], size: [2 * (at.eyeX + at.eyeW / 2 + 0.012), 0.009, 0.006], color: ink, bevel: b });
  for (const sgn of [-1, 1]) {
    out.push({ bone: 'head', offset: [sgn * at.eyeX, at.eyeY - at.eyeH / 2 - 0.005, z - 0.009], size: [at.eyeW + 0.016, 0.006, 0.006], color: ink, bevel: b });
    out.push({ bone: 'head', offset: [sgn * (halfW(H, topY) + 0.003), topY - 0.002, z + H.d * 0.26], size: [0.006, 0.008, H.d * 0.54], color: ink, bevel: b });
  }
}

// ── a cyborg's steel ──────────────────────────────────────────────────────

/** A cyborg's replaced part, on the side the seed chose, the bare
 *  endoskeleton showing: a forearm of rods and a piston, half a face of
 *  steel with an eye that burns, or a ribcage round a reactor. */
function augment(look: Look, a: Augment, side: number, H: Head, at: FaceAt): void {
  const morph = look.morph!;
  const out = look.gear;
  const lr = side < 0 ? 'L' : 'R';
  if (a === 'arm') {
    // the forearm a steel rod with a second beside it and a piston behind,
    // the hand steel to the fingertips, in place of the glove the role wears;
    // the elbow and the wrist dark joints. What the role wears on that
    // forearm was cut for flesh, and the rod wears none of it; its own parts
    // are laid out on the rod, so the build carries them with it
    const fore = `foreArm${lr}`;
    for (let i = out.length - 1; i >= 0; i--) if (out[i].bone === fore) out.splice(i, 1);
    for (const bone of [fore, `hand${lr}`, `fingers${lr}`, `thumb${lr}`]) delete look.cut?.[bone];
    morph[fore] = { ...morph[fore], size: [0.04, 0.25, 0.045], color: METAL };
    morph[`hand${lr}`] = { size: [0.085, 0.085, 0.04], color: STEEL };
    morph[`fingers${lr}`] = { size: [0.08, 0.075, 0.03], color: STEEL };
    morph[`thumb${lr}`] = { size: [0.026, 0.055, 0.03], color: STEEL };
    out.push({ bone: fore, offset: [0, 0, 0], size: [0.1, 0.05, 0.1], color: JOINT, bevel: 0.02 });
    out.push({ bone: fore, offset: [-side * 0.03, -0.125, 0], size: [0.026, 0.22, 0.03], color: STEEL });
    out.push({ bone: fore, offset: [0, -0.12, 0.034], size: [0.022, 0.15, 0.022], color: JOINT });
    out.push({ bone: fore, offset: [0, -0.25, 0], size: [0.055, 0.03, 0.055], color: JOINT });
  } else if (a === 'optic') {
    // half the face a steel plate from the brow to the cheek, the eye a
    // socket with a burning lens in it, a housing at the temple, and the
    // teeth bared at the mouth's corner
    const z = front(H);
    const x0 = 0.016;
    const x1 = halfW(H, at.eyeY) - 0.002;
    const y1 = at.browY + 0.024;
    const y0 = at.noseY - 0.012;
    out.push({ bone: 'head', offset: [side * (x0 + x1) / 2, (y0 + y1) / 2, z - 0.009], size: [x1 - x0, y1 - y0, 0.006], color: METAL, bevel: 0.004 });
    out.push({ bone: 'head', offset: [side * at.eyeX, at.eyeY, z - 0.0125], size: [at.eyeW + 0.012, at.eyeH + 0.014, 0.004], color: JOINT, bevel: 0.003 });
    out.push({ bone: 'head', offset: [side * (halfW(H, at.eyeY) - 0.004), at.eyeY + 0.01, z + 0.03], size: [0.022, 0.05, 0.05], color: METAL, bevel: 0.006 });
    out.push({ bone: 'head', offset: [side * (at.mouthW / 2 + 0.012), at.mouthY, z - 0.004], size: [0.03, 0.014, 0.006], color: STEEL, bevel: 0.002 });
    litEye(look, H, side, at, 0.026, 0.02, 0.016, true);
  } else {
    // a window in the chest: a dark cavity, three ribs across it, the
    // reactor's glow behind them, on the chest its garment is cut for
    const d = look.cut?.chest?.[2] ?? morph.chest?.size?.[2] ?? 0.245;
    const zc = -d / 2;
    out.push({ bone: 'chest', offset: [0, 0.15, zc - 0.003], size: [0.13, 0.12, 0.01], color: JOINT, bevel: 0.008 });
    out.push({ bone: 'chest', offset: [0, 0.15, zc - 0.006], size: [0.05, 0.05, 0.008], color: 0xd08a3a, bevel: 0.008 });
    for (const y of [0.115, 0.15, 0.185]) out.push({ bone: 'chest', offset: [0, y, zc - 0.011], size: [0.14, 0.012, 0.008], color: STEEL, bevel: 0.003 });
  }
}

/** one eye bone of the horde's table brought back as a lens, drawn lit
 *  (`Look.visor`) in front of whatever the face has there: a cyborg's
 *  always burns, a machine's dims while the thumb has the shield */
function litEye(look: Look, H: Shell, side: number, at: { eyeX: number; eyeY: number }, w: number, h: number, proud: number, always: boolean): void {
  const bone = side < 0 ? 'eyeL' : 'eyeR';
  look.morph![bone] = { size: [w, h, 0.01], anchor: [(side * at.eyeX) / H.w, (at.eyeY - H.cy) / H.h, -0.5], pivot: [0, 0, -proud], offset: [0, 0, 0] };
  look.visor = { lit: EMBER.lit, dim: always ? EMBER.lit : EMBER.dim };
}

/** a steel plate let into the scalp over the hair, its underside just into
 *  what covers the crown at `seat`, bolted at its corners */
function plate(out: Gear[], H: Head, side: number, seat: number): void {
  const w = H.w * 0.4;
  const x = side * H.w * 0.22;
  const y = seat + 0.004;
  out.push({ bone: 'head', offset: [x, y, 0.03], size: [w, 0.012, H.d * 0.6], color: METAL, bevel: 0.004 });
  for (const dz of [-0.07, 0.07]) out.push({ bone: 'head', offset: [x + side * 0.03, y + 0.007, 0.03 + dz], size: [0.012, 0.006, 0.012], color: JOINT });
}

// ── a machine's head ──────────────────────────────────────────────────────

/** a riot unit's head: the visor, a brow plate over it, a grille or vents
 *  for a jaw, a hub for each ear, a hood, and a crest and an antenna as the
 *  seed has them */
function unit(look: Look, r: Prng, shape: HeadShape, trim: number): void {
  const morph = look.morph!;
  const out = look.gear;
  morph.head = { size: shape.size, offset: shape.offset, taper: [shape.taper, 0] };
  look.visor = { lit: 0xcfe6ff, dim: 0x2a3540 };
  const zf = -shape.size[2] / 2;
  out.push({ bone: 'head', offset: [0, 0.155, 0.11], size: [0.2, 0.025, 0.05], color: 0x1f2329 });
  out.push({ bone: 'head', offset: [0, 0.162, zf - 0.007], size: [0.2, 0.022, 0.03], color: 0x3a404b, bevel: 0.004 });
  if (r.next() < 0.6) out.push({ bone: 'head', offset: [0, 0.245, 0], size: [0.08, 0.05, 0.21], color: 'row' });
  if (r.next() < 0.65) {
    out.push({ bone: 'head', offset: [0, 0.046, zf - 0.003], size: [0.12, 0.05, 0.012], color: 0x1f2329, bevel: 0.004 });
    for (const y of [0.055, 0.037]) out.push({ bone: 'head', offset: [0, y, zf - 0.01], size: [0.1, 0.008, 0.006], color: 0x5a6270, bevel: 0.002 });
  } else {
    for (const sgn of [-1, 1]) out.push({ bone: 'head', offset: [sgn * 0.058, 0.05, zf - 0.003], size: [0.04, 0.03, 0.012], color: 0x1f2329, bevel: 0.004 });
  }
  for (const sgn of [-1, 1]) {
    out.push({ bone: 'head', offset: [sgn * 0.113, 0.12, 0], size: [0.02, 0.07, 0.07], color: 0x1f2329, bevel: 0.006 });
    out.push({ bone: 'head', offset: [sgn * 0.126, 0.12, 0], size: [0.01, 0.03, 0.03], color: trim, bevel: 0.003 });
  }
  if (r.next() < 0.55) antenna(look, trim);
}

/** An endoskeleton's skull: the head narrowing to a steel jaw, a brow ridge
 *  over two dark sockets with an eye burning in each, a hollow for a nose,
 *  cheekbones, teeth above and below, and a seam over the crown or an
 *  armoured cap; an antenna as the seed has it. */
function endo(look: Look, r: Prng, shape: HeadShape, steel: number, trim: number): void {
  const morph = look.morph!;
  const out = look.gear;
  const H: Shell = { w: shape.size[0], h: shape.size[1], d: shape.size[2], cy: shape.offset[1], taper: shape.taper };
  morph.head = { size: shape.size, offset: shape.offset, taper: [shape.taper, 0], bevel: shape.bevel, color: steel };
  const z = front(H);
  const eyeY = H.cy + 0.012;
  const eyeX = 0.045;
  for (const sgn of [-1, 1]) {
    // the socket, its brow ridge, the cheekbone under it, a hub at the temple
    out.push({ bone: 'head', offset: [sgn * eyeX, eyeY, z - 0.002], size: [0.058, 0.044, 0.008], color: JOINT, bevel: 0.006 });
    out.push({ bone: 'head', offset: [sgn * (eyeX + 0.004), eyeY + 0.03, z - 0.008], size: [0.07, 0.018, 0.02], color: steel, bevel: 0.004, rot: [0, 0, sgn * 0.12] });
    out.push({ bone: 'head', offset: [sgn * (halfW(H, eyeY - 0.03) - 0.006), eyeY - 0.03, z + 0.02], size: [0.03, 0.02, 0.05], color: STEEL, bevel: 0.004 });
    out.push({ bone: 'head', offset: [sgn * (halfW(H, H.cy) + 0.004), H.cy + 0.01, 0.01], size: [0.014, 0.05, 0.05], color: JOINT, bevel: 0.006 });
  }
  // the nose's hollow, the upper teeth and the line of the bite
  out.push({ bone: 'head', offset: [0, H.cy - 0.028, z - 0.002], size: [0.026, 0.03, 0.006], color: JOINT, bevel: 0.004, taper: [-0.5, 0] });
  out.push({ bone: 'head', offset: [0, H.cy - 0.07, z - 0.004], size: [0.09, 0.02, 0.008], color: STEEL, bevel: 0.002 });
  out.push({ bone: 'head', offset: [0, H.cy - 0.082, z - 0.005], size: [0.092, 0.004, 0.006], color: JOINT });
  // the jaw's own teeth
  out.push({ bone: 'jaw', offset: [0, 0.012, -0.05], size: [0.088, 0.016, 0.008], color: STEEL, bevel: 0.002 });
  if (r.next() < 0.45) {
    // an armoured cap over the cranium
    out.push({ bone: 'head', offset: [0, top(H) + 0.004, 0.012], size: [H.w + 0.012, 0.04, H.d * 0.84], color: 'row', bevel: 0.012 });
  } else {
    out.push({ bone: 'head', offset: [0, top(H) + 0.003, 0.02], size: [0.014, 0.012, H.d * 0.8], color: trim, bevel: 0.003 });
  }
  for (const sgn of [-1, 1]) litEye(look, H, sgn, { eyeX, eyeY }, 0.03, 0.022, 0.008, false);
  if (r.next() < 0.3) antenna(look, trim);
}

/** an antenna standing on its base, the `strap` bone, which whips: on the
 *  chest's top at his right shoulder, where no pack's frame, lid or strap
 *  runs (the back is the pack's) */
function antenna(look: Look, trim: number): void {
  look.morph!.strap = { size: [0.025, 0.4, 0.025], anchor: [0.5, 0.5, 0], pivot: [0, 0, 0], offset: [0, 0.2, 0], color: 0x1f2329 };
  look.cloth!.strap = { swing: 1, hang: false };
  look.gear.push({ bone: 'strap', offset: [0, 0.41, 0], size: [0.05, 0.03, 0.05], color: trim });
}
