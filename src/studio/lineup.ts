// The line-up (`people.html`), dev only: every way a survivor varies, drawn by
// the app's own rig through the live hero's lens (`render/hero.ts`), so a
// person looks here as they do at the Camp. BY AXIS holds one person and
// changes one thing at a time (`Pin`, `meta/look.ts`); DRAWN is a wall of
// people as the game draws them. A card opens its person live: turning, on
// show, braced, walking or as their fallen, in the studio's light, midnight's
// or noon's. See docs/instruments/lineup.md.

import '../ui/tokens.css';
import { BUILD_KINDS, CONFIG, FACIAL_HAIR, HAIR_STYLES, KINDS, PACK_KINDS, PADDLE_KINDS, ROLE_KINDS, type Augment, type Body, type Kind, type PackKind, type PaddleKind, type RoleKind } from '../config.ts';
import { featuresOf, lookOf, type Pin, type Sitter } from '../meta/look.ts';
import { fullName, person } from '../meta/people.ts';
import { HERO_LAYER, createHero } from '../render/hero.ts';
import { createSkyState, skyAt, type SkyState } from '../render/sky.ts';
import { el } from '../ui/el.ts';
import { createRoom } from './studio.ts';

const P = CONFIG.people;
const S = CONFIG.studio;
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
// the fallen walk among the horde's meshes, which the hero's lens does not
// see in the game; here nothing else is on the board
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

// ── who is looked at ────────────────────────────────────────────────────────

/** the person the axes change one thing of: the controls' choice. `kind` is
 *  a human's or a cyborg's; a machine's body makes it a robot */
interface Ref { body: Body; kind: Kind; role: RoleKind; augment: Augment; seed: number }
let ref: Ref = { body: 'masc', kind: 'human', role: 'sentry', augment: 'arm', seed: Number(q.get('seed')) || 1 };
let wall = Number(q.get('wall')) || 1;
const kindOfBody = (b: Body): Kind => (P.bodies[b].chassis ? 'robot' : ref.kind);

const sitterOf = (r: Ref, over: Partial<Sitter> = {}): Sitter => {
  const body = over.body ?? r.body;
  const kind = over.kind ?? (P.bodies[body].chassis ? 'robot' : r.kind);
  return { seed: r.seed, kind, body, role: over.role ?? r.role, augment: kind === 'cyborg' ? over.augment ?? r.augment : null };
};

/** the roles a kind may take */
const rolesOf = (kind: Kind): RoleKind[] => ROLE_KINDS.filter((k) => CONFIG.roles[k].kinds.includes(kind));

/** a card: who, with what pinned, what it says, and whether it is a face */
interface Card { title: string; sitter: Sitter; pin: Pin; face?: boolean }

/** a face's close-up (`HeroLens.frame`): a zoom under the portrait's closes
 *  in, and the lift raises the aim from the body's middle to the head */
const FACE = { zoom: 0.36, lift: 0.66 };
interface Strip { title: string; cards: Card[] }

/** One strip per thing that varies, every other thing the reference's. A
 *  body shows only what its tables can draw. */
