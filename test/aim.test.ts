// The throw's guide (`render/aim.ts`) draws what a tap does, read off the
// sim's own rules: `Sim.throws` is `launch` without the launch, and
// `tracePath` sweeps the sim's own walls, solids and doors. Held here against
// the sim actually played — the launch it makes, the wall and the solid it
// turns off, the door it goes through, the body it meets — on a range of held
// places and thumbs. The guide shows only for a ball bare hands caught, with
// the board played; every bead it draws stands on that path, in every frame
// of its coming in, at any frame rate; and it arrives, whole, fast.

import { PerspectiveCamera, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG, PADDLE_KINDS, type BallKind, type EncounterDef, type PaddleKind } from '../src/config.ts';
import { smoothstep } from '../src/math.ts';
import { noMods } from '../src/meta/run.ts';
import { arrive, calmed, createAimGuide, faded, guided, type AimGuide, type Arrival } from '../src/render/aim.ts';
import type { Stage } from '../src/render/stage.ts';
import { aimPath, tracePath, type AimPath } from '../src/sim/aim.ts';
import { hashSim } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { launchVelocity, seatX, seatY, type Throw } from '../src/sim/throw.ts';
import type { Ball, SimEvent } from '../src/sim/types.ts';
import { IDLE, cal, loseRally, parkZombie, ticks } from './helpers.ts';

const G = CONFIG.ballFx.guide;
const R = CONFIG.ball.r;
/** one body, an age away: the lane is empty, and the board is not cleared */
const EMPTY: Partial<EncounterDef> = { waves: [{ type: 'walker', count: 1, at: 600, gap: 1, from: 0.5, to: 0.5 }] };

function board(paddle: PaddleKind, o: { seed?: number; ball?: BallKind; enc?: Partial<EncounterDef> } = {}): Sim {
  return new Sim(o.seed ?? 5, { ...cal(0), ...(o.enc ?? EMPTY) }, { lives: 3, score: 0, shield: 0, paddle, ball: o.ball ?? 'standard', mods: noMods() });
}

const throwsBuf = (): Throw[] => Array.from({ length: CONFIG.ball.maxBalls }, () => ({ id: 0, hold: 0, vx: 0, vy: 0 }));

/** serve, then catch the ball coming down at `u` of the bar's half-width: a real sticky catch */
function catchAt(sim: Sim, u: number, slot = 0): Ball {
  const b = sim.balls[slot];
  if (sim.attachedBall() === b) sim.step({ ...IDLE, launch: true });
  const p = sim.paddle;
  b.alive = true;
  b.attached = false;
  b.x = b.px = p.x + u * (p.w / 2);
  b.y = b.py = p.y + p.h / 2 + b.r + 0.3;
  b.vx = 0;
  b.vy = -9;
  sim.phase = 'playing';
  for (let i = 0; i < ticks(0.5) && !b.attached; i++) sim.step(IDLE);
  expect(b.attached && b.holdSpeed > 0, 'the hands hold what they catch').toBe(true);
  return b;
}

function eventsOf(sim: Sim, kind: SimEvent['kind'], into: SimEvent[]): void {
  for (let i = 0; i < sim.eventCount; i++) if (sim.events[i].kind === kind) into.push({ ...sim.events[i] });
}

/** how far (x, y) is off the line through (x0, y0) along (dx, dy) */
function offRay(x0: number, y0: number, dx: number, dy: number, x: number, y: number): number {
  return Math.abs((x - x0) * dy - (y - y0) * dx) / Math.sqrt(dx * dx + dy * dy);
}

/** …off the path's first leg, which leaves its start along the throw itself
 *  (a corner stands `NUDGE` off what it turned on, as the sim's ball does) */
const offFirst = (p: AimPath, t: Throw, x: number, y: number): number => offRay(p.x[0], p.y[0], t.vx, t.vy, x, y);

