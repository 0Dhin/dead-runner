// The line-up (`people.html`), dev only: every way a survivor and a body of
// the horde varies, drawn by the app's own rigs through the live hero's lens
// (`render/hero.ts`), so they look here as they do in the game. BY AXIS holds
// one of them and changes one thing at a time (a survivor's `Pin`,
// `meta/look.ts`; a body's look and slot, `render/puppet.ts`); CROSSED lays
// two of those against each other, every pair; THE CROWD is as many as the
// game draws, filtered. A card opens its subject live: turning, in its poses
// and states, in the studio's light, midnight's or noon's. Cards are drawn
// as they near the screen, a few milliseconds a frame, and kept. See
// docs/instruments/lineup.md.

import '../ui/tokens.css';
import {
  BUILD_KINDS, CONFIG, FACIAL_HAIR, HAIR_STYLES, KINDS, PACK_KINDS, PADDLE_KINDS, ROLE_KINDS, ZOMBIE_TYPES,
  type Augment, type Body, type Kind, type PackKind, type PaddleKind, type RoleKind, type ZombieType,
} from '../config.ts';
import { EXTRAS, PARTS, featuresOf, lookOf, type ExtraKind, type PartKind, type Pin, type Sitter } from '../meta/look.ts';
import { fullName, mix, person, type Draw } from '../meta/people.ts';
import { HERO_LAYER, createHero, type HeroLens } from '../render/hero.ts';
import { looksOf, rolledHair, rolledLook } from '../render/puppet.ts';
import { toggleJoints } from '../render/shapebox.ts';
import { createSkyState, skyAt, type SkyState } from '../render/sky.ts';
import { el, fill } from '../ui/el.ts';
import { createRoom } from './studio.ts';

const P = CONFIG.people;
const S = CONFIG.studio;
const HZ = CONFIG.sim.hz;
const q = new URLSearchParams(location.search);

// ── the room ────────────────────────────────────────────────────────────────

const canvas = document.createElement('canvas');
// hidden: the hero copies out of its drawing buffer
canvas.style.display = 'none';
document.body.append(canvas);
const { stage, sim, view } = createRoom(canvas);
const hero = createHero(stage);
const stand = { x: CONFIG.arena.w / 2, y: sim.paddle.y };
sim.paddle.x = sim.paddle.px = stand.x;
// the horde's meshes, which the hero's lens does not see in the game; here
// nothing else is on the board
for (const name of ['bodies', 'bodyEyes']) stage.scene.getObjectByName(name)?.layers.enable(HERO_LAYER);
const bearer = stage.scene.getObjectByName('paddle');
const bearerLights = stage.scene.getObjectByName('paddleLights');
// as under a screen: the rig and the balls show only for a hero pass
view.chrome(false);
// one render through the stage's own camera: the key's shadow map is made
// there, and a hero pass never draws it (`Stage.lend`) — every body would
// sample a map that does not exist yet
stage.renderer.render(stage.scene, stage.camera);

/** a card's ground, the page's `--lu-card`: the renderer paints it */
const CARD = '#14161b';
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** where the lens stands for a body: the pivot is `standOff` behind the sim
 *  point it is handed (`Hero.render`), so it is handed that much short */
const STAND_OFF = CONFIG.render.paddle.shield.rest.standOff;
/** a card's framing: the portrait's, closed in so a figure fills its card
 *  (a zoom under the portrait's closes in) */
const FRAME = { zoom: 0.8, lift: 0.08 };
/** a face's close-up: closer still, and the lift raises the aim from the
 *  body's middle to the head */
const FACE = { zoom: 0.36, lift: 0.66 };
/** A body's framing, off its kind's height and girth: from under the feet to
 *  over the head, wide enough for a brute's arms, aimed at its middle. The
 *  lens's box is `studio.frame.body`, and its aim is that box's middle. */
function bodyFrame(type: ZombieType): { zoom: number; lift: number } {
  const def = CONFIG.zombies[type];
  const box = S.frame.body;
  return {
    zoom: ((def.height + 0.3) / box.h) * Math.max(1, def.girth * 0.85),
    lift: (def.height + 0.2) / 2 - (box.h / 2 - box.floor),
  };
}
/** seconds between a cheering subject's cleared boards */
const CHEER_EVERY = 2.6;
/** milliseconds of every frame the cards may take */
const BUDGET = 14;
/** a crowd grows by this many as its end nears the screen, to its most */
const CROWD = { step: 60, most: 1200 };
/** card widths, CSS px */
const SIZES = { s: 88, m: 124, l: 168, xl: 232 } as const;
type Size = keyof typeof SIZES;

// ── what is looked at ───────────────────────────────────────────────────────

/** a body of the horde: its kind, the slot it walks in (its height, tone
 *  and gait are the slot's) and the tick it walked on (its look and hair are
 *  rolled off both; a negative tick is the kind's signature) */
interface Horde { type: ZombieType; slot: number; enter: number }
/** a card: a survivor with what is pinned, or a body; what it says; whether
 *  it is a face */
interface Card { title: string; person?: { sitter: Sitter; pin: Pin }; body?: Horde; face?: boolean }
/** one value of a thing a survivor varies by: the sitter it changes, what it pins */
interface Value { label: string; over?: Partial<Sitter>; pin?: Pin }
/** a thing that varies, and every value it takes; a face's is drawn close */
interface Axis { id: string; title: string; values: Value[]; face?: boolean }

/** the survivor the axes change one thing of. `kind` is a human's or a
 *  cyborg's; a machine's body makes it a robot */
interface Ref { body: Body; kind: Kind; role: RoleKind; augment: Augment; seed: number }
type Light = 'studio' | 'night' | 'noon';

/** a URL's value, if the page knows it */
const one = <T extends string>(key: string, of: readonly T[]): T | null => {
  const v = q.get(key);
  return v !== null && (of as readonly string[]).includes(v) ? (v as T) : null;
};
const LIGHTS = ['studio', 'night', 'noon'] as const;

