// How a survivor looks (docs/systems/survivors.md): a `Look` for the rig,
// drawn from the person's seed on a stream of its own. Pure, so a person looks
// the same on every read. The face and the hair are built off the head's own
// box, not placed by hand: a feature sits on the head's front plane, inside
// its bevelled flat; hair is the head grown by the hair's depth — a cap flush
// with the face whose lower bevel dives into the forehead as the hairline,
// then sides and a back flush with it and rising inside it. What meets
// OVERLAPS, never abuts, or the taper and the bevels open a gap.

import {
  CONFIG, HAIR_STYLES, type Augment, type Body, type BoneMorph, type GarmentGear, type Gear, type HairStyle, type HeadShape,
  type Kind, type Look, type RoleKind, type Tone,
} from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { weighted } from './people.ts';

/** what shows of a person: the parts of them a look is drawn from */
export interface Sitter {
  seed: number;
  kind: Kind;
  body: Body;
  role: RoleKind;
  augment: Augment | null;
}

const LOOK_SALT = 0x7c3a91e5;
const P = CONFIG.people;
/** a machine's metal, a joint's dark */
const METAL = 0x7c828a;
const JOINT = 0x33373e;

const pick = <T>(r: Prng, xs: readonly T[]): T => xs[Math.floor(r.next() * xs.length)];
const within = (r: Prng, [lo, hi]: readonly [number, number]): number => lo + (hi - lo) * r.next();
const shade = (hex: number, k: number): number => {
  const c = (v: number): number => Math.min(255, Math.max(0, Math.round(v * k)));
  return (c((hex >> 16) & 255) << 16) | (c((hex >> 8) & 255) << 8) | c(hex & 255);
};

// ── the head as geometry ──────────────────────────────────────────────────

/** a head box at scale 1, its bevel as the rig draws it (× the role's) */
interface Head { w: number; h: number; d: number; cy: number; taper: number; bevel: number }

const bottom = (H: Head): number => H.cy - H.h / 2;
const top = (H: Head): number => H.cy + H.h / 2;
/** the head's front plane, where a face sits */
const front = (H: Head): number => -H.d / 2;
/** the head's half-width at height `y`: the taper narrows it toward the chin */
function halfW(H: Head, y: number): number {
  const u = Math.min(1, Math.max(0, (y - bottom(H)) / H.h));
  return (H.w / 2) * (1 + Math.min(H.taper, 0) * (1 - u));
}
/** a taper that runs a box from `hwTop` down to `hwBot`, as the shaped box reads it */
const taperTo = (hwTop: number, hwBot: number): [number, number] => [hwBot / hwTop - 1, 0];

// ── a look ────────────────────────────────────────────────────────────────

/** looks drawn, by sitter: the rig compares a look by identity
 *  (`PaddleRig.wear`), so the same person must be the same object */
const drawn = new Map<string, Look>();
const DRAWN_MAX = 256;

/** who a look is drawn for, as a key: two people who look alike are one */
export const sitterKey = (s: Sitter): string => `${s.seed}|${s.kind}|${s.body}|${s.role}|${s.augment ?? ''}`;

/** how a person looks, the same object on every read */
export function lookOf(s: Sitter): Look {
  const key = sitterKey(s);
  let look = drawn.get(key);
  if (!look) {
    if (drawn.size >= DRAWN_MAX) drawn.clear();
    look = draw(s);
    drawn.set(key, look);
  }
  return look;
}

