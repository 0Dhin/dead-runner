// The line-up (`people.html`), dev only: every way a survivor and a body of
// the horde varies, drawn by the app's own rigs through the live hero's lens
// (`render/hero.ts`), so they look here as they do in the game. BY AXIS holds
// one of them and changes one thing at a time (a survivor's `Pin`,
// `meta/look.ts`; a body's look and slot, `render/puppet.ts`); DRAWN is a
// wall of them as the game draws them. A card opens its subject live:
// turning, in its poses and states, in the studio's light, midnight's or
// noon's. See docs/instruments/lineup.md.

import '../ui/tokens.css';
import {
  BUILD_KINDS, CONFIG, FACIAL_HAIR, HAIR_STYLES, KINDS, PACK_KINDS, PADDLE_KINDS, ROLE_KINDS, ZOMBIE_TYPES,
  type Augment, type Body, type Kind, type PackKind, type PaddleKind, type RoleKind, type ZombieType,
} from '../config.ts';
import { featuresOf, lookOf, type Pin, type Sitter } from '../meta/look.ts';
import { fullName, mix, person } from '../meta/people.ts';
import { HERO_LAYER, createHero } from '../render/hero.ts';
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

const CARD = '#14161b';
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** where the lens stands for a body: the pivot is `standOff` behind the sim
 *  point it is handed (`Hero.render`), so it is handed that much short */
const STAND_OFF = CONFIG.render.paddle.shield.rest.standOff;
/** a face's close-up (`HeroLens.frame`): a zoom under the portrait's closes
 *  in, and the lift raises the aim from the body's middle to the head */
const FACE = { zoom: 0.36, lift: 0.66 };

// ── what is looked at ───────────────────────────────────────────────────────

/** a body of the horde: its kind, the slot it walks in (its height, tone
 *  and gait are the slot's) and the tick it walked on (its look and hair are
 *  rolled off both; a negative tick is the kind's signature) */
interface Horde { type: ZombieType; slot: number; enter: number }
/** a card: a survivor with what is pinned, or a body; what it says; whether
 *  it is a face */
interface Card { title: string; person?: { sitter: Sitter; pin: Pin }; body?: Horde; face?: boolean }
interface Strip { title: string; cards: Card[] }

/** the survivor the axes change one thing of: the controls' choice. `kind`
 *  is a human's or a cyborg's; a machine's body makes it a robot */
interface Ref { body: Body; kind: Kind; role: RoleKind; augment: Augment; seed: number }
let ref: Ref = { body: 'masc', kind: 'human', role: 'sentry', augment: 'arm', seed: Number(q.get('seed')) || 1 };
/** …and the body of the horde's: a kind */
let kin: ZombieType = 'walker';
/** the bodies joined and rounded (the table's), or the rigid boxes; `?boxes` opens on those */
let joined = true;
if (q.has('boxes')) joined = toggleJoints();
let mode: 'people' | 'horde' = q.has('horde') ? 'horde' : 'people';
let wall = Number(q.get('wall')) || 1;
const kindOfBody = (b: Body): Kind => (P.bodies[b].chassis ? 'robot' : ref.kind);

const sitterOf = (r: Ref, over: Partial<Sitter> = {}): Sitter => {
  const body = over.body ?? r.body;
  const kind = over.kind ?? (P.bodies[body].chassis ? 'robot' : r.kind);
  return { seed: r.seed, kind, body, role: over.role ?? r.role, augment: kind === 'cyborg' ? over.augment ?? r.augment : null };
};

/** the roles a kind may take */
const rolesOf = (kind: Kind): RoleKind[] => ROLE_KINDS.filter((k) => CONFIG.roles[k].kinds.includes(kind));

/** One strip per thing a survivor varies by, every other thing the
 *  reference's. A body shows only what its tables can draw. */