/** everything the page is showing, and its URL */
const state = {
  mode: (q.has('horde') ? 'horde' : 'people') as 'people' | 'horde',
  ref: { body: 'masc', kind: 'human', role: 'sentry', augment: 'arm', seed: Number(q.get('seed')) || 1 } as Ref,
  kin: one('kin', ZOMBIE_TYPES) ?? 'walker',
  size: one('size', Object.keys(SIZES) as Size[]) ?? 'm',
  light: one('light', LIGHTS) ?? 'studio',
  rows: q.get('rows') ?? 'hair',
  cols: q.get('cols') ?? 'skin',
  crowd: Number(q.get('wall')) || 1,
  /** the crowd's filter: survivors by body, kind and role; the horde by kind */
  only: { body: null as Body | null, kind: one('only-kind', KINDS), role: one('only-role', ROLE_KINDS), type: one('only-type', ZOMBIE_TYPES) },
  /** how many the crowd shows */
  shown: CROWD.step,
  /** the bodies joined and rounded (the table's), or the rigid boxes */
  joined: true,
};
if (q.has('boxes')) state.joined = toggleJoints();

function writeUrl(): void {
  const u = new URLSearchParams();
  const r = state.ref;
  if (state.mode === 'horde') u.set('horde', '');
  if (r.seed !== 1) u.set('seed', String(r.seed));
  if (r.body !== 'masc') u.set('body', r.body);
  if (r.kind !== 'human') u.set('kind', r.kind);
  if (r.role !== 'sentry') u.set('role', r.role);
  if (r.augment !== 'arm') u.set('aug', r.augment);
  if (state.kin !== 'walker') u.set('kin', state.kin);
  if (state.size !== 'm') u.set('size', state.size);
  if (state.light !== 'studio') u.set('light', state.light);
  if (state.rows !== 'hair') u.set('rows', state.rows);
  if (state.cols !== 'skin') u.set('cols', state.cols);
  if (state.crowd !== 1) u.set('wall', String(state.crowd));
  for (const [k, v] of Object.entries(state.only)) if (v) u.set(`only-${k}`, v);
  if (!state.joined) u.set('boxes', '');
  history.replaceState(null, '', `${location.pathname}${u.size ? `?${u.toString().replace(/=(?=&|$)/g, '')}` : ''}`);
}

const sitterOf = (r: Ref, over: Partial<Sitter> = {}): Sitter => {
  const body = over.body ?? r.body;
  const kind = over.kind ?? (P.bodies[body].chassis ? 'robot' : r.kind);
  return { seed: r.seed, kind, body, role: over.role ?? r.role, augment: kind === 'cyborg' ? over.augment ?? r.augment : null };
};
/** the roles a kind may take */
const rolesOf = (kind: Kind): RoleKind[] => ROLE_KINDS.filter((k) => CONFIG.roles[k].kinds.includes(kind));
/** the kinds a body is drawn for */
const kindsOf = (b: Body): Kind[] => KINDS.filter((k) => P.kinds[k].bodies.includes(b));
const BODIES: Body[] = KINDS.flatMap((k) => P.kinds[k].bodies).filter((b, i, a) => a.indexOf(b) === i);

// the reference off the URL, each part checked against the one before
{
  const r = state.ref;
  r.body = one('body', BODIES) ?? r.body;
  r.kind = one('kind', kindsOf(r.body)) ?? kindsOf(r.body)[0];
  r.role = one('role', rolesOf(r.kind)) ?? rolesOf(r.kind)[0];
  r.augment = one('aug', P.augments) ?? r.augment;
  state.only.body = one('only-body', BODIES);
}

/** Every thing a survivor varies by, each value changing that one thing of
 *  the reference. A body shows only what its tables can draw. */
function peopleAxes(): Axis[] {
  const base = sitterOf(state.ref);
  const body = P.bodies[base.body];
  const out: Axis[] = [];
  const weighs = <K extends string>(keys: readonly K[], w: Partial<Record<K, number>> | undefined): K[] => keys.filter((k) => (w?.[k] ?? 0) > 0);
  if (!body.chassis) {
    out.push({ id: 'body', title: 'Body', values: KINDS.flatMap((k) => P.kinds[k].bodies.filter((b) => !P.bodies[b].chassis).map((b) => ({ label: `${P.kinds[k].name} · ${b}`, over: { kind: k, body: b, augment: k === 'cyborg' ? state.ref.augment : null } }))) });
  } else {
    out.push({ id: 'body', title: 'Chassis', values: P.kinds.robot.bodies.map((b) => ({ label: b, over: { body: b } })) });
  }
  out.push({ id: 'role', title: 'Role', values: rolesOf(base.kind).map((r) => ({ label: CONFIG.roles[r].name, over: { role: r } })) });
  out.push({ id: 'kit', title: 'Kit', values: CONFIG.roles[base.role].palettes.map((_, i) => ({ label: `kit ${i + 1}`, pin: { palette: i } })) });
  out.push({ id: 'build', title: 'Build', values: weighs(BUILD_KINDS, body.builds).map((b) => ({ label: b, pin: { build: b } })) });
  if (body.heads.length > 1) out.push({ id: 'head', title: 'Head', face: true, values: body.heads.map((_, i) => ({ label: `head ${i + 1}`, pin: { head: i } })) });
  if (!body.chassis) {
    out.push({ id: 'skin', title: 'Skin', face: true, values: P.skins.map((_, i) => ({ label: `skin ${i + 1}`, pin: { skin: i } })) });
    out.push({ id: 'hair', title: 'Hair', face: true, values: weighs(HAIR_STYLES, body.hair).map((h) => ({ label: h, pin: { hair: h } })) });
    const facial = weighs(FACIAL_HAIR, body.facial);
    if (facial.length > 1) out.push({ id: 'facial', title: 'Facial hair', face: true, values: facial.map((f) => ({ label: f, pin: { facial: f } })) });
    const none = { scar: false, glasses: false, plate: false };
    out.push({
      id: 'marks', title: 'Marks', face: true,
      values: [
        { label: 'none', pin: none }, { label: 'scar', pin: { ...none, scar: true } }, { label: 'glasses', pin: { ...none, glasses: true } },
        ...(base.kind === 'cyborg' ? [{ label: 'scalp plate', pin: { ...none, plate: true } }] : []),
      ],
    });
  }
  if (base.kind === 'cyborg') out.push({ id: 'augment', title: 'Augment', values: P.augments.map((a) => ({ label: a, over: { augment: a } })) });
  // what is worn past the role, or built on past the chassis: each alone
  if (body.chassis) {
    const parts = Object.keys(PARTS[body.chassis]) as PartKind[];
    out.push({ id: 'parts', title: 'Parts', values: [{ label: 'none', pin: { parts: [] } }, ...parts.map((k) => ({ label: k, pin: { parts: [k] } }))] });
  } else {
    const extras = (Object.keys(EXTRAS) as ExtraKind[]).filter((k) => EXTRAS[k].roles.includes(base.role));
    out.push({ id: 'extras', title: 'Extras', values: [{ label: 'none', pin: { extras: [] } }, ...extras.map((k) => ({ label: k, pin: { extras: [k] } }))] });
  }
  return out;
}

