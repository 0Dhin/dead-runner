// The throw's guide (`render/aim.ts`) draws what a tap does, read off the
// sim's own rules: `Sim.throws` is `launch` without the launch, and
// `tracePath` sweeps the sim's own walls, solids and doors. Held here against
// the sim actually played — the launch it makes, the wall and the solid it
// turns off, the door it goes through, the body it meets — on a range of held
// places and thumbs; and the guide shows only for a ball waiting in bare
// hands, with the board played.

import { PerspectiveCamera, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG, PADDLE_KINDS, type BallKind, type EncounterDef, type PaddleKind } from '../src/config.ts';
import { noMods } from '../src/meta/run.ts';
import { createAimGuide, guided } from '../src/render/aim.ts';
import type { Stage } from '../src/render/stage.ts';
import { aimPath, tracePath, type AimPath } from '../src/sim/aim.ts';
import { hashSim } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { launchVelocity, seatX, seatY, type Throw } from '../src/sim/throw.ts';
import type { Ball, SimEvent } from '../src/sim/types.ts';
import { IDLE, cal, parkZombie, ticks } from './helpers.ts';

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

describe('the guide shows only for a ball waiting in bare hands, with the board played', () => {
  // a stage with nothing but what the guide reads: a scene, a camera, the axes
  const stage = (): Stage => {
    const camera = new PerspectiveCamera(50, 0.46, 0.1, 100);
    camera.position.set(0, 9, 8);
    camera.lookAt(0, 0, -4);
    camera.updateMatrixWorld();
    return { scene: new Scene(), camera, wx: (x: number) => x - CONFIG.arena.w / 2, wz: (y: number) => CONFIG.arena.h / 2 - y } as unknown as Stage;
  };
  const beads = (s: Stage) => s.scene.getObjectByName('aimGuide') as unknown as { visible: boolean; count: number };

  it('is bare hands\' alone: no shield draws it', () => {
    expect(PADDLE_KINDS.filter((k) => CONFIG.paddles[k].guide === true)).toEqual(['hands']);
  });

  it('shows while a ball waits in bare hands, served or caught, and the board is played', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    expect(guided(sim)).toBe(true);
    guide.update(sim, 1, 1 / 60, true);
    expect(beads(s).visible).toBe(true);
    expect(beads(s).count).toBeGreaterThan(5);
    catchAt(sim, 0.6);
    guide.update(sim, 1, 1 / 60, true);
    expect(beads(s).visible).toBe(true);
  });

  it('hides under a screen, and wherever nobody said the board is played (the studio)', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    guide.update(sim, 1, 1 / 60, true);
    guide.update(sim, 1, 1 / 60, false);
    expect(beads(s).visible).toBe(false);
    expect(beads(s).count).toBe(0);
  });

  it('hides with a shield, a sticky one included', () => {
    for (const k of ['cordon', 'net'] as const) {
      const s = stage();
      const guide = createAimGuide(s);
      const sim = board(k);
      expect(sim.attachedBall()).not.toBeNull();
      expect(guided(sim)).toBe(false);
      expect(guide.update(sim, 1, 1 / 60, true)).toBe(-1);
      expect(beads(s).visible).toBe(false);
    }
  });

  it('hides the moment the ball is thrown, and on a board that is over', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    guide.update(sim, 1, 1 / 60, true);
    sim.step({ ...IDLE, launch: true });
    expect(guided(sim)).toBe(false);
    guide.update(sim, 1, 1 / 60, true);
    expect(beads(s).visible).toBe(false);
    const done = board('hands');
    done.phase = 'cleared';
    expect(guided(done)).toBe(false);
    done.phase = 'over';
    expect(guided(done)).toBe(false);
  });

  it('names the body its path ends on, for the view to light its ring', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    catchAt(sim, 0);
    const z = parkZombie(sim.zombies[0], 'walker', sim.paddle.x, 8);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    expect(guide.update(sim, 1, 1 / 60, true)).toBe(z.id);
    z.alive = false;
    expect(guide.update(sim, 1, 1 / 60, true)).toBe(-1);
  });

  it('fades in over its `fadeIn`, and starts over for the next ball', () => {
    const s = stage();
    const guide = createAimGuide(s);
    const sim = board('hands');
    const bright = (): number => {
      const mesh = s.scene.getObjectByName('aimGuide') as unknown as { instanceColor: { array: Float32Array }; count: number };
      let max = 0;
      for (let i = 0; i < mesh.count * 3; i++) max = Math.max(max, mesh.instanceColor.array[i]);
      return max;
    };
    guide.update(sim, 1, G.fadeIn / 4, true);
    const early = bright();
    guide.update(sim, 1, G.fadeIn, true);
    const full = bright();
    expect(full).toBeGreaterThan(early * 2);
    // thrown, then the next ball caught: in from nothing again, not at full
    sim.step({ ...IDLE, launch: true });
    guide.update(sim, 1, 1 / 60, true);
    catchAt(sim, -0.2);
    guide.update(sim, 1, G.fadeIn / 4, true);
    expect(bright()).toBeLessThan(full / 2);
  });
});