function peopleAxes(): Strip[] {
  const base = sitterOf(ref);
  const body = P.bodies[base.body];
  const card = (title: string, pin: Pin = {}, over: Partial<Sitter> = {}): Card => ({ title, person: { sitter: { ...base, ...over }, pin } });
  /** …and the strips about a face are drawn close */
  const faces = (strip: Strip): Strip => ({ ...strip, cards: strip.cards.map((c) => ({ ...c, face: true })) });
  const out: Strip[] = [];
  const weighs = <K extends string>(keys: readonly K[], w: Partial<Record<K, number>> | undefined): K[] => keys.filter((k) => (w?.[k] ?? 0) > 0);
  if (!body.chassis) out.push({ title: 'Body', cards: KINDS.flatMap((k) => P.kinds[k].bodies.filter((b) => !P.bodies[b].chassis).map((b) => card(`${P.kinds[k].name} · ${b}`, {}, { kind: k, body: b, augment: k === 'cyborg' ? ref.augment : null }))) });
  else out.push({ title: 'Chassis', cards: P.kinds.robot.bodies.map((b) => card(b, {}, { body: b })) });
  out.push({ title: 'Role', cards: rolesOf(base.kind).map((r) => card(CONFIG.roles[r].name, {}, { role: r })) });
  out.push({ title: 'Kit', cards: CONFIG.roles[base.role].palettes.map((_, i) => card(`kit ${i + 1}`, { palette: i })) });
  out.push({ title: 'Build', cards: weighs(BUILD_KINDS, body.builds).map((b) => card(b, { build: b })) });
  if (body.heads.length > 1) out.push(faces({ title: 'Head', cards: body.heads.map((_, i) => card(`head ${i + 1}`, { head: i })) }));
  if (!body.chassis) {
    out.push(faces({ title: 'Skin', cards: P.skins.map((_, i) => card(`skin ${i + 1}`, { skin: i })) }));
    out.push(faces({ title: 'Hair', cards: weighs(HAIR_STYLES, body.hair).map((h) => card(h, { hair: h })) }));
    const facial = weighs(FACIAL_HAIR, body.facial);
    if (facial.length > 1) out.push(faces({ title: 'Facial hair', cards: facial.map((f) => card(f, { facial: f })) }));
    const none = { scar: false, glasses: false, plate: false };
    out.push(faces({
      title: 'Marks',
      cards: [
        card('none', none), card('scar', { ...none, scar: true }), card('glasses', { ...none, glasses: true }),
        ...(base.kind === 'cyborg' ? [card('scalp plate', { ...none, plate: true })] : []),
      ],
    }));
  }
  if (base.kind === 'cyborg') out.push({ title: 'Augment', cards: P.augments.map((a) => card(a, {}, { augment: a })) });
  return out;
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

/** One strip per thing a body of the horde varies by: its kind, its looks
 *  (outfits in their colourways), its hair where the outfit leaves it
 *  natural, and the body itself, which is its slot's. */
function hordeAxes(): Strip[] {
  const out: Strip[] = [];
  const body = (title: string, b: Horde): Card => ({ title, body: b });
  out.push({ title: 'Kind · its signature', cards: ZOMBIE_TYPES.map((t) => body(CONFIG.zombies[t].name, { type: t, slot: S.slot, enter: -1 })) });
  const looks = looksOf(kin);
  out.push({ title: `${CONFIG.zombies[kin].name} · looks`, cards: looks.map((l, i) => body(`${l.outfit} ${l.colour + 1}`, { type: kin, slot: S.slot, enter: enterFor(kin, S.slot, i) })) });
  const natural = CONFIG.zombies[kin].outfits.flatMap((o) => o.top.map(() => o.hair === 'natural')).indexOf(true);
  if (natural >= 0) {
    out.push({
      title: `Hair · ${looks[natural].outfit}`,
      cards: CONFIG.hair.map((_, h) => body(`hair ${h + 1}`, { type: kin, slot: S.slot, enter: enterFor(kin, S.slot, natural, h) })),
    });
  }
  out.push({ title: 'Body · each slot its own height, tone and gait', cards: SLOTS.map((slot) => body(`slot ${slot}`, { type: kin, slot, enter: -1 })) });
  return out;
}

/** the wall: survivors as the game draws them, off consecutive seeds, or
 *  the horde as it walks on — the kinds as a board mixes them, each in a
 *  slot and on a tick of its own */
function drawn(n: number): Card[] {
  if (mode === 'people') {
    return Array.from({ length: n }, (_, i) => {
      const p = person(wall * 1000 + i);
      return { title: fullName(p), person: { sitter: p, pin: {} } };
    });
  }
  const kinds: ZombieType[] = ['walker', 'walker', 'walker', 'runner', 'runner', 'brute'];
  return Array.from({ length: n }, (_, i) => {
    const type = kinds[i % kinds.length];
    // hashed, not stepped: the roll is a sum of irrationals, and a slot and a
    // tick walked in steps roll the same look side by side
    const slot = mix(wall, i) % CONFIG.pools.zombies;
    const enter = mix(i, wall) % 100_000;
    const l = looksOf(type)[rolledLook(type, slot, enter)];
    return { title: `${CONFIG.zombies[type].name} · ${l.outfit}`, body: { type, slot, enter } };
  });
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
  const looks = [f.build, f.hair, f.facial !== 'none' ? f.facial : '', f.scar ? 'scar' : '', f.glasses ? 'glasses' : '', f.plate ? 'plate' : ''].filter(Boolean).join(' · ');
  return `${who} — ${looks}`;
}

// ── the board's bodies ──────────────────────────────────────────────────────

/** every body off the board, and the puppets told (a slot is dressed as it
 *  walks on, so a new look needs the slot to have walked off first) */
function clearBodies(): void {
  for (let i = 0; i < sim.zombieCount; i++) sim.zombies[i].alive = false;
  view.update(sim, 1, 0);
}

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
const bodyAt = (slot: number): (typeof sim.zombies)[number] => sim.zombies[slot];

// ── the stills: a card's picture, sat for as the Camp sits a portrait ──────

const queue: { c: Card; img: HTMLImageElement }[] = [];

/** A card's subject shot on a clear ground: a survivor in the portrait's
 *  pose, settled; a body walked onto its mark (the gait rides distance, so a
 *  stride has to be walked). The open subject is dressed again next frame. */
function sitFor(c: Card, img: HTMLImageElement | null): void {
  let still: HTMLCanvasElement | null;
  const lens = c.face ? { frame: FACE } : undefined;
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
    still = hero.still(z.x, z.y - STAND_OFF, lens);
    view.hero(false);
    clearBodies();
  } else {
    const { sitter, pin } = c.person!;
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
    still = hero.still(sim.paddle.x, sim.paddle.y, lens);
    view.hero(false);
    view.sit(false);
  }
  live.fresh = true;
  if (!img) return;
  if (still) img.src = still.toDataURL('image/webp', 0.9);
  else img.alt = 'no picture';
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

// ── the open subject, live ──────────────────────────────────────────────────

type Pose = 'show' | 'braced' | 'walk' | 'fallen';
/** a body's states, as the sim sets them and the puppets and the view read
 *  them: walking on, committed to a lunge, alight, chilled, staggered */
type State = 'walk' | 'lunge' | 'burning' | 'chilled' | 'staggered';
type Light = 'studio' | 'night' | 'noon';
const skies: Record<Exclude<Light, 'studio'>, SkyState> = { night: createSkyState(), noon: createSkyState() };
skyAt(0, skies.night);
skyAt(12, skies.noon);

const live = {
  card: null as Card | null,
  pose: 'show' as Pose,
  state: 'walk' as State,
  light: 'studio' as Light,
  yaw: 0,
  turning: true,
  face: false,
  shield: 'cordon' as PaddleKind,
  pack: 'satchel' as PackKind | null,
  t: 0,
  /** the board has to be set again: another card, or a still was taken */
  fresh: true,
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
  if (fresh) { clearBodies(); live.fresh = false; live.at = sim.tick; }
  if (c.body) {
    showBearer(false);
    waiting(false);
    view.fallen(null, null);
    const def = CONFIG.zombies[c.body.type];
    const z = fresh ? walkOn(c.body, false, stand.y + 1.5) : bodyAt(c.body.slot);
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
      const z = fresh ? walkOn({ type: 'walker', slot: S.slot, enter: -1 }, true, stand.y + 1.5) : bodyAt(S.slot);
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
      const p = sim.paddle;
      p.px = p.x;
      // side to side along the line: the stride rides the shield's speed
      p.x = live.pose === 'walk' ? stand.x + 1.6 * Math.sin(live.t * 1.1) : stand.x;
      px = p.x;
    }
  }
  view.update(sim, 1, dt);
  view.hero(true, !c.body && live.pose === 'show');
  hero.render(plate, px, py, CARD, { yaw: live.yaw, ...(live.face ? { frame: FACE } : {}), ...(live.light !== 'studio' ? { sky: skies[live.light] } : {}) });
  view.hero(false);
}