/** a survivor's card: the reference with `v` applied */
function personCard(v: Value, face = false): Card {
  const sitter = { ...sitterOf(state.ref), ...v.over };
  return { title: v.label, person: { sitter, pin: v.pin ?? {} }, face };
}

/** the first walk-on tick a slot rolls `look` (and `hair`) on, by the
 *  puppets' own roll: a body is dressed by when it walked on */
function enterFor(type: ZombieType, slot: number, look: number, hair?: number): number {
  for (let e = 0; e < 100_000; e++) {
    if (rolledLook(type, slot, e) === look && (hair === undefined || rolledHair(slot, e) === hair)) return e;
  }
  return -1;
}

/** the slots bodies are shown in, apart in height and tone (their jitter is
 *  the slot's) and never the one a body subject stands in by default */
const SLOTS = [S.slot, 1, 12, 23, 34, 45, 56, 67];

/** the crowd: survivors as the game draws them, off consecutive seeds and
 *  kept to the filter; or the horde as a board walks it on — the kinds as a
 *  board mixes them, each in a slot and on a tick of its own */
function crowd(n: number): Card[] {
  const out: Card[] = [];
  if (state.mode === 'people') {
    const o = state.only;
    const kinds = o.body ? kindsOf(o.body) : null;
    const draw: Draw = {};
    if (o.role) draw.role = o.role;
    if (o.body) draw.body = o.body;
    if (o.kind) draw.kind = o.kind;
    else if (kinds?.length === 1) draw.kind = kinds[0];
    // a body names its kinds, and a role the kinds it may be: a draw that
    // cannot be met draws nobody
    if (o.kind && o.body && !kindsOf(o.body).includes(o.kind)) return out;
    if (o.role && draw.kind && !CONFIG.roles[o.role].kinds.includes(draw.kind)) return out;
    for (let i = 0; out.length < n && i < n * 40; i++) {
      const p = person(state.crowd * 100_003 + i, draw);
      if (o.body && p.body !== o.body) continue;
      out.push({ title: fullName(p), person: { sitter: p, pin: {} } });
    }
    return out;
  }
  const mixed: ZombieType[] = ['walker', 'walker', 'walker', 'runner', 'runner', 'brute', 'warden'];
  for (let i = 0; i < n; i++) {
    const type = state.only.type ?? mixed[i % mixed.length];
    // hashed, not stepped: the roll is a sum of irrationals, and a slot and a
    // tick walked in steps roll the same look side by side
    const slot = mix(state.crowd, i) % CONFIG.pools.zombies;
    const enter = mix(i, state.crowd) % 100_000;
    const l = looksOf(type)[rolledLook(type, slot, enter)];
    out.push({ title: `${CONFIG.zombies[type].name} · ${l.outfit}`, body: { type, slot, enter } });
  }
  return out;
}

/** what a card is, in a line: a survivor's seed's choices and pins; a body's
 *  kind, look, hair and slot */
function line(c: Card): string {
  if (c.body) {
    const { type, slot, enter } = c.body;
    const look = rolledLook(type, slot, enter);
    const l = looksOf(type)[look];
    const hair = CONFIG.zombies[type].outfits.find((o) => o.name === l.outfit)?.hair === 'natural' ? ` · hair ${rolledHair(slot, enter) + 1}` : '';
    return `${CONFIG.zombies[type].name} — ${l.outfit} ${l.colour + 1}${hair} · slot ${slot}${enter < 0 ? ' · signature' : ''}`;
  }
  const { sitter, pin } = c.person!;
  const f = featuresOf(sitter, pin);
  const who = `${CONFIG.roles[sitter.role].name} · ${P.kinds[sitter.kind].name} ${sitter.body}${sitter.augment ? ` · ${sitter.augment}` : ''}`;
  const looks = [f.build, f.hair, f.facial !== 'none' ? f.facial : '', f.scar ? 'scar' : '', f.glasses ? 'glasses' : '', f.plate ? 'plate' : '', ...f.extras, ...f.parts].filter(Boolean).join(' · ');
  return `${who} — ${looks} · seed ${sitter.seed}`;
}

// ── the board's bodies ──────────────────────────────────────────────────────

/** every body off the board, and the puppets told (a slot is dressed as it
 *  walks on, so a new look needs the slot to have walked off first) */
function clearBodies(): void {
  for (let i = 0; i < sim.zombieCount; i++) sim.zombies[i].alive = false;
  view.update(sim, 1, 0);
}

const bodyAt = (slot: number): (typeof sim.zombies)[number] => sim.zombies[slot];
/** a body walked onto its mark, in no state; `y` where it stands */
function walkOn(b: Horde, fallen = false, y = stand.y): ReturnType<typeof bodyAt> {
  const z = sim.zombies[b.slot];
  const def = CONFIG.zombies[b.type];
  Object.assign(z, {
    type: b.type, def, r: def.r, hp: def.hp, alive: true, pending: false, breached: false, fallen,
    commitAt: -1, staggerUntil: 0, chillUntil: 0, burnUntil: 0, pressing: false, paused: false,
    enterTick: b.enter, holdUntil: -1, kx: 0, ky: 0, vx: 0, vy: def.speed,
  });
  z.x = z.px = stand.x;
  z.y = z.py = y;
  return bodyAt(b.slot);
}

function showBearer(on: boolean): void {
  if (bearer) bearer.visible = on;
  if (bearerLights) bearerLights.visible = on;
}

/** the ball waiting on the shield, as a serve leaves it (the display pose
 *  holds it in the free hand), or none: braced mid-rally, both hands on */