/** …off a later leg, corner `c` to the next */
const offLeg = (p: AimPath, c: number, x: number, y: number): number =>
  offRay(p.x[c], p.y[c], p.x[c + 1] - p.x[c], p.y[c + 1] - p.y[c], x, y);

/** throw what waits and watch it: every tick's place, and how many of the
 *  `kinds` of event had happened by then, until `until` says stop */
function fly(sim: Sim, kinds: SimEvent['kind'][], until: (b: Ball) => boolean, slot = 0): { at: { x: number; y: number; after: number }[]; seen: SimEvent[] } {
  const at: { x: number; y: number; after: number }[] = [];
  const seen: SimEvent[] = [];
  const b = sim.balls[slot];
  sim.step({ ...IDLE, launch: true });
  for (const k of kinds) eventsOf(sim, k, seen);
  for (let i = 0; i < ticks(3) && b.alive && !until(b); i++) {
    at.push({ x: b.x, y: b.y, after: seen.length });
    sim.step(IDLE);
    for (const k of kinds) eventsOf(sim, k, seen);
  }
  return { at, seen };
}

describe('the throw the guide reads is the throw a tap makes', () => {
  it('a held catch, anywhere on the bar and wherever the thumb takes it, leaves exactly as read', () => {
    const out = throwsBuf();
    for (const u of [-1, -0.85, -0.6, -0.31, 0, 0.17, 0.5, 0.85, 1]) {
      for (const target of [NaN, 1.2, 4.5, 6.85, 8.4]) {
        const sim = board('hands');
        const b = catchAt(sim, u);
        const before = hashSim(sim);
        expect(sim.throws(out)).toBe(1);
        // reading it spends nothing and moves nothing
        expect(hashSim(sim)).toBe(before);
        expect(out[0].id).toBe(b.id);
        expect(out[0].hold).toBe(b.hold);
        const read = { ...out[0] };
        sim.step({ move: 0, target, launch: true });
        const launches: SimEvent[] = [];
        eventsOf(sim, 'launch', launches);
        expect(launches.length).toBe(1);
        // bit for bit: the same function, the same numbers
        expect(launches[0].nx).toBe(read.vx);
        expect(launches[0].ny).toBe(read.vy);
        // …from the seat the guide starts at, on the bar where the tap found it
        expect(launches[0].x).toBe(seatX(sim.paddle.x, read.hold, sim.paddle.w));
        expect(launches[0].y).toBe(seatY(sim.paddle.y, sim.paddle.h, b.r));
        // and a held throw is the offset rule at the pace it arrived with
        expect(Math.atan2(read.vx, read.vy)).toBeCloseTo(read.hold * CONFIG.paddles.hands.maxAngle, 12);
      }
    }
  });

  it('a fresh serve reads its spread off a copy of the stream: exact, and nothing spent', () => {
    const out = throwsBuf();
    const angles = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const sim = board('hands', { seed });
      for (let i = 0; i < seed % 7; i++) sim.step(IDLE);
      const state = sim.rng.state();
      const before = hashSim(sim);
      expect(sim.throws(out)).toBe(1);
      expect(sim.rng.state()).toBe(state);
      expect(hashSim(sim)).toBe(before);
      // asked again, the same answer: the guide does not flicker between frames
      const again = throwsBuf();
      sim.throws(again);
      expect(again[0].vx).toBe(out[0].vx);
      const read = { ...out[0] };
      sim.step({ ...IDLE, launch: true });
      const launches: SimEvent[] = [];
      eventsOf(sim, 'launch', launches);
      expect(launches[0].nx).toBe(read.vx);
      expect(launches[0].ny).toBe(read.vy);
      const a = Math.atan2(read.vx, read.vy);
      expect(Math.abs(a)).toBeLessThanOrEqual(CONFIG.ball.launchSpread + 1e-12);
      angles.add(Math.round(a * 1000));
    }
    // the spread is real: the guide shows a serve's own angle, not one angle
    expect(angles.size).toBeGreaterThan(30);
  });

  it('two balls held after a split leave in launch order, each as read', () => {
    const out = throwsBuf();
    const sim = board('hands');
    const first = catchAt(sim, -0.5);
    // a second ball, split off and caught at the other end while the first is held
    const second = sim.balls[1];
    const p = sim.paddle;
    Object.assign(second, { alive: true, attached: false, kind: first.kind, x: p.x + 0.4 * (p.w / 2), y: p.y + p.h / 2 + R + 0.3, vx: 0, vy: -7, charge: 0 });
    second.px = second.x; second.py = second.y;
    for (let i = 0; i < ticks(0.5) && !second.attached; i++) sim.step(IDLE);
    expect(sim.throws(out)).toBe(2);
    const read = [{ ...out[0] }, { ...out[1] }];
    sim.step({ ...IDLE, launch: true });
    const launches: SimEvent[] = [];
    eventsOf(sim, 'launch', launches);
    expect(launches.map((e) => e.id)).toEqual(read.map((t) => t.id));
    for (let i = 0; i < 2; i++) {
      expect(launches[i].nx).toBe(read[i].vx);
      expect(launches[i].ny).toBe(read[i].vy);
    }
  });

  it('the launch rule is one function: a held ball draws nothing from the stream', () => {
    let drawn = 0;
    const counting = { next: () => { drawn++; return 0.5; } };
    const v = { vx: 0, vy: 0 };
    launchVelocity(0.4, 9, 1, 10, 0.4, counting, v);
    expect(drawn).toBe(0);
    launchVelocity(0, 0, 1, 10, 0.4, counting, v);
    expect(drawn).toBe(1);
    // the middle of the stream is straight up
    expect(v.vx).toBe(0);
    expect(v.vy).toBe(10);
  });
});