// ── the page ────────────────────────────────────────────────────────────────

const choose = <T extends string>(label: string, options: readonly T[], value: T, on: (v: T) => void, name: (v: T) => string = cap): HTMLElement => {
  const select = el('select', { class: 'lu-select' }, ...options.map((o) => el('option', { value: o, text: name(o), selected: o === value })));
  select.addEventListener('change', () => on(select.value as T));
  return el('label', 'lu-control', el('span', { class: 't-footnote', text: label }), select);
};
const button = (text: string, on: () => void, pressed = false): HTMLButtonElement => {
  const b = el('button', { class: `lu-button${pressed ? ' is-on' : ''}`, text, type: 'button' });
  b.addEventListener('click', on);
  return b;
};

const page = el('div', 'lu-page');
document.body.append(page);

function cardEl(c: Card, small = false): HTMLElement {
  const img = el('img', { class: 'lu-card__art', alt: '' });
  queue.push({ c, img });
  const node = el('button', { class: `lu-card${small ? ' lu-card--small' : ''}`, type: 'button', title: line(c) },
    img,
    el('span', { class: 'lu-card__title t-footnote', text: c.title }),
  );
  node.addEventListener('click', () => openCard(c));
  return node;
}

function controls(): HTMLElement {
  const modeRow = el('div', 'lu-modes',
    button('Survivors', () => { mode = 'people'; draw(); }, mode === 'people'),
    button('The horde', () => { mode = 'horde'; draw(); }, mode === 'horde'),
    button(joined ? 'Joined' : 'Boxes', () => { joined = toggleJoints(); draw(); }, joined),
  );
  if (mode === 'horde') {
    return el('div', 'lu-controls', modeRow,
      choose('Kind', ZOMBIE_TYPES, kin, (t) => { kin = t; draw(); }, (t) => CONFIG.zombies[t].name));
  }
  const bodies: Body[] = ['masc', 'fem', 'unit', 'endo'];
  const kinds = KINDS.filter((k) => P.kinds[k].bodies.includes(ref.body));
  return el('div', 'lu-controls', modeRow,
    choose('Body', bodies, ref.body, (b) => {
      const kind = P.bodies[b].chassis ? 'robot' : ref.kind === 'robot' ? 'human' : ref.kind;
      ref = { ...ref, body: b, kind, role: rolesOf(kind).includes(ref.role) ? ref.role : rolesOf(kind)[0] };
      draw();
    }),
    kinds.length > 1 ? choose('Kind', kinds, kindOfBody(ref.body), (k) => { ref = { ...ref, kind: k, role: rolesOf(k).includes(ref.role) ? ref.role : rolesOf(k)[0] }; draw(); }) : null,
    choose('Role', rolesOf(kindOfBody(ref.body)), ref.role, (r) => { ref = { ...ref, role: r }; draw(); }, (r) => CONFIG.roles[r].name),
    ref.kind === 'cyborg' && !P.bodies[ref.body].chassis ? choose('Augment', P.augments, ref.augment, (a) => { ref = { ...ref, augment: a }; draw(); }) : null,
    el('label', 'lu-control', el('span', { class: 't-footnote', text: `Seed ${ref.seed}` }),
      button('Another', () => { ref = { ...ref, seed: 1 + Math.floor(Math.random() * 0xfffffff) }; draw(); })),
  );
}