function waiting(on: boolean): void {
  const b = sim.balls[0];
  for (const x of sim.balls) if (x !== b) x.alive = false;
  b.alive = on;
  b.attached = on;
  b.kind = 'standard';
  b.hold = 0;
  b.holdSpeed = 0;
}

const skies: Record<Exclude<Light, 'studio'>, SkyState> = { night: createSkyState(), noon: createSkyState() };
skyAt(0, skies.night);
skyAt(12, skies.noon);
/** the lens for a framing in a light, turned `yaw` */
function lensOf(frame: { zoom: number; lift: number } | null, light: Light, yaw = 0): HeroLens {
  const lens: HeroLens = { yaw };
  if (frame) lens.frame = frame;
  if (light !== 'studio') lens.sky = skies[light];
  return lens;
}

// ── a card's picture: sat for as the Camp sits a portrait, drawn onto its card

/**
 * A card's subject drawn onto its own canvas, on the card's ground in one
 * pass (no matte: the card is its ground): a survivor in the portrait's pose,
 * settled; a body walked onto its mark (the gait rides distance, so a stride
 * has to be walked). The open subject is dressed again after.
 */
function sitFor(c: Card, plate: HTMLCanvasElement): boolean {
  const lens = lensOf(c.face ? FACE : c.body ? bodyFrame(c.body.type) : FRAME, state.light);
  let ok: boolean;
  if (c.body) {
    showBearer(false);
    view.fallen(null, null);
    clearBodies();
    const def = CONFIG.zombies[c.body.type];
    const z = walkOn(c.body, false, stand.y + def.speed * S.walk.frames * S.walk.dt);
    for (let i = 0; i < S.walk.frames; i++) {
      z.px = z.x;
      z.py = z.y;
      z.y -= def.speed * S.walk.dt;
      view.update(sim, 1, S.walk.dt);
    }
    view.hero(true, false);
    ok = hero.render(plate, z.x, z.y - STAND_OFF, CARD, lens);
    view.hero(false);
    clearBodies();
  } else {
    const { sitter, pin } = c.person!;
    // a cheering subject's cleared board would cheer the portrait too
    sim.phase = 'ready';
    showBearer(true);
    clearBodies();
    view.fallen(null, null);
    view.wear(lookOf(sitter, pin));
    view.pack(null);
    view.drive(true);
    view.shield('cordon');
    view.paint(null);
    view.showcase(false);
    view.sit(true);
    sim.paddle.x = sim.paddle.px = stand.x;
    for (let i = 0; i < S.settle; i++) view.update(sim, 1, S.walk.dt);
    view.hero(true, false);
    ok = hero.render(plate, sim.paddle.x, sim.paddle.y, CARD, lens);
    view.hero(false);
    view.sit(false);
  }
  live.fresh = true;
  return ok;
}

/** What a card's picture depends on: its subject, framing, the light, the
 *  joints and the card's size. A picture is drawn once a key and kept. */
function keyOf(c: Card): string {
  const who = c.body ? ['h', c.body.type, c.body.slot, c.body.enter] : ['p', c.person!.sitter, c.person!.pin];
  return JSON.stringify([who, c.face === true, state.light, state.joined, state.size]);
}

interface Picture { canvas: HTMLCanvasElement; card: Card; drawn: boolean; tries: number }
/** every picture made, by key; the oldest go past `most` */
const pictures = new Map<string, Picture>();
const MOST_KEPT = 2400;
/** the pictures not yet drawn, in the page's order */
let todo: Picture[] = [];
/** canvases on or near the screen: drawn first */
const near = new Set<Element>();
const watch = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) near.add(e.target);
    else near.delete(e.target);
  }
}, { rootMargin: '600px 0px' });

/** the keys on the page: a subject shown twice gets a picture of its own */
let shown = new Map<string, number>();

function pictureFor(c: Card): HTMLCanvasElement {
  const once = keyOf(c);
  const n = shown.get(once) ?? 0;
  shown.set(once, n + 1);
  const key = n ? `${once}#${n}` : once;
  let p = pictures.get(key);
  if (!p) {
    p = { canvas: el('canvas', { class: 'lu-card__art' }), card: c, drawn: false, tries: 0 };
    pictures.set(key, p);
    if (pictures.size > MOST_KEPT) {
      const oldest = pictures.keys().next().value!;
      const gone = pictures.get(oldest)!;
      watch.unobserve(gone.canvas);
      pictures.delete(oldest);
    }
    watch.observe(p.canvas);
  }
  if (!p.drawn && !todo.includes(p)) todo.push(p);
  return p.canvas;
}

// ── the open subject, live ──────────────────────────────────────────────────

type Pose = 'show' | 'braced' | 'walk' | 'cheer' | 'fallen';
/** a body's states, as the sim sets them and the puppets and the view read
 *  them: walking on, committed to a lunge, alight, chilled, staggered */
type State = 'walk' | 'lunge' | 'burning' | 'chilled' | 'staggered';

const live = {
  card: null as Card | null,
  node: null as HTMLElement | null,
  pose: 'show' as Pose,
  state: 'walk' as State,
  light: 'studio' as Light,
  yaw: 0,
  turning: true,
  face: false,
  shield: 'cordon' as PaddleKind,
  pack: 'satchel' as PackKind | null,
  t: 0,
  /** the board has to be set again: another card, or a picture was taken */
  fresh: true,
  /** where the walking body is down the lane, kept across a picture taken */
  y: stand.y + 1.5,
  /** the sim's clock, which the room never steps: a state's time runs on it */
  ticks: 0,
  /** when the state was last set going, in ticks */
  at: 0,
};

/** the body walking down the lane toward the lens, and round again */
function stride(z: (typeof sim.zombies)[number], speed: number, dt: number): void {
  z.px = z.x;
  z.py = z.y;
  z.y -= speed * dt;
  if (z.y < stand.y - 1.5) z.y = z.py = stand.y + 1.5;
  live.y = z.y;
}