describe('the path the guide draws is the flight the sim plays', () => {
  /** the guide's path for the ball waiting, from the bar where it stands, and the throw it read */
  const traced = (sim: Sim): { path: AimPath; t: Throw } => {
    const out = throwsBuf();
    sim.throws(out);
    const path = aimPath();
    tracePath(sim, out[0], sim.paddle.x, G.reach, G.turns, G.tail, path);
    return { path, t: out[0] };
  };

  it('off a side wall: the same corner, then the same line out of it', () => {
    for (const u of [-1, -0.7, 0.75, 1]) {
      const sim = board('hands');
      catchAt(sim, u);
      const { path, t } = traced(sim);
      expect(path.n).toBe(3);
      expect(path.body).toBe(-1);
      const { at, seen } = fly(sim, ['wall'], (b) => b.y > path.y[2]);
      expect(seen.length).toBeGreaterThan(0);
      // where the ball stands once turned, as the wall event places it
      expect(seen[0].x).toBeCloseTo(path.x[1], 9);
      expect(seen[0].y).toBeCloseTo(path.y[1], 9);
      // every tick's place on the leg it is drawn on, before the wall and after
      expect(at.some((p) => p.after === 0) && at.some((p) => p.after === 1)).toBe(true);
      for (const p of at) expect(p.after === 0 ? offFirst(path, t, p.x, p.y) : offLeg(path, 1, p.x, p.y)).toBeLessThan(1e-9);
      // the tail past the turn is the tail asked for
      expect(Math.hypot(path.x[2] - path.x[1], path.y[2] - path.y[1])).toBeCloseTo(G.tail, 9);
    }
  });

  it('off a solid: the block the sim rebounds off is the corner', () => {
    const sim = board('hands', { enc: { ...EMPTY, blocks: [{ x: 3.4, y: 7.5, r: 0.7 }] } });
    catchAt(sim, -0.25);
    const { path, t } = traced(sim);
    expect(path.n).toBe(3);
    const { at, seen } = fly(sim, ['hazard'], (b) => b.vy < 0 && b.y < path.y[2]);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0].x).toBeCloseTo(path.x[1], 9);
    expect(seen[0].y).toBeCloseTo(path.y[1], 9);
    expect(at.some((p) => p.after === 1)).toBe(true);
    for (const p of at) expect(p.after === 0 ? offFirst(path, t, p.x, p.y) : offLeg(path, 1, p.x, p.y)).toBeLessThan(1e-9);
  });

  it('through an open wall: the path leaves the lane where the sim loses the ball', () => {
    const sim = board('hands', { enc: { ...EMPTY, gap: { wall: 'left', from: 3, to: 14, open: true } } });
    catchAt(sim, -1);
    const { path, t } = traced(sim);
    expect(path.n).toBe(2);
    expect(path.x[1]).toBeCloseTo(-R, 9);
    const { at, seen } = fly(sim, ['ballLost'], () => false);
    for (const p of at) expect(offFirst(path, t, p.x, p.y)).toBeLessThan(1e-9);
    expect(offFirst(path, t, path.x[1], path.y[1])).toBeLessThan(1e-9);
    // lost off the side, past where the path ends
    expect(seen.length).toBe(1);
    expect(seen[0].x).toBeLessThan(path.x[1]);
  });

  it('through the Rift\'s door: out of one wall and in at the other, as the sim does', () => {
    const sim = board('hands', { ball: 'rift' });
    catchAt(sim, -1);
    const { path } = traced(sim);
    expect(path.n).toBe(4);
    expect(Array.from(path.jump.slice(0, 4))).toEqual([0, 0, 1, 0]);
    const { seen } = fly(sim, ['rift'], (b) => b.y > path.y[3]);
    expect(seen.length).toBe(2);
    expect(seen[0].x).toBeCloseTo(path.x[1], 9);
    expect(seen[0].y).toBeCloseTo(path.y[1], 9);
    expect(seen[1].x).toBeCloseTo(path.x[2], 9);
    expect(seen[1].y).toBeCloseTo(path.y[2], 9);
  });

  it('into a body: it ends on the body the ball first strikes, touching it', () => {
    const sim = board('hands');
    const b = catchAt(sim, 0.3);
    // a body standing a little off the throw's line, up the lane
    const out = throwsBuf();
    sim.throws(out);
    const x0 = seatX(sim.paddle.x, b.hold, sim.paddle.w);
    const y0 = seatY(sim.paddle.y, sim.paddle.h, b.r);
    const z = parkZombie(sim.zombies[0], 'walker', x0 + (out[0].vx / out[0].vy) * (8.5 - y0) + 0.2, 8.5);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    const { path, t } = traced(sim);
    expect(path.body).toBe(z.id);
    expect(path.n).toBe(2);
    expect(Math.hypot(path.x[1] - z.x, path.y[1] - z.y)).toBeCloseTo(R + z.r, 9);
    expect(offFirst(path, t, path.x[1], path.y[1])).toBeLessThan(1e-9);
    const { at, seen } = fly(sim, ['hit'], () => false);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0].id).toBe(z.id);
    // every place before the strike is on the guide's line. The body is met
    // as it stands when the guide is drawn: it flinches from a ball passing
    // close (`startle`), so the strike lands a hair from the path's end
    const before = at.filter((p) => p.after === 0);
    expect(before.length).toBeGreaterThan(10);
    for (const p of before) expect(offFirst(path, t, p.x, p.y)).toBeLessThan(1e-9);
    expect(Math.abs(before[before.length - 1].y - path.y[1])).toBeLessThan(0.2);
  });
});