function draw(): void {
  queue.length = 0;
  const horde = mode === 'horde';
  const strips = horde ? hordeAxes() : peopleAxes();
  const ref0: Card = horde
    ? { title: 'the signature', body: { type: kin, slot: S.slot, enter: -1 } }
    : { title: 'the reference', person: { sitter: sitterOf(ref), pin: {} } };
  page.replaceChildren(
    el('header', 'lu-head',
      el('h1', { class: 't-title-1', text: 'The line-up' }),
      el('p', {
        class: 'lu-note t-footnote',
        text: horde
          ? 'Every way a body of the horde varies, drawn by the game’s own puppets in the studio’s light: its kind, the looks it rolls as it walks on, its hair, and the body its slot gives it. Tap any to see it live.'
          : 'Every way a survivor varies, drawn by the app’s own rig in the studio’s light. Each strip changes one thing of the reference person; tap anyone to see them live.',
      }),
    ),
    controls(),
    el('div', 'lu-ref', cardEl(ref0), el('p', { class: 'lu-note t-footnote', text: line(ref0) })),
    ...strips.map((s) => el('section', 'lu-strip',
      el('h2', { class: 'lu-strip__title t-section', text: `${s.title} · ${s.cards.length}` }),
      el('div', 'lu-strip__cards', ...s.cards.map((c) => cardEl(c))),
    )),
    el('section', 'lu-strip',
      el('div', 'lu-wall-head',
        el('h2', { class: 'lu-strip__title t-section', text: horde ? 'Drawn · as a board walks them on' : 'Drawn · as the game draws them' }),
        button('Another wall', () => { wall++; draw(); }),
      ),
      el('div', 'lu-wall', ...drawn(28).map((c) => cardEl(c, true))),
    ),
  );
}