function draw(s: Sitter): Look {
  const r = new Prng((s.seed ^ LOOK_SALT) >>> 0);
  const role = CONFIG.roles[s.role];
  const body = P.bodies[s.body];
  const bevelK = role.garment.bevel;
  const [jacket, own, gloves, trim] = pick(r, role.palettes);
  // trousers off another of the role's kits now and then, so two people in
  // one kit are rarely dressed alike
  const trousers = r.next() < 0.45 ? pick(r, role.palettes)[1] : own;
  const tone = (t: Tone): number => (t === 'jacket' ? jacket : t === 'trousers' ? trousers : t === 'gloves' ? gloves : t === 'trim' ? trim : t);
  const gearColour = (c: GarmentGear['color']): Gear['color'] =>
    c === 'jacket' || c === 'trousers' || c === 'gloves' || c === 'trim' ? tone(c) : c;
  const build = { height: within(r, body.height), girth: within(r, body.girth), bevel: bevelK };

  // the garment over the body
  const gear: Gear[] = role.garment.gear.map((g) => ({ ...g, color: gearColour(g.color) }));
  const morph: Record<string, BoneMorph> = merged(body.morph, role.garment.morph);
  for (const [bone, t] of Object.entries(role.garment.tint ?? {})) morph[bone] = { ...morph[bone], color: tone(t) };
  const cloth: NonNullable<Look['cloth']> = { ...role.garment.cloth };

  const look: Look = {
    palette: [jacket, trousers, gloves],
    ...(role.garment.gauntlets ? { gauntlets: true as const } : {}),
    build,
    eyes: 0x0b0d10,
    gear,
    morph,
    motion: role.motion,
    cloth,
  };
  if (s.kind === 'robot') chassis(look, r, body.head, trim);
  else person(look, r, s, body.head, body, bevelK);
  return look;
}

/** a person's head: their skin, face, hair and a cyborg's augment */
function person(look: Look, r: Prng, s: Sitter, shape: HeadShape, body: (typeof P.bodies)[Body], bevelK: number): void {
  const morph = look.morph!;
  // a head a little wider or narrower than the body's, never deeper: the face's plane holds
  const w = shape.size[0] * within(r, [0.97, 1.03]);
  const H: Head = { w, h: shape.size[1], d: shape.size[2], cy: shape.offset[1], taper: shape.taper, bevel: shape.bevel * bevelK };
  morph.head = { size: [w, H.h, H.d], offset: shape.offset, taper: [shape.taper, 0], bevel: shape.bevel };
  // a face of their own: the horde's is the fallen's
  for (const bone of ['eyeL', 'eyeR', 'maw', 'brow', 'jaw']) morph[bone] = { hide: true };
  const [skin, neck] = pick(r, P.skins);
  look.skin = skin;
  if (!morph.neck?.color) morph.neck = { ...morph.neck, color: neck };
  look.eyes = pick(r, P.irises);
  const hairColour = pick(r, P.hairColours);
  const style = weighted(r, HAIR_STYLES.filter((k) => (body.hair[k] ?? 0) > 0), (k) => body.hair[k] ?? 0);
  const beard = r.next() < body.beard ? pick(r, ['beard', 'moustache', 'full'] as const) : null;
  const side = r.next() < 0.5 ? -1 : 1;

  const f = face(look.gear, r, H, body, skin, hairColour, beard !== null && beard !== 'moustache', bevelK);
  if (beard) facialHair(look.gear, H, beard, f.mouthY, f.mouthW, shade(hairColour, 0.9), bevelK);
  hair(look, r, H, style, hairColour, bevelK);
  if (s.augment) augment(look, s.augment, side, H, f);
}

/** the face on the head's front plane, each part inside its bevelled flat */
function face(
  out: Gear[], r: Prng, H: Head, body: (typeof P.bodies)[Body], skin: number, hairColour: number, bearded: boolean, bevelK: number,
): { eyeX: number; eyeY: number; eyeW: number; eyeH: number; mouthY: number; mouthW: number } {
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
  return { eyeX, eyeY, eyeW, eyeH, mouthY, mouthW };
}