// a stage with nothing but what the guide reads: a scene, a camera, the axes
const stage = (): Stage => {
  const camera = new PerspectiveCamera(50, 0.46, 0.1, 100);
  camera.position.set(0, 9, 8);
  camera.lookAt(0, 0, -4);
  camera.updateMatrixWorld();
  return { scene: new Scene(), camera, wx: (x: number) => x - CONFIG.arena.w / 2, wz: (y: number) => CONFIG.arena.h / 2 - y } as unknown as Stage;
};
const beads = (s: Stage) => s.scene.getObjectByName('aimGuide') as unknown as { visible: boolean; count: number };

/** the guide's frames for `seconds` at `hz`, the bar where the sim left it */
function frames(guide: AimGuide, sim: Sim, hz: number, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds * hz); i++) {
    guide.update(sim, 1, 1 / hz, true);
    each?.();
  }
}

/** the path a tap throws the first waiting ball on, traced afresh */
function thrownPath(sim: Sim): AimPath {
  const out = throwsBuf();
  sim.throws(out);
  const path = aimPath();
  tracePath(sim, out[0], sim.paddle.x, G.reach, G.turns, G.tail, path);
  return path;
}

/** the path's length, a door's jump adding nothing */
function lengthOf(p: AimPath): number {
  let total = 0;
  for (let c = 1; c < p.n; c++) if (!p.jump[c]) total += Math.hypot(p.x[c] - p.x[c - 1], p.y[c] - p.y[c - 1]);
  return total;
}