function drawLive(plate: HTMLCanvasElement, dt: number): void {
  const c = live.card;
  if (!c) return;
  live.t += dt;
  live.ticks += dt * HZ;
  sim.tick = Math.floor(live.ticks);
  if (live.turning) live.yaw = ((live.yaw + dt * 24 + 180) % 360) - 180;
  let px = stand.x;
  let py = stand.y;
  const fresh = live.fresh;
  if (fresh) { clearBodies(); live.fresh = false; }
  if (c.body) {
    showBearer(false);
    waiting(false);
    view.fallen(null, null);
    const def = CONFIG.zombies[c.body.type];
    const z = fresh ? walkOn(c.body, false, live.y) : bodyAt(c.body.slot);
    // a state is set going, and again once it has played out
    const again = sim.tick - live.at > 2.5 * HZ;
    if (again) live.at = sim.tick;
    z.commitAt = live.state === 'lunge' ? live.at : -1;
    z.burnUntil = live.state === 'burning' ? sim.tick + HZ : 0;
    z.chillUntil = live.state === 'chilled' ? sim.tick + HZ : 0;
    z.staggerUntil = live.state === 'staggered' && sim.tick - live.at < 0.5 * HZ ? live.at + 0.5 * HZ : 0;
    stride(z, live.state === 'lunge' ? def.speed * 2.2 : live.state === 'chilled' ? def.speed * 0.5 : live.state === 'staggered' ? 0 : def.speed, dt);
    px = z.x;
    py = z.y - STAND_OFF;
  } else {
    const look = lookOf(c.person!.sitter, c.person!.pin);
    waiting(live.pose === 'show');
    if (live.pose === 'fallen') {
      showBearer(false);
      view.fallen(look, null, live.shield !== 'hands' ? live.shield : null);
      const def = CONFIG.zombies.walker;
      const z = fresh ? walkOn({ type: 'walker', slot: S.slot, enter: -1 }, true, live.y) : bodyAt(S.slot);
      stride(z, def.speed, dt);
      px = z.x;
      py = z.y - STAND_OFF;
    } else {
      showBearer(true);
      view.fallen(null, null);
      view.wear(look);
      view.shield(live.shield);
      view.pack(live.pack);
      view.paint(null);
      view.drive(true);
      view.showcase(live.pose === 'show');
      // a cleared board is what cheers, so the board clears again and again
      sim.phase = live.pose === 'cheer' ? (live.t % CHEER_EVERY < CHEER_EVERY - 0.4 ? 'cleared' : 'playing') : 'ready';
      const p = sim.paddle;
      p.px = p.x;
      // side to side along the line: the stride rides the shield's speed
      p.x = live.pose === 'walk' ? stand.x + 1.6 * Math.sin(live.t * 1.1) : stand.x;
      px = p.x;
    }
  }
  view.update(sim, 1, dt);
  view.hero(true, !c.body && live.pose === 'show');
  hero.render(plate, px, py, CARD, lensOf(live.face ? FACE : null, live.light, live.yaw));
  view.hero(false);
}

// ── the page's pieces ───────────────────────────────────────────────────────

const choose = <T extends string>(label: string, options: readonly T[], value: T, on: (v: T) => void, name: (v: T) => string = cap): HTMLElement => {
  const select = el('select', { class: 'lu-select' }, ...options.map((o) => el('option', { value: o, text: name(o), selected: o === value })));
  select.addEventListener('change', () => on(select.value as T));
  return el('label', 'lu-field', el('span', { class: 't-footnote', text: label }), select);
};
const button = (text: string, on: () => void, pressed = false, wide = false): HTMLButtonElement =>
  el('button', { class: `lu-btn${pressed ? ' is-on' : ''}${wide ? ' lu-btn--wide' : ''} t-footnote`, text, type: 'button', onclick: on });
/** one of a few, as a segmented control */
function segmented<T extends string>(options: readonly [T, string][], value: T, on: (v: T) => void): HTMLElement {
  return el('div', 'lu-seg', ...options.map(([v, text]) => el('button', { class: `t-footnote${v === value ? ' is-on' : ''}`, type: 'button', text, onclick: () => on(v) })));
}

/** the card's hover: what was drawn, in words */
const tip = el('div', { class: 'lu-tip', hidden: true });
document.body.append(tip);
function tipAt(e: MouseEvent, c: Card | null): void {
  if (!c) { tip.hidden = true; return; }
  fill(tip, el('b', { text: c.title }), line(c));
  tip.hidden = false;
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
  const y = e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 18;
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}

function cardEl(c: Card, title = true): HTMLElement {
  const node = el('button', { class: 'lu-card', type: 'button' },
    pictureFor(c),
    title ? el('span', { class: 'lu-card__title', text: c.title }) : null,
  );
  node.addEventListener('click', () => openCard(c, node));
  node.addEventListener('mousemove', (e) => tipAt(e, c));
  node.addEventListener('mouseleave', (e) => tipAt(e, null));
  return node;
}

interface Section { id: string; title: string; n: number; node: HTMLElement }

function section(id: string, title: string, n: number, body: HTMLElement, opts: { note?: string | undefined; tools?: HTMLElement | null } = {}): Section {
  const node = el('section', { class: 'lu-section', id },
    el('div', 'lu-section__head',
      el('h2', { class: 'lu-section__title t-title-3', text: title }),
      el('span', { class: 'lu-section__n t-footnote', text: String(n) }),
      opts.tools ? el('div', 'lu-section__tools', opts.tools) : null,
    ),
    opts.note ? el('p', { class: 'lu-section__note t-footnote', text: opts.note }) : null,
    body,
  );
  return { id, title, n, node };
}

const grid = (cards: Card[], title = true): HTMLElement => el('div', 'lu-grid', ...cards.map((c) => cardEl(c, title)));

/** Two things against each other, every pair: a row a value of one, a column
 *  of the other, everything else the reference's (the horde: a kind's looks
 *  against the slots' bodies). */
function crossed(rows: { label: string }[], cols: { label: string }[], at: (r: number, c: number) => Card): HTMLElement {
  const w = `var(--lu-card-w)`;
  const g = el('div', { class: 'lu-cross__grid', style: `grid-template-columns: max-content repeat(${cols.length}, ${w})` },
    el('div', null),
    ...cols.map((c) => el('div', { class: 'lu-cross__h', text: c.label })),
  );
  rows.forEach((r, i) => {
    g.append(el('div', { class: 'lu-cross__h lu-cross__h--row', text: r.label }));
    cols.forEach((_, j) => g.append(cardEl(at(i, j), false)));
  });
  return el('div', 'lu-cross', g);
}

// ── the sections ────────────────────────────────────────────────────────────