function axes(): Strip[] {
  const base = sitterOf(ref);
  const body = P.bodies[base.body];
  const card = (title: string, pin: Pin = {}, over: Partial<Sitter> = {}): Card => ({ title, sitter: { ...base, ...over }, pin });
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

/** the wall: people as the game draws them, off consecutive seeds */
function drawn(n: number): Card[] {
  return Array.from({ length: n }, (_, i) => {
    const p = person(wall * 1000 + i);
    return { title: fullName(p), sitter: p, pin: {} };
  });
}

/** what a card's person is, in a line: the seed's choices and the pins */
function line(c: Card): string {
  const f = featuresOf(c.sitter, c.pin);
  const who = `${CONFIG.roles[c.sitter.role].name} · ${P.kinds[c.sitter.kind].name} ${c.sitter.body}${c.sitter.augment ? ` · ${c.sitter.augment}` : ''}`;
  const looks = [f.build, f.hair, f.facial !== 'none' ? f.facial : '', f.scar ? 'scar' : '', f.glasses ? 'glasses' : '', f.plate ? 'plate' : ''].filter(Boolean).join(' · ');
  return `${who} — ${looks}`;
}

// ── the stills: a card's picture, sat for as the Camp sits a portrait ──────

const queue: { c: Card; img: HTMLImageElement }[] = [];

/** a card's person in the portrait's pose, settled, then shot on a clear
 *  ground; the open person is dressed again on the next frame */
function sitFor(c: Card, img: HTMLImageElement | null): void {
  showBearer(true);
  view.fallen(null, null);
  view.wear(lookOf(c.sitter, c.pin));
  view.pack(null);
  view.drive(true);
  view.shield('cordon');
  view.paint(null);
  view.showcase(false);
  view.sit(true);
  sim.paddle.x = sim.paddle.px = stand.x;
  for (let i = 0; i < S.settle; i++) view.update(sim, 1, S.walk.dt);
  view.hero(true, false);
  const still = hero.still(sim.paddle.x, sim.paddle.y, c.face ? { frame: FACE } : undefined);
  view.hero(false);
  view.sit(false);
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

// ── the open person, live ───────────────────────────────────────────────────

type Pose = 'show' | 'braced' | 'walk' | 'fallen';
type Light = 'studio' | 'night' | 'noon';
const skies: Record<Exclude<Light, 'studio'>, SkyState> = { night: createSkyState(), noon: createSkyState() };
skyAt(0, skies.night);
skyAt(12, skies.noon);

const live = {
  card: null as Card | null,
  pose: 'show' as Pose,
  light: 'studio' as Light,
  yaw: 0,
  turning: true,
  face: false,
  shield: 'cordon' as PaddleKind,
  pack: 'satchel' as PackKind | null,
  t: 0,
};
/** where the lens stands for the fallen: the pivot is `standOff` behind the
 *  sim point it is handed (`Hero.render`), so it is handed that much short */
const STAND_OFF = CONFIG.render.paddle.shield.rest.standOff;

function drawLive(plate: HTMLCanvasElement, dt: number): void {
  const c = live.card;
  if (!c) return;
  live.t += dt;
  if (live.turning) live.yaw = ((live.yaw + dt * 24 + 180) % 360) - 180;
  const look = lookOf(c.sitter, c.pin);
  const z = sim.zombies[S.slot];
  let px = stand.x;
  let py = stand.y;
  waiting(live.pose === 'show');
  if (live.pose === 'fallen') {
    showBearer(false);
    view.fallen(look, null, live.shield !== 'hands' ? live.shield : null);
    const def = CONFIG.zombies.walker;
    if (!z.alive || !z.fallen) {
      Object.assign(z, { type: 'walker', def, r: def.r, hp: def.hp, alive: true, pending: false, breached: false, fallen: true, commitAt: -1, staggerUntil: 0, chillUntil: 0, pressing: false, paused: false, enterTick: -1, holdUntil: -1, kx: 0, ky: 0, vx: 0, vy: def.speed });
      z.x = z.px = stand.x;
      z.y = z.py = stand.y + 1.5;
    }
    // walking down the lane toward the lens, and round again
    z.px = z.x;
    z.py = z.y;
    z.y -= def.speed * dt;
    if (z.y < stand.y - 1.5) z.y = z.py = stand.y + 1.5;
    px = z.x;
    py = z.y - STAND_OFF;
  } else {
    showBearer(true);
    if (z.alive) z.alive = false;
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
  view.update(sim, 1, dt);
  view.hero(true, live.pose === 'show');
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
  const bodies: Body[] = ['masc', 'fem', 'unit', 'endo'];
  const kinds = KINDS.filter((k) => P.kinds[k].bodies.includes(ref.body));
  return el('div', 'lu-controls',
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
  const strips = axes();
  const ref0: Card = { title: 'the reference', sitter: sitterOf(ref), pin: {} };
  page.replaceChildren(
    el('header', 'lu-head',
      el('h1', { class: 't-title-1', text: 'The line-up' }),
      el('p', { class: 'lu-note t-footnote', text: 'Every way a survivor varies, drawn by the app’s own rig in the studio’s light. Each strip changes one thing of the reference person; tap anyone to see them live.' }),
    ),
    controls(),
    el('div', 'lu-ref', cardEl(ref0), el('p', { class: 'lu-note t-footnote', text: line(ref0) })),
    ...strips.map((s) => el('section', 'lu-strip',
      el('h2', { class: 'lu-strip__title t-section', text: `${s.title} · ${s.cards.length}` }),
      el('div', 'lu-strip__cards', ...s.cards.map((c) => cardEl(c))),
    )),
    el('section', 'lu-strip',
      el('div', 'lu-wall-head',
        el('h2', { class: 'lu-strip__title t-section', text: 'Drawn · as the game draws them' }),
        button('Another wall', () => { wall++; draw(); }),
      ),
      el('div', 'lu-wall', ...drawn(28).map((c) => cardEl(c, true))),
    ),
  );
}

// the open person: a panel over the page with the live plate and its knobs
const plate = el('canvas', { class: 'lu-live__plate' });
const panel = el('aside', { class: 'lu-live', hidden: true });
document.body.append(panel);

function openCard(c: Card): void {
  live.card = c;
  live.t = 0;
  live.face = c.face === true;
  panelDraw();
  panel.hidden = false;
}

function panelDraw(): void {
  const c = live.card;
  if (!c) return;
  const set = (patch: Partial<typeof live>): void => { Object.assign(live, patch); panelDraw(); };
  const poses: [Pose, string][] = [['show', 'On show'], ['braced', 'Braced'], ['walk', 'Walking'], ['fallen', 'Fallen']];
  const lights: [Light, string][] = [['studio', 'Studio'], ['night', 'Midnight'], ['noon', 'Noon']];
  const yaw = el('input', { class: 'lu-range', type: 'range', min: '-180', max: '180', value: String(Math.round(live.yaw)) });
  yaw.addEventListener('input', () => { live.yaw = Number(yaw.value); live.turning = false; });
  panel.replaceChildren(
    el('div', 'lu-live__head',
      el('div', null, el('div', { class: 't-headline', text: c.title }), el('div', { class: 'lu-note t-footnote', text: line(c) })),
      button('Close', () => { live.card = null; panel.hidden = true; }),
    ),
    plate,
    // on show he is turned to the lens; braced and walking he faces the
    // horde, and the lens opens behind him, as the game's camera sees him
    el('div', 'lu-live__row', ...poses.map(([p, t]) => button(t, () => set({ pose: p, yaw: 0 }), live.pose === p))),
    el('div', 'lu-live__row', ...lights.map(([l, t]) => button(t, () => set({ light: l }), live.light === l))),
    el('div', 'lu-live__row', button(live.turning ? 'Stop turning' : 'Turn', () => set({ turning: !live.turning })), button('Face', () => set({ face: !live.face }), live.face), yaw),
    el('div', 'lu-live__row',
      choose('Shield', PADDLE_KINDS, live.shield, (k) => set({ shield: k }), (k) => CONFIG.paddles[k].name),
      choose('Bag', ['none', ...PACK_KINDS] as const, live.pack ?? 'none', (k) => set({ pack: k === 'none' ? null : k }), (k) => (k === 'none' ? 'None' : CONFIG.stash.packs[k].name)),
    ),
    el('p', { class: 'lu-note t-footnote', text: `seed ${c.sitter.seed}${Object.keys(c.pin).length ? ` · pinned ${JSON.stringify(c.pin)}` : ''}` }),
  );
}

// one loop: a few stills a frame, then the open person. The first sitting
// is thrown away: the rig's first dressing and the lens's first pass come
// out unlit
let last = performance.now();
let warm = false;
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!warm && queue.length) { sitFor(queue[0].c, null); warm = true; }
  for (let i = 0; i < 2 && queue.length; i++) {
    const next = queue.shift()!;
    if (next.img.isConnected) sitFor(next.c, next.img);
  }
  drawLive(plate, dt);
  requestAnimationFrame(frame);
}

draw();
requestAnimationFrame(frame);