/** how far (x, y) is off the path's legs, and how far along it the nearest point is */
function onPath(p: AimPath, x: number, y: number): { off: number; s: number } {
  let off = Infinity;
  let s = 0;
  let s0 = 0;
  for (let c = 1; c < p.n; c++) {
    if (p.jump[c]) continue;
    const dx = p.x[c] - p.x[c - 1];
    const dy = p.y[c] - p.y[c - 1];
    const len = Math.hypot(dx, dy);
    const u = Math.max(0, Math.min(1, ((x - p.x[c - 1]) * dx + (y - p.y[c - 1]) * dy) / (len * len)));
    const d = Math.hypot(p.x[c - 1] + dx * u - x, p.y[c - 1] + dy * u - y);
    if (d < off) { off = d; s = s0 + u * len; }
    s0 += len;
  }
  return { off, s };
}

/** every bead the guide drew this frame stands on `p` */
function allOn(guide: AimGuide, p: AimPath): void {
  const d = guide.drawn;
  for (let i = 0; i < d.n; i++) expect(onPath(p, d.x[i], d.y[i]).off).toBeLessThan(1e-9);
}

const brightest = (guide: AimGuide): number => {
  let max = 0;
  for (let i = 0; i < guide.drawn.n; i++) if (guide.drawn.kind[i] === 0) max = Math.max(max, guide.drawn.k[i]);
  return max;
};

/** the frame rates a guide is stepped at: a phone's to a desktop's */
const RATES = [30, 60, 120, 144, 240];