function peopleSections(): Section[] {
  const axes = peopleAxes();
  const out: Section[] = [];
  const ref: Card = { title: 'The reference', person: { sitter: sitterOf(state.ref), pin: {} } };
  const refFace: Card = { ...ref, title: 'Their face', face: true };
  out.push(section('reference', 'The reference', 1,
    el('div', 'lu-ref', cardEl(ref), cardEl(refFace),
      el('div', 'lu-ref__text',
        el('div', { class: 't-headline', text: fullName(person(state.ref.seed, { kind: ref.person!.sitter.kind, body: ref.person!.sitter.body, role: ref.person!.sitter.role })) }),
        el('div', { class: 't-subhead', text: line(ref) }),
        el('div', { class: 't-footnote', text: 'Every section below changes one thing of this person, or two, and leaves the rest theirs. The seed and the controls on the left choose them; [ and ] step the seed, R draws another.' }),
      )),
  ));
  for (const a of axes) out.push(section(`by-${a.id}`, a.title, a.values.length, grid(a.values.map((v) => personCard(v, a.face)))));

  // crossed: every pair of two axes
  const byId = new Map(axes.map((a) => [a.id, a]));
  const rows = byId.get(state.rows) ?? axes[0];
  const cols = byId.get(state.cols === rows.id ? axes.find((a) => a.id !== rows.id)!.id : state.cols) ?? axes[1];
  const face = rows.face === true && cols.face === true;
  const pick = (label: string, value: string, on: (v: string) => void): HTMLElement =>
    choose(label, axes.map((a) => a.id), value, on, (id) => byId.get(id)!.title);
  out.push(section('crossed', `Crossed · ${rows.title} × ${cols.title}`, rows.values.length * cols.values.length,
    crossed(rows.values, cols.values, (i, j) => {
      const r = rows.values[i];
      const c = cols.values[j];
      return personCard({ label: `${r.label} · ${c.label}`, over: { ...r.over, ...c.over }, pin: { ...r.pin, ...c.pin } }, face);
    }),
    {
      note: 'Every pair of two things, the rest the reference\'s. Where both are about the face, drawn close.',
      tools: el('div', 'lu-row',
        pick('Rows', rows.id, (v) => { state.rows = v; redraw(); }),
        pick('Columns', cols.id, (v) => { state.cols = v; redraw(); })),
    },
  ));

  // the crowd
  const o = state.only;
  const roles = o.kind ? rolesOf(o.kind) : ROLE_KINDS;
  const cards = crowd(state.shown);
  out.push(section('crowd', 'The crowd', cards.length, crowdBody(cards), {
    note: 'People as the game draws them for a roster, one seed after another. It grows as you reach its end.',
    tools: el('div', 'lu-row',
      choose('Body', ['any', ...BODIES] as const, o.body ?? 'any', (b) => { o.body = b === 'any' ? null : b; restartCrowd(); }),
      choose('Kind', ['any', ...KINDS] as const, o.kind ?? 'any', (k) => { o.kind = k === 'any' ? null : k; restartCrowd(); }, (k) => (k === 'any' ? 'Any' : P.kinds[k].name)),
      choose('Role', ['any', ...roles] as const, o.role ?? 'any', (r) => { o.role = r === 'any' ? null : r; restartCrowd(); }, (r) => (r === 'any' ? 'Any' : CONFIG.roles[r].name)),
      button('Another crowd', () => { state.crowd++; restartCrowd(); })),
  }));
  return out;
}

function hordeSections(): Section[] {
  const out: Section[] = [];
  const body = (title: string, b: Horde): Card => ({ title, body: b });
  out.push(section('kinds', 'The kinds · each its signature', ZOMBIE_TYPES.length,
    grid(ZOMBIE_TYPES.map((t) => body(CONFIG.zombies[t].name, { type: t, slot: S.slot, enter: -1 })))));
  for (const t of ZOMBIE_TYPES) {
    const looks = looksOf(t);
    out.push(section(`looks-${t}`, `${CONFIG.zombies[t].name} · every look`, looks.length,
      grid(looks.map((l, i) => body(`${l.outfit} ${l.colour + 1}`, { type: t, slot: S.slot, enter: enterFor(t, S.slot, i) }))),
      { note: t === ZOMBIE_TYPES[0] ? 'An outfit in each of its colourways, on the same body: what a slot rolls as it walks on.' : undefined }));
  }
  const looks = looksOf(state.kin);
  const natural = CONFIG.zombies[state.kin].outfits.flatMap((o) => o.top.map(() => o.hair === 'natural')).indexOf(true);
  if (natural >= 0) {
    out.push(section('hair', `Hair · ${CONFIG.zombies[state.kin].name}, ${looks[natural].outfit}`, CONFIG.hair.length,
      grid(CONFIG.hair.map((_, h) => body(`hair ${h + 1}`, { type: state.kin, slot: S.slot, enter: enterFor(state.kin, S.slot, natural, h) })))));
  }
  out.push(section('bodies', `Bodies · ${CONFIG.zombies[state.kin].name}`, SLOTS.length,
    grid(SLOTS.map((slot) => body(`slot ${slot}`, { type: state.kin, slot, enter: -1 }))),
    { note: 'Each slot its own height, tone, warmth and gait.' }));
  const slots = SLOTS.map((s) => ({ label: `slot ${s}` }));
  out.push(section('crossed', `Crossed · ${CONFIG.zombies[state.kin].name}'s looks × bodies`, looks.length * SLOTS.length,
    crossed(looks.map((l) => ({ label: `${l.outfit} ${l.colour + 1}` })), slots,
      (i, j) => body(`${looks[i].outfit} ${looks[i].colour + 1} · slot ${SLOTS[j]}`, { type: state.kin, slot: SLOTS[j], enter: enterFor(state.kin, SLOTS[j], i) })),
    { note: 'Every look on every body: the kind chosen on the left.' }));
  const cards = crowd(state.shown);
  out.push(section('crowd', 'The crowd', cards.length, crowdBody(cards), {
    note: 'Bodies as a board walks them on, each slot and tick its own. It grows as you reach its end.',
    tools: el('div', 'lu-row',
      choose('Kind', ['mixed', ...ZOMBIE_TYPES] as const, state.only.type ?? 'mixed', (t) => { state.only.type = t === 'mixed' ? null : t; restartCrowd(); }, (t) => (t === 'mixed' ? 'As a board mixes' : CONFIG.zombies[t].name)),
      button('Another crowd', () => { state.crowd++; restartCrowd(); })),
  }));
  return out;
}