// the open subject: a panel over the page with the live plate and its knobs
const plate = el('canvas', { class: 'lu-live__plate' });
const panel = el('aside', { class: 'lu-live', hidden: true });
document.body.append(panel);

function openCard(c: Card): void {
  live.card = c;
  live.t = 0;
  live.face = c.face === true;
  live.fresh = true;
  live.state = 'walk';
  if (!c.body && live.pose === 'fallen') live.pose = 'show';
  panelDraw();
  panel.hidden = false;
}

function panelDraw(): void {
  const c = live.card;
  if (!c) return;
  const set = (patch: Partial<typeof live>): void => { Object.assign(live, patch); panelDraw(); };
  const poses: [Pose, string][] = [['show', 'On show'], ['braced', 'Braced'], ['walk', 'Walking'], ['fallen', 'Fallen']];
  const states: [State, string][] = [['walk', 'Walking'], ['lunge', 'Lunging'], ['burning', 'Alight'], ['chilled', 'Chilled'], ['staggered', 'Staggered']];
  const lights: [Light, string][] = [['studio', 'Studio'], ['night', 'Midnight'], ['noon', 'Noon']];
  const yaw = el('input', { class: 'lu-range', type: 'range', min: '-180', max: '180', value: String(Math.round(live.yaw)) });
  yaw.addEventListener('input', () => { live.yaw = Number(yaw.value); live.turning = false; });
  fill(panel,
    el('div', 'lu-live__head',
      el('div', null, el('div', { class: 't-headline', text: c.title }), el('div', { class: 'lu-note t-footnote', text: line(c) })),
      button('Close', () => { live.card = null; panel.hidden = true; clearBodies(); }),
    ),
    plate,
    c.body
      ? el('div', 'lu-live__row', ...states.map(([s, t]) => button(t, () => set({ state: s, at: sim.tick }), live.state === s)))
      // on show he is turned to the lens; braced and walking he faces the
      // horde, and the lens opens behind him, as the game's camera sees him
      : el('div', 'lu-live__row', ...poses.map(([p, t]) => button(t, () => set({ pose: p, yaw: 0, fresh: true }), live.pose === p))),
    el('div', 'lu-live__row', ...lights.map(([l, t]) => button(t, () => set({ light: l }), live.light === l))),
    el('div', 'lu-live__row', button(live.turning ? 'Stop turning' : 'Turn', () => set({ turning: !live.turning })), button('Face', () => set({ face: !live.face }), live.face), yaw),
    c.body ? null : el('div', 'lu-live__row',
      choose('Shield', PADDLE_KINDS, live.shield, (k) => set({ shield: k }), (k) => CONFIG.paddles[k].name),
      choose('Bag', ['none', ...PACK_KINDS] as const, live.pack ?? 'none', (k) => set({ pack: k === 'none' ? null : k }), (k) => (k === 'none' ? 'None' : CONFIG.stash.packs[k].name)),
    ),
    el('p', {
      class: 'lu-note t-footnote',
      text: c.body
        ? `slot ${c.body.slot} · walked on at tick ${c.body.enter}`
        : `seed ${c.person!.sitter.seed}${Object.keys(c.person!.pin).length ? ` · pinned ${JSON.stringify(c.person!.pin)}` : ''}`,
    }),
  );
}

// One loop: a few stills a frame, then the open subject. The first sitting
// of a survivor and of a body is thrown away: a rig's first dressing and the
// lens's first pass come out unlit
let last = performance.now();
const warmed = { person: false, body: false };
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (let i = 0; i < 2 && queue.length; i++) {
    const next = queue.shift()!;
    if (!next.img.isConnected) continue;
    const which = next.c.body ? 'body' : 'person';
    if (!warmed[which]) { sitFor(next.c, null); warmed[which] = true; }
    sitFor(next.c, next.img);
  }
  drawLive(plate, dt);
  requestAnimationFrame(frame);
}

draw();
requestAnimationFrame(frame);