describe('the guide shows only for a ball bare hands caught, with the board played', () => {
  it('is bare hands\' alone: no shield draws it', () => {
    expect(PADDLE_KINDS.filter((k) => CONFIG.paddles[k].guide === true)).toEqual(['hands']);
  });

  it('never for a fresh serve, whose angle is the stream\'s: the board\'s first, or after a ball is lost', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    expect(sim.attachedBall()?.holdSpeed).toBe(0);
    expect(guided(sim)).toBe(false);
    frames(guide, sim, 60, 1);
    expect(beads(s).visible).toBe(false);
    expect(guide.drawn.n).toBe(0);
    catchAt(sim, 0.4);
    frames(guide, sim, 60, 0.3);
    expect(beads(s).visible).toBe(true);
    // thrown and lost: the next ball is a serve again
    loseRally(sim);
    for (let i = 0; i < ticks(5) && !sim.attachedBall(); i++) sim.step(IDLE);
    expect(sim.attachedBall()?.holdSpeed).toBe(0);
    frames(guide, sim, 60, 1);
    expect(beads(s).visible).toBe(false);
  });

  it('shows while a ball the hands caught waits, wherever on the bar', () => {
    for (const u of [-1, -0.3, 0, 0.6, 1]) {
      const s = stage();
      const guide = createAimGuide(s);
      const sim = board('hands');
      catchAt(sim, u);
      expect(guided(sim)).toBe(true);
      frames(guide, sim, 60, 0.5);
      expect(beads(s).visible).toBe(true);
      expect(beads(s).count).toBeGreaterThan(5);
    }
  });

  it('hides under a screen, and wherever nobody said the board is played (the studio)', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, 0.3);
    frames(guide, sim, 60, 0.5);
    guide.update(sim, 1, 1 / 60, false);
    expect(beads(s).visible).toBe(false);
    expect(beads(s).count).toBe(0);
  });

  it('hides with a shield, a sticky one holding its catch included', () => {
    for (const k of ['cordon', 'net'] as const) {
      const s = stage();
      const guide = createAimGuide(s);
      const sim = board(k);
      if (CONFIG.paddles[k].sticky) {
        sim.step({ ...IDLE, launch: true });
        const b = sim.balls[0];
        Object.assign(b, { x: sim.paddle.x, px: sim.paddle.x, y: sim.paddle.y + 0.6, py: sim.paddle.y + 0.6, vx: 0, vy: -9 });
        for (let i = 0; i < ticks(0.5) && !b.attached; i++) sim.step(IDLE);
        expect(b.attached && b.holdSpeed > 0).toBe(true);
      }
      expect(guided(sim)).toBe(false);
      expect(guide.update(sim, 1, 1 / 60, true)).toBe(-1);
      expect(beads(s).visible).toBe(false);
    }
  });

  it('hides the moment the ball is thrown, and on a board that is over', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, 0.2);
    frames(guide, sim, 60, 0.5);
    sim.step({ ...IDLE, launch: true });
    expect(guided(sim)).toBe(false);
    guide.update(sim, 1, 1 / 60, true);
    expect(beads(s).visible).toBe(false);
    const done = board('hands');
    catchAt(done, 0.2);
    done.phase = 'cleared';
    expect(guided(done)).toBe(false);
    done.phase = 'over';
    expect(guided(done)).toBe(false);
  });

  it('names the body its path ends on once the line has unrolled to it, for the view to light its ring', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, 0);
    const z = parkZombie(sim.zombies[0], 'walker', sim.paddle.x, 8);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    // the line is still on its way up the lane
    expect(guide.update(sim, 1, 1 / 60, true)).toBe(-1);
    let at = -1;
    for (let i = 0; i < 60 && at < 0; i++) at = guide.update(sim, 1, 1 / 60, true);
    expect(at).toBe(z.id);
    z.alive = false;
    expect(guide.update(sim, 1, 1 / 60, true)).toBe(-1);
  });
});