/** the crowd's grid, and the mark past its end that grows it */
let crowdGrid: HTMLElement | null = null;
const more = el('div', 'lu-more');
/** a step more of the crowd, and another while its end is still near: the
 *  observer says only when the end comes near, not that it stayed */
function growCrowd(): void {
  if (!crowdGrid || !crowdGrid.isConnected || state.shown >= CROWD.most) return;
  const had = crowdGrid.childElementCount;
  state.shown = Math.min(CROWD.most, state.shown + CROWD.step);
  const cards = crowd(state.shown).slice(had);
  if (!cards.length) return;
  for (const c of cards) crowdGrid.append(cardEl(c));
  const n = document.querySelector('#crowd .lu-section__n');
  if (n) n.textContent = String(crowdGrid.childElementCount);
  navCount('crowd', crowdGrid.childElementCount);
  requestAnimationFrame(() => { if (more.getBoundingClientRect().top < innerHeight + 900) growCrowd(); });
}
const grow = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) growCrowd(); }, { rootMargin: '900px 0px' });
grow.observe(more);

function crowdBody(cards: Card[]): HTMLElement {
  crowdGrid = cards.length ? grid(cards) : null;
  return el('div', null, crowdGrid ?? el('p', { class: 'lu-empty t-footnote', text: 'Nobody is drawn that way.' }), more);
}

function restartCrowd(): void {
  state.shown = CROWD.step;
  redraw();
}

// ── the page ────────────────────────────────────────────────────────────────

const side = el('aside', 'lu-side');
const main = el('main', 'lu-main');
document.body.append(side, main);
const navLinks = new Map<string, HTMLAnchorElement>();
const status = el('div', { class: 'lu-status t-footnote' });

function navCount(id: string, n: number): void {
  const a = navLinks.get(id);
  const s = a?.querySelector('.lu-nav__n');
  if (s) s.textContent = String(n);
}

function sidebar(sections: Section[]): void {
  const r = state.ref;
  const horde = state.mode === 'horde';
  const set = (patch: Partial<Ref>): void => {
    const next = { ...r, ...patch };
    if (patch.body) {
      const kinds = kindsOf(next.body);
      if (!kinds.includes(next.kind)) next.kind = kinds[0];
    }
    if (!rolesOf(next.kind).includes(next.role)) next.role = rolesOf(next.kind)[0];
    state.ref = next;
    redraw();
  };
  const seedIn = el('input', { class: 'lu-input', type: 'number', min: '1', value: String(r.seed) });
  seedIn.addEventListener('change', () => { const s = Math.max(1, Math.floor(Number(seedIn.value)) || 1); set({ seed: s }); });
  const kinds = kindsOf(r.body);
  fill(side,
    el('div', 'lu-brand',
      el('div', { class: 't-title-2', text: 'The line-up' }),
      el('div', { class: 'lu-brand__note t-footnote', text: horde ? 'Every way a body of the horde varies, drawn by the game\'s own puppets.' : 'Every way a survivor varies, drawn by the game\'s own rig.' }),
    ),
    segmented([['people', 'Survivors'], ['horde', 'The horde']], state.mode, (m) => { state.mode = m; state.shown = CROWD.step; redraw(); }),
    horde
      ? el('div', 'lu-group',
        el('div', { class: 'lu-group__title', text: 'The kind' }),
        choose('Kind', ZOMBIE_TYPES, state.kin, (t) => { state.kin = t; redraw(); }, (t) => CONFIG.zombies[t].name))
      : el('div', 'lu-group',
        el('div', { class: 'lu-group__title', text: 'The reference' }),
        choose('Body', BODIES, r.body, (b) => set({ body: b })),
        kinds.length > 1 ? choose('Kind', kinds, r.kind, (k) => set({ kind: k }), (k) => P.kinds[k].name) : null,
        choose('Role', rolesOf(r.kind), r.role, (x) => set({ role: x }), (x) => CONFIG.roles[x].name),
        r.kind === 'cyborg' ? choose('Augment', P.augments, r.augment, (a) => set({ augment: a })) : null,
        el('label', 'lu-field', el('span', { class: 't-footnote', text: 'Seed' }), seedIn),
        el('div', 'lu-row',
          button('‹ Previous', () => set({ seed: Math.max(1, r.seed - 1) }), false, true),
          button('Next ›', () => set({ seed: r.seed + 1 }), false, true)),
        button('Another person', () => set({ seed: 1 + Math.floor(Math.random() * 0xfffffff) }), false, true)),
    el('div', 'lu-group',
      el('div', { class: 'lu-group__title', text: 'Drawn' }),
      segmented((Object.keys(SIZES) as Size[]).map((s) => [s, s.toUpperCase()] as [Size, string]), state.size, (s) => { state.size = s; redraw(); }),
      segmented([['studio', 'Studio'], ['night', 'Midnight'], ['noon', 'Noon']], state.light, (l) => { state.light = l; redraw(); }),
      segmented([['joined', 'Joined'], ['boxes', 'Boxes']], state.joined ? 'joined' : 'boxes', (j) => { if ((j === 'joined') !== state.joined) { state.joined = toggleJoints(); redraw(); } }),
    ),
    el('nav', 'lu-nav', ...sections.map((s) => {
      const a = el('a', { href: `#${s.id}`, class: 't-footnote' }, el('span', { text: s.title }), el('span', { class: 'lu-nav__n', text: String(s.n) }));
      a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      navLinks.set(s.id, a);
      return a;
    })),
    status,
    el('div', { class: 'lu-keys', text: horde ? 'Esc closes the open body.' : '[ and ] step the seed · R another · Esc closes' }),
  );
}

/** which section is at the top of the page: its link lit */
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    for (const [id, a] of navLinks) a.classList.toggle('is-here', id === e.target.id);
  }
}, { rootMargin: '0px 0px -75% 0px' });

/** Draw the page again for the state: a picture already drawn for a key is
 *  kept, and only what the new page shows waits to be drawn. */