function facialHair(out: Gear[], H: Head, kind: 'beard' | 'moustache' | 'full', mouthY: number, mouthW: number, colour: number, bevelK: number): void {
  const z = front(H);
  if (kind !== 'moustache') {
    // the lower face, flush and proud of it, wrapping the jaw
    const y1 = mouthY + 0.012;
    const y0 = bottom(H) + 0.002;
    const hw1 = halfW(H, y1) + 0.003;
    const hw0 = halfW(H, y0) + 0.003;
    out.push({ bone: 'head', offset: [0, (y0 + y1) / 2, z + 0.055], size: [2 * hw1, y1 - y0, 0.12], color: colour, bevel: 0.012 / bevelK, taper: taperTo(hw1, hw0) });
  }
  if (kind !== 'beard') out.push({ bone: 'head', offset: [0, mouthY + 0.016, z - 0.006], size: [mouthW + 0.012, 0.014, 0.008], color: colour, bevel: 0.004 / bevelK });
}

/** hair as the head grown by `t`: the cap to the hairline, then a band down
 *  the sides and one down the back, each flush with the cap and rising into it */
function hair(look: Look, r: Prng, H: Head, style: HairStyle, colour: number, bevelK: number): void {
  if (style === 'bald') return;
  const out = look.gear;
  const t = style === 'buzz' ? 0.007 : style === 'curly' ? 0.022 : within(r, P.hairDepth);
  const hairline = H.cy + (style === 'buzz' ? 0.106 : style === 'ponytail' || style === 'bun' || style === 'braid' ? 0.095 : 0.101);
  const capBevel = Math.min(style === 'curly' ? 0.058 : 0.05, H.bevel + t - 0.002);
  const capLow = cap(out, H, hairline, t, capBevel, colour, bevelK);
  const into = Math.min(top(H), capLow + capBevel + 0.012);
  const temple = front(H) + 0.07;
  const short = style === 'crew' || style === 'buzz' || style === 'curly' || style === 'pixie';
  band(out, H, H.cy + (short ? 0.02 : 0.015), into, temple, t, colour, bevelK);
  band(out, H, H.cy - (short ? (style === 'pixie' ? 0.06 : 0.08) : 0.115), into, 0.02, t, colour, bevelK);
  const b = (m: number): number => m / bevelK;
  if (style === 'crew' || style === 'curly') {
    // short sideburns just before the temple, sunk into the cheek
    const y = H.cy + 0.025;
    for (const sgn of [-1, 1]) out.push({ bone: 'head', offset: [sgn * (halfW(H, y) + 0.001), y, temple - 0.012], size: [0.02, 0.05, 0.026], color: colour, bevel: b(0.006) });
  }
  if (style === 'curly') {
    // a rounded mass on the crown, sunk into the cap
    out.push({ bone: 'head', offset: [0, top(H) + t + 0.012, 0.01], size: [H.w * 0.92, 0.05, H.d * 0.88], color: colour, bevel: b(0.024) });
  }
  if (style === 'pixie') {
    // a fringe swept to one side, flush on the forehead, rising into the cap
    const sgn = r.next() < 0.5 ? -1 : 1;
    out.push({ bone: 'head', offset: [sgn * 0.045, hairline - 0.012, front(H) - 0.0035], size: [0.11, 0.036, 0.007], color: colour, bevel: b(0.006), rot: [0, 0, sgn * 0.22] });
  }
  if (style === 'ponytail' || style === 'bun') strands(out, H, temple, colour, bevelK);
  if (style === 'ponytail') tail(look, H, H.cy + 0.115, t, { size: [0.085, 0.27, 0.085], offset: [0, -0.12, 0.015], taper: [-0.45, -0.35] }, colour, -0.015, bevelK);
  if (style === 'braid') tail(look, H, H.cy - 0.02, t, { size: [0.052, 0.36, 0.052], offset: [0, -0.17, 0.012], taper: [-0.35, -0.3] }, colour, -0.3, bevelK);
  if (style === 'bun') out.push({ bone: 'head', offset: [0, top(H) - 0.035, H.d / 2 + t + 0.025], size: [0.105, 0.09, 0.09], color: colour, bevel: b(0.035) });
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

/** a ponytail or a braid: the `hair` bone, tied at its root high on the back
 *  of the head (or the nape), swinging on its spring; the tie is the kit's one
 *  accent */
function tail(look: Look, H: Head, rootY: number, t: number, shape: Pick<BoneMorph, 'size' | 'offset' | 'taper'>, colour: number, tieY: number, bevelK: number): void {
  look.morph!.hair = { ...shape, anchor: [0, (rootY - H.cy) / H.h, 0.5], pivot: [0, 0, t + 0.018], color: colour, bevel: 0.028 };
  look.cloth!.hair = { swing: 1, hang: true };
  const w = (shape.size?.[0] ?? 0.06) + 0.006;
  look.gear.push({ bone: 'hair', offset: [0, tieY, 0.013], size: [w, 0.026, w], color: 'row', bevel: 0.008 / bevelK });
}

/** a cyborg's replaced part, on the side the seed chose */
function augment(look: Look, a: Augment, side: number, H: Head, f: { eyeX: number; eyeY: number; eyeW: number; eyeH: number }): void {
  const morph = look.morph!;
  const out = look.gear;
  const lr = side < 0 ? 'L' : 'R';
  if (a === 'arm') {
    // a steel forearm and hand, a dark joint at the elbow, a plate down its back
    for (const bone of [`foreArm${lr}`, `hand${lr}`, `fingers${lr}`, `thumb${lr}`]) morph[bone] = { ...morph[bone], color: bone.startsWith('fore') ? METAL : shade(METAL, 0.82) };
    out.push({ bone: `foreArm${lr}`, offset: [0, 0, 0], size: [0.13, 0.034, 0.13], color: JOINT });
    out.push({ bone: `foreArm${lr}`, offset: [0, -0.12, 0.058], size: [0.06, 0.12, 0.012], color: shade(METAL, 0.7), bevel: 0.004 });
  } else if (a === 'optic') {
    // one eye a lens in a plate, and a housing at the temple
    const z = front(H);
    const iris = out.find((g) => g.face === 'iris' && Math.sign(g.offset[0]) === side);
    if (iris) iris.color = 0x8a5a1a;
    out.push({ bone: 'head', offset: [side * f.eyeX, f.eyeY, z - 0.0015], size: [f.eyeW + 0.02, f.eyeH + 0.02, 0.004], color: METAL, bevel: 0.003 });
    out.push({ bone: 'head', offset: [side * (halfW(H, f.eyeY) - 0.004), f.eyeY + 0.01, z + 0.03], size: [0.022, 0.05, 0.05], color: METAL, bevel: 0.006 });
  } else {
    // a reactor plate in the chest, between the harness's straps
    const d = morph.chest?.size?.[2] ?? 0.245;
    out.push({ bone: 'chest', offset: [0, 0.15, -d / 2 - 0.003], size: [0.1, 0.1, 0.01], color: JOINT, bevel: 0.01 });
    out.push({ bone: 'chest', offset: [0, 0.15, -d / 2 - 0.007], size: [0.05, 0.05, 0.008], color: 0x6a8aa6, bevel: 0.01 });
  }
}

/** a unit's head: the visor, a brow plate over it, a grille or vents for a
 *  jaw, a hub for each ear, a hood, and a crest and an antenna as the seed has
 *  them */
function chassis(look: Look, r: Prng, shape: HeadShape, trim: number): void {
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
  if (r.next() < 0.55) {
    // the antenna, standing on its base: the `strap` bone, which whips
    morph.strap = { size: [0.025, 0.4, 0.025], anchor: [0.345, 0.37, 0.5], pivot: [0, 0, 0.005], offset: [0, 0.2, 0], color: 0x1f2329 };
    look.cloth!.strap = { swing: 1, hang: false };
    out.push({ bone: 'strap', offset: [0, 0.41, 0], size: [0.05, 0.03, 0.05], color: trim });
  }
}

/** morphs layered bone by bone, the later layer winning */
function merged(...layers: (Record<string, BoneMorph> | undefined)[]): Record<string, BoneMorph> {
  const out: Record<string, BoneMorph> = {};
  for (const layer of layers) {
    if (!layer) continue;
    for (const [bone, m] of Object.entries(layer)) out[bone] = { ...out[bone], ...m };
  }
  return out;
}