describe('every bead stands on the path a tap throws, and at rest that path is drawn whole', () => {
  it('at rest: each bead on the throw traced afresh, the glint on its corner bit for bit, the line drawn to its end', () => {
    for (const u of [-1, -0.7, 0.75, 1]) {
      const s = stage();
      const guide = createAimGuide(s);
      const sim = board('hands');
      catchAt(sim, u);
      frames(guide, sim, 60, 1);
      const path = thrownPath(sim);
      expect(path.n).toBe(3);
      allOn(guide, path);
      const d = guide.drawn;
      let far = 0;
      let near = Infinity;
      let glints = 0;
      for (let i = 0; i < d.n; i++) {
        if (d.kind[i] !== 0) {
          // the very corner the sim's ball turns at
          expect(d.x[i]).toBe(path.x[1]);
          expect(d.y[i]).toBe(path.y[1]);
          glints++;
          continue;
        }
        const { s: along } = onPath(path, d.x[i], d.y[i]);
        far = Math.max(far, along);
        near = Math.min(near, along);
      }
      expect(glints).toBe(2);
      // from clear of the hands to within a bead of the end
      expect(near).toBeGreaterThanOrEqual(G.lead - 1e-9);
      expect(far).toBeGreaterThan(lengthOf(path) - G.gap);
    }
  });

  it('while it comes in, at any frame rate, no bead is ever off the path', () => {
    for (const hz of RATES) {
      const s = stage();
      const guide = createAimGuide(s);
      const sim = board('hands');
      catchAt(sim, -0.9);
      const path = thrownPath(sim);
      frames(guide, sim, hz, 0.6, () => allOn(guide, path));
    }
  });

  it('through the Rift\'s door: both mouths glint, and every bead is on one side of it or the other', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands', { ball: 'rift' });
    catchAt(sim, -1);
    frames(guide, sim, 60, 1);
    const path = thrownPath(sim);
    expect(Array.from(path.jump.slice(0, path.n))).toEqual([0, 0, 1, 0]);
    allOn(guide, path);
    const mouths = [];
    for (let i = 0; i < guide.drawn.n; i++) if (guide.drawn.kind[i] === 1) mouths.push(guide.drawn.x[i]);
    expect(mouths).toEqual([path.x[1], path.x[2]]);
  });

  it('follows the bar as the thumb moves it, drawn from where the bar is', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, 0.5);
    frames(guide, sim, 60, 0.5);
    for (const target of [2, 6.5, 3.3]) {
      for (let i = 0; i < ticks(0.3); i++) {
        sim.step({ ...IDLE, target });
        guide.update(sim, 1, sim.dt, true);
        allOn(guide, thrownPath(sim));
      }
    }
  });

  it('a body stepping into the path cuts the line at once; stepping out, it grows back at the unroll\'s pace', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, 0);
    frames(guide, sim, 60, 1);
    const whole = lengthOf(thrownPath(sim));
    const z = parkZombie(sim.zombies[0], 'walker', sim.paddle.x, 6);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    guide.update(sim, 1, 1 / 60, true);
    const cut = thrownPath(sim);
    allOn(guide, cut);
    expect(lengthOf(cut)).toBeLessThan(whole - 3);
    z.alive = false;
    guide.update(sim, 1, 1 / 60, true);
    // a frame's growth past the cut, no more
    let far = 0;
    for (let i = 0; i < guide.drawn.n; i++) far = Math.max(far, onPath(thrownPath(sim), guide.drawn.x[i], guide.drawn.y[i]).s);
    expect(far).toBeLessThan(lengthOf(cut) + G.unroll / 60 + 1e-9);
    frames(guide, sim, 60, (whole - lengthOf(cut)) / G.unroll + 0.05);
    far = 0;
    for (let i = 0; i < guide.drawn.n; i++) far = Math.max(far, onPath(thrownPath(sim), guide.drawn.x[i], guide.drawn.y[i]).s);
    expect(far).toBeGreaterThan(whole - G.gap);
  });
});