function redraw(): void {
  navLinks.clear();
  spy.disconnect();
  shown = new Map();
  document.documentElement.style.setProperty('--lu-card-w', `${SIZES[state.size]}px`);
  document.body.classList.toggle('lu-bare', state.size === 's');
  const sections = state.mode === 'horde' ? hordeSections() : peopleSections();
  fill(main, ...sections.map((s) => s.node));
  todo = [...pictures.values()].filter((p) => !p.drawn && p.canvas.isConnected);
  sidebar(sections);
  for (const s of sections) spy.observe(s.node);
  writeUrl();
}

// the open subject: a panel docked right, with the live plate and its knobs
const plate = el('canvas', { class: 'lu-live__plate' });
const panel = el('aside', { class: 'lu-live', hidden: true });
document.body.append(panel);

function openCard(c: Card, node: HTMLElement): void {
  live.node?.classList.remove('is-open');
  live.node = node;
  node.classList.add('is-open');
  live.card = c;
  live.t = 0;
  live.face = c.face === true;
  live.fresh = true;
  live.y = stand.y + 1.5;
  live.state = 'walk';
  live.light = state.light;
  if (!c.body && live.pose === 'fallen') live.pose = 'show';
  panelDraw();
  panel.hidden = false;
  document.body.classList.add('lu-live-open');
}

function closeCard(): void {
  live.node?.classList.remove('is-open');
  live.card = null;
  live.node = null;
  panel.hidden = true;
  document.body.classList.remove('lu-live-open');
  clearBodies();
}

function panelDraw(): void {
  const c = live.card;
  if (!c) return;
  const set = (patch: Partial<typeof live>): void => { Object.assign(live, patch); panelDraw(); };
  const poses: [Pose, string][] = [['show', 'On show'], ['braced', 'Braced'], ['walk', 'Walking'], ['cheer', 'Cheering'], ['fallen', 'Fallen']];
  const states: [State, string][] = [['walk', 'Walking'], ['lunge', 'Lunging'], ['burning', 'Alight'], ['chilled', 'Chilled'], ['staggered', 'Staggered']];
  const yaw = el('input', { class: 'lu-range', type: 'range', min: '-180', max: '180', value: String(Math.round(live.yaw)) });
  yaw.addEventListener('input', () => { live.yaw = Number(yaw.value); live.turning = false; });
  fill(panel,
    el('div', 'lu-live__head',
      el('div', null, el('div', { class: 't-headline', text: c.title }), el('div', { class: 'lu-live__line t-footnote', text: line(c) })),
      button('Close', closeCard),
    ),
    plate,
    c.body
      ? segmented(states, live.state, (s) => set({ state: s, at: sim.tick }))
      // on show they are turned to the lens; braced and walking they face the
      // horde, and the lens opens behind them, as the game's camera sees them
      : segmented(poses, live.pose, (p) => set({ pose: p, yaw: 0, fresh: true })),
    segmented([['studio', 'Studio'], ['night', 'Midnight'], ['noon', 'Noon']], live.light, (l) => set({ light: l })),
    el('div', 'lu-live__row',
      button(live.turning ? 'Stop turning' : 'Turn', () => set({ turning: !live.turning })),
      button('Face', () => set({ face: !live.face }), live.face),
      yaw),
    c.body ? null : el('div', 'lu-group',
      choose('Shield', PADDLE_KINDS, live.shield, (k) => set({ shield: k }), (k) => CONFIG.paddles[k].name),
      choose('Bag', ['none', ...PACK_KINDS] as const, live.pack ?? 'none', (k) => set({ pack: k === 'none' ? null : k }), (k) => (k === 'none' ? 'None' : CONFIG.stash.packs[k].name)),
    ),
    el('p', {
      class: 'lu-live__note t-footnote',
      text: c.body
        ? `slot ${c.body.slot} · walked on at tick ${c.body.enter}`
        : `seed ${c.person!.sitter.seed}${Object.keys(c.person!.pin).length ? ` · pinned ${JSON.stringify(c.person!.pin)}` : ''}`,
    }),
  );
}

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (e.key === 'Escape') closeCard();
  if (state.mode !== 'people') return;
  const r = state.ref;
  if (e.key === ']') { state.ref = { ...r, seed: r.seed + 1 }; redraw(); }
  if (e.key === '[') { state.ref = { ...r, seed: Math.max(1, r.seed - 1) }; redraw(); }
  if (e.key === 'r' || e.key === 'R') { state.ref = { ...r, seed: 1 + Math.floor(Math.random() * 0xfffffff) }; redraw(); }
});

/** a picture's thumbnail, to ask whether it holds a figure */
const peek = el('canvas', { width: 12, height: 16 }).getContext('2d', { willReadFrequently: true })!;
const GROUND = [0x14, 0x16, 0x1b];
/** Does a drawn card hold a figure, not its bare ground? A rig's first
 *  dressing and the lens's first passes come out empty, and are drawn again */
function holds(canvas: HTMLCanvasElement): boolean {
  peek.clearRect(0, 0, 12, 16);
  peek.drawImage(canvas, 0, 0, 12, 16);
  const d = peek.getImageData(0, 0, 12, 16).data;
  let off = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.abs(d[i] - GROUND[0]) + Math.abs(d[i + 1] - GROUND[1]) + Math.abs(d[i + 2] - GROUND[2]) > 24) off++;
  }
  return off >= 4;
}

// One loop: the cards on or near the screen first, as many as fit the
// frame's budget, then the open subject
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const start = performance.now();
  while (todo.length && performance.now() - start < BUDGET) {
    let i = todo.findIndex((p) => near.has(p.canvas));
    if (i < 0) i = 0;
    const p = todo.splice(i, 1)[0];
    if (!p.canvas.isConnected) continue;
    p.tries++;
    if (sitFor(p.card, p.canvas) && (holds(p.canvas) || p.tries >= 4)) {
      p.drawn = true;
      p.canvas.classList.add('is-drawn');
    } else if (p.tries < 4) todo.unshift(p);
  }
  const all = [...pictures.values()].filter((p) => p.canvas.isConnected);
  const done = all.filter((p) => p.drawn).length;
  status.textContent = done < all.length ? `Drawing ${done} of ${all.length}` : `${all.length} drawn`;
  if (live.card) drawLive(plate, dt);
  requestAnimationFrame(frame);
}

redraw();
requestAnimationFrame(frame);