describe('it comes in fast, and the same at any frame rate', () => {
  /** the longest path a throw is traced to, and so the longest unroll */
  const ARRIVED = (G.reach + G.tail) / G.unroll;

  it(`unrolls at its pace and is whole, exactly, by (reach + tail) / unroll (${((G.reach + G.tail) / G.unroll).toFixed(3)} s)`, () => {
    expect(ARRIVED).toBeLessThan(0.3);
    const total = G.reach + G.tail;
    for (const hz of RATES) {
      const a: Arrival = { age: 0, reveal: 0 };
      // a sixth of a second is whole frames at every rate here
      for (let i = 0; i < hz / 6; i++) arrive(a, total, 1 / hz, false);
      expect(a.reveal).toBeCloseTo(G.unroll / 6, 9);
      for (let i = 0; i < Math.ceil((ARRIVED - 1 / 6) * hz) + 1; i++) arrive(a, total, 1 / hz, false);
      // not near the path: the path
      expect(a.reveal).toBe(total);
    }
  });

  it('cuts at once to a shorter path, and draws whole under reduced motion', () => {
    const a: Arrival = { age: 0, reveal: 0 };
    for (let i = 0; i < 30; i++) arrive(a, 10, 1 / 60, false);
    expect(a.reveal).toBe(10);
    arrive(a, 4, 1 / 60, false);
    expect(a.reveal).toBe(4);
    arrive(a, 10, 1 / 60, false);
    expect(a.reveal).toBeCloseTo(4 + G.unroll / 60, 9);
    const still: Arrival = { age: 0, reveal: 0 };
    arrive(still, 9, 1 / 60, true);
    expect(still.reveal).toBe(9);
  });

  it(`fades in by its age alone, whole at fadeIn (${G.fadeIn} s)`, () => {
    for (const hz of RATES) {
      const a: Arrival = { age: 0, reveal: 0 };
      let last = 0;
      for (let i = 1; i <= Math.ceil(G.fadeIn * hz); i++) {
        arrive(a, 1, 1 / hz, false);
        // the time passed, and nothing else: how many frames it took is no matter
        expect(faded(a)).toBeCloseTo(smoothstep(i / hz / G.fadeIn), 12);
        expect(faded(a)).toBeGreaterThan(last);
        last = faded(a);
      }
      expect(faded(a)).toBe(1);
    }
  });

  it(`dims on a swing and settles back, exactly, within ln(1000) / settle (${(Math.log(1000) / G.calm.settle).toFixed(2)} s) of the bar stopping`, () => {
    const fast = G.calm.fast + 5;
    const settled = Math.log(1000) / G.calm.settle;
    const at = (hz: number, swingFor: number, stillFor: number): number => {
      let c = 1;
      for (let i = 0; i < Math.round(swingFor * hz); i++) c = calmed(c, fast, 1 / hz);
      for (let i = 0; i < Math.round(stillFor * hz); i++) c = calmed(c, 0, 1 / hz);
      return c;
    };
    // into a swing: under a tenth in a third of a second
    for (const hz of RATES) expect(at(hz, 1 / 3, 0)).toBeLessThan(0.1);
    // the same curve at every rate, inside the snap (sixths of a second are
    // whole frames at every rate here)
    const ref = at(240, 0.5, 1 / 6);
    expect(ref).toBeGreaterThan(0.5);
    expect(ref).toBeLessThan(0.99);
    for (const hz of RATES) expect(at(hz, 0.5, 1 / 6)).toBeCloseTo(ref, 9);
    // and exactly still once settled
    for (const hz of RATES) expect(at(hz, 0.5, settled + 2 / hz)).toBe(1);
    // a correcting bar never dims it
    expect(calmed(1, CONFIG.paddle.swing.still, 1 / 60)).toBe(1);
  });

  it('draws the same guide at the same moment whatever the frame rate', () => {
    const drawnAt = (hz: number) => {
      const s = stage();
      const guide = createAimGuide(s);
      const sim = board('hands');
      catchAt(sim, 0.8);
      frames(guide, sim, hz, 0.5);
      const d = guide.drawn;
      return { n: d.n, x: Array.from(d.x.slice(0, d.n)), k: Array.from(d.k.slice(0, d.n)) };
    };
    const ref = drawnAt(60);
    for (const hz of [30, 120, 240]) {
      const got = drawnAt(hz);
      expect(got.n).toBe(ref.n);
      for (let i = 0; i < ref.n; i++) {
        expect(got.x[i]).toBeCloseTo(ref.x[i], 6);
        expect(got.k[i]).toBeCloseTo(ref.k[i], 5);
      }
    }
  });

  it('comes in from nothing after each catch: a ball caught later fades in on its own', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, -0.2);
    guide.update(sim, 1, G.fadeIn / 4, true);
    const early = brightest(guide);
    frames(guide, sim, 60, ARRIVED + 0.1);
    const full = brightest(guide);
    expect(full).toBeGreaterThan(early * 3);
    // thrown, then the next ball caught: in from nothing again, not at full
    sim.step({ ...IDLE, launch: true });
    guide.update(sim, 1, 1 / 60, true);
    catchAt(sim, 0.4);
    guide.update(sim, 1, G.fadeIn / 4, true);
    expect(brightest(guide)).toBeLessThan(full / 2);
  });
});
