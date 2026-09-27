// The board's hazards, never the scene's: the ball rebounds off blocks and
// bars and leaves only through the gap, the horde flows around everything
// and is never wedged, and no layout may seal the lane or stand where the
// paddle works — held over the layouts table so a new row cannot break it.

import { describe, expect, it } from 'vitest';
import { CONFIG, type EncounterDef } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { Run } from '../src/meta/run.ts';
import { boardFor } from '../src/meta/board.ts';
import { createDressing, dress } from '../src/render/set/dress.ts';
import { boxBounds } from '../src/render/set/dress.ts';
import { PROPS } from '../src/render/set/props.ts';
import { alone, autoRun, cal, events, parkZombie, placeBall, stepN, ticks } from './helpers.ts';
import { hashSim } from '../src/sim/replay.ts';

const W = CONFIG.arena.w;
const HZ = CONFIG.board.hazard;
const WIDEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.r));

/** a quiet board to hang hazards on: the calibration opener, hazards added */
const withHazards = (extra: Partial<EncounterDef>): EncounterDef => ({ ...cal(0), ...extra });

describe('the layouts table', () => {
  it('every row keeps the lane playable', () => {
    for (const l of CONFIG.board.layouts) {
      expect(l.weight, `${l.name} has a weight`).toBeGreaterThan(0);
      for (const b of l.blocks ?? []) {
        expect(b.y, `${l.name}: block above the commit band`).toBeGreaterThanOrEqual(HZ.yMin);
        expect(b.y, `${l.name}: block below the walk-in`).toBeLessThanOrEqual(HZ.yMax);
        expect(b.x - b.r, `${l.name}: block keeps the west lane`).toBeGreaterThanOrEqual(HZ.wallClear - (l.jitter ?? 0) - 1e-6);
        expect(W - b.x - b.r, `${l.name}: block keeps the east lane`).toBeGreaterThanOrEqual(HZ.wallClear - (l.jitter ?? 0) - 1e-6);
      }
      for (const bar of l.bars ?? []) {
        expect(bar.y).toBeGreaterThanOrEqual(HZ.yMin);
        expect(bar.y).toBeLessThanOrEqual(HZ.yMax);
        // a bar may touch ONE wall and never both: the open end is the
        // no-deadlock rule, and it needs a body's width of floor and change
        const free = Math.max(bar.x0, W - bar.x1);
        expect(free, `${l.name}: a bar leaves an open end`).toBeGreaterThanOrEqual(4 * WIDEST);
      }
      if (l.gap) {
        expect(l.threat ?? 0, `${l.name}: a gap carries its own threat`).toBeGreaterThan(0);
        expect(l.gap.to - l.gap.from, `${l.name}: a gap the ball can use`).toBeGreaterThanOrEqual(8 * CONFIG.ball.r);
        expect(l.minThreat, `${l.name}: a gap is a deep-night hazard`).toBeGreaterThanOrEqual(4.5);
        expect(l.weight, `${l.name}: a gap is rare`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('no slice of the lane is ever sealed', () => {
    // walk every layout in fine y-slices, alone and beside every place's own
    // blocks (`SceneDef.lane.blocks`, which every board there carries): the
    // widest body must always have a contiguous corridor somewhere across
    // the width
    const owns = [[], ...Object.values(CONFIG.scenes).map((s) => s.lane?.blocks ?? []).filter((b) => b.length > 0)];
    for (const own of owns) for (const l of CONFIG.board.layouts) {
      for (let y = HZ.yMin; y <= HZ.yMax; y += 0.1) {
        const spans: [number, number][] = [];
        for (const b of [...own, ...(l.blocks ?? [])]) {
          const dy = Math.abs(y - b.y);
          if (dy >= b.r + WIDEST) continue;
          const half = Math.sqrt((b.r + WIDEST) ** 2 - dy * dy);
          spans.push([b.x - half, b.x + half]);
        }
        for (const bar of l.bars ?? []) {
          if (Math.abs(y - bar.y) >= HZ.barHalf + WIDEST) continue;
          spans.push([bar.x0 - WIDEST, bar.x1 + WIDEST]);
        }
        spans.sort((a, b) => a[0] - b[0]);
        let x = 0;
        let widest = 0;
        for (const [a, b] of spans) {
          widest = Math.max(widest, a - x);
          x = Math.max(x, b);
        }
        widest = Math.max(widest, W - x);
        expect(widest, `${l.name} at y=${y.toFixed(1)} keeps a corridor`).toBeGreaterThanOrEqual(2 * WIDEST);
      }
    }
  });

  it('a mid-lane prop stays LOW, so the ball can never vanish behind it', () => {
    // The real guard is the GPU (`hazard-sight` in the shots harness); this
    // is the headless tripwire that stops a tall row reaching it. 1.1 is the
    // tallest the sight cases measured clean; the car is exempt, its circles
    // standing proud of its nose. A lamp stood in the lane (`PropDef.light`,
    // the Car Park's masts) is exempt too, on the same measurement: the ball
    // read 0.89 or better on every side of a pole a hair wide, and its pool
    // shows where it is besides — but everything of it near the ground must
    // still be low, or the collar is a dumpster
    const laneBlocks = Object.values(CONFIG.scenes).flatMap((s) => (s.lane?.blocks ?? []).map((b) => ({ name: s.name, b })));
    const all = [...CONFIG.board.layouts.flatMap((l) => (l.blocks ?? []).map((b) => ({ name: l.name, b }))), ...laneBlocks];
    for (const { name, b } of all) {
      if (!b.prop || b.prop === 'car') continue;
      const def = PROPS[b.prop];
      const tops = def.boxes.map((bx) => bx.at[1] + bx.size[1] / 2);
      if (def.light) {
        const wide = def.boxes.filter((bx) => Math.max(bx.size[0], bx.size[2]) > 0.3 && bx.at[1] < 3);
        expect(Math.max(...wide.map((bx) => bx.at[1] + bx.size[1] / 2)), `${name}: '${b.prop}' is a pole on a low collar`).toBeLessThanOrEqual(1.1);
        continue;
      }
      expect(Math.max(...tops), `${name}: '${b.prop}' is low enough to see past`).toBeLessThanOrEqual(1.1);
    }
  });

  it('the calibration boards are clean, and stay the tuning reference', () => {
    for (const enc of CONFIG.run.calibration) {
      expect(enc.blocks ?? []).toEqual([]);
      expect(enc.bars ?? []).toEqual([]);
      expect(enc.gap).toBeUndefined();
    }
  });
});

describe('the generator', () => {
  it('a board is the same board twice, hazards and all', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 99 });
    const a = boardFor(run.seed, run.night.nodes[4]);
    const b = boardFor(run.seed, run.night.nodes[4]);
    expect(a).toEqual(b);
  });

  it('an early night is a clean street, and hazards arrive with depth', () => {
    // threat below every hazard row's floor can never draw one
    for (let seed = 1; seed <= 60; seed++) {
      const run = new Run({ place: 'street', tier: 'easy', seed });
      for (const node of run.night.nodes) {
        const enc = boardFor(run.seed, node);
        const any = (enc.blocks?.length ?? 0) + (enc.bars?.length ?? 0) + (enc.gap ? 1 : 0);
        if (node.threat < 2.2) expect(any, `seed ${seed} node ${node.id} at threat ${node.threat}`).toBe(0);
        if (enc.gap) expect(node.threat).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('a night escalates: more bodies and more hazards deeper in', () => {
    // the progression, held as numbers over many nights: the small hours
    // outnumber the first boards by half again or better, hazards are rare
    // early and common late, and none of it is scripted — it all falls out
    // of threat rising with depth
    let sBodies = 0, sHz = 0, sN = 0;
    let dBodies = 0, dHz = 0, dN = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const run = new Run({ place: 'street', tier: 'easy', seed });
      for (const node of run.night.nodes) {
        const enc = boardFor(run.seed, node);
        const bodies = enc.waves.reduce((s, w) => s + w.count, 0);
        const hz = (enc.blocks?.length ?? 0) + (enc.bars?.length ?? 0) + (enc.gap ? 1 : 0) > 0 ? 1 : 0;
        if (node.depth <= 1) { sBodies += bodies; sHz += hz; sN++; }
        else if (node.depth >= 5) { dBodies += bodies; dHz += hz; dN++; }
      }
    }
    expect(dBodies / dN).toBeGreaterThan(1.5 * (sBodies / sN));
    expect(dHz / dN).toBeGreaterThan(2 * (sHz / sN));
    expect(sHz / sN).toBeLessThan(0.3);
  });

  it('jitter never walks a block out of the guardrails', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const run = new Run({ place: 'street', tier: 'easy', seed });
      for (const node of run.night.nodes) {
        const enc = boardFor(run.seed, node);
        for (const b of enc.blocks ?? []) {
          expect(b.x - b.r).toBeGreaterThanOrEqual(HZ.wallClear - 1e-6);
          expect(W - b.x - b.r).toBeGreaterThanOrEqual(HZ.wallClear - 1e-6);
          expect(b.y).toBeGreaterThanOrEqual(HZ.yMin);
          expect(b.y).toBeLessThanOrEqual(HZ.yMax);
        }
      }
    }
  });
});

describe('the ball and the hazards', () => {
  it('a block is a wall the shape of a wreck: the ball rebounds', () => {
    const sim = new Sim(1, withHazards({ blocks: [{ x: 4.5, y: 10, r: 0.8 }] }));
    const b = placeBall(sim, 4.5, 7.5, 0, 8);
    // events are per-step, so the contact's chips have to be counted as
    // they happen rather than read off the last tick
    // …and a hazard says it is one: its own event, naming it
    let struck = 0;
    for (let i = 0; i < ticks(0.4); i++) {
      stepN(sim, 1);
      for (let k = 0; k < sim.eventCount; k++) {
        const e = sim.events[k];
        if (e.kind === 'hazard') { struck++; expect(e.value).toBe(0); }
        expect(e.kind).not.toBe('wall');
      }
    }
    expect(b.vy).toBeLessThan(0); // bounced back down
    expect(struck).toBeGreaterThan(0);
    expect(b.y).toBeLessThan(10 - 0.8); // never inside it
  });

  it('a bar is a wall across the lane, and its box matches the row', () => {
    const sim = new Sim(1, withHazards({ bars: [{ x0: 0, x1: 3.6, y: 12 }] }));
    const b = placeBall(sim, 2, 9, 0, 9);
    stepN(sim, ticks(0.5));
    expect(b.vy).toBeLessThan(0);
    expect(b.y).toBeLessThan(12 - HZ.barHalf);
    // …and past the open end the same ball flies on
    const sim2 = new Sim(1, withHazards({ bars: [{ x0: 0, x1: 3.6, y: 12 }] }));
    const b2 = placeBall(sim2, 6, 9, 0, 9);
    stepN(sim2, ticks(0.5));
    expect(b2.y).toBeGreaterThan(12);
  });

  it('the cordon fails plank by plank, and only then loses the ball', () => {
    const gap = { wall: 'left' as const, from: 9.5, to: 12.5 };
    const sim = new Sim(1, withHazards({ gap }));
    const HITS = CONFIG.board.hazard.gapHits;
    expect(sim.gapHp).toBe(HITS);

    // every hit inside the span while boarded BOUNCES and takes a plank
    let cracks = 0;
    let breaks = 0;
    for (let hit = 1; hit <= HITS; hit++) {
      const b = placeBall(sim, 2, 11, -8, 0.8);
      for (let i = 0; i < ticks(0.4) && b.vx < 0; i++) {
        stepN(sim, 1);
        cracks += events(sim, 'gapCrack');
        breaks += events(sim, 'gapBreak');
      }
      if (hit < HITS) expect(b.vx, `hit ${hit} still bounces`).toBeGreaterThan(0);
      expect(sim.gapHp).toBe(HITS - hit);
    }
    expect(cracks).toBe(HITS - 1);
    expect(breaks).toBe(1);

    // …and the next ball through the span is simply lost
    const lost = sim.stats.ballsLost;
    placeBall(sim, 2, 11, -8, 0.8);
    stepN(sim, ticks(1));
    expect(sim.stats.ballsLost).toBe(lost + 1);

    // a shot at the same wall OUTSIDE the span never takes a plank
    const sim2 = new Sim(1, withHazards({ gap }));
    const b2 = placeBall(sim2, 2, 15, -8, 0.8);
    stepN(sim2, ticks(0.3));
    expect(b2.vx).toBeGreaterThan(0);
    expect(sim2.gapHp).toBe(HITS);

    // …and the right wall is whole
    const sim3 = new Sim(1, withHazards({ gap }));
    const b3 = placeBall(sim3, 7, 11, 8, 0.8);
    stepN(sim3, ticks(0.3));
    expect(b3.vx).toBeLessThan(0);
    expect(sim3.gapHp).toBe(HITS);
  });
});

describe('the horde and the hazards', () => {
  it('bodies flow around a block and never live inside one', () => {
    const enc = withHazards({ blocks: [{ x: 4.5, y: 12, r: 0.85 }] });
    const sim = new Sim(7, enc);
    let worst = 0;
    autoRun(sim, 40, (s) => s.phase === 'cleared' || s.phase === 'over', (s) => {
      for (let i = 0; i < s.zombieCount; i++) {
        const z = s.zombies[i];
        if (!z.alive) continue;
        const d = Math.hypot(z.x - 4.5, z.y - 12);
        worst = Math.max(worst, z.r + 0.85 - d);
      }
    });
    // the push is rate-based like separation, so a transient lean is fine;
    // living inside the wreck is not
    expect(worst).toBeLessThan(0.4);
  });

  it('a bar cannot wedge the horde: an unplayed board still empties', () => {
    // never launch a ball: every body must find its own way past the bar
    // and off the board. A body balanced on the bar for ever is the
    // deadlock the slide rule exists to prevent.
    const sim = new Sim(11, withHazards({ bars: [{ x0: 0, x1: 3.6, y: 12.4 }] }));
    stepN(sim, ticks(120));
    let alive = 0;
    for (let i = 0; i < sim.zombieCount; i++) if (sim.zombies[i].alive) alive++;
    expect(alive).toBe(0);
  });

  it('a hazard board is still clearable, over the generated table', () => {
    // every layout row, stood on the calibration opener, played to the end
    for (const l of CONFIG.board.layouts) {
      const sim = new Sim(3, withHazards({
        blocks: l.blocks, bars: l.bars, gap: l.gap,
      }));
      const t = autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      expect(t, `${l.name} ends`).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('the dresser and the hazards', () => {
  it('hazard props stand in the lane, and only hazard props', () => {
    const enc = withHazards({ blocks: [{ x: 4.5, y: 12, r: 0.8, prop: 'cases' }], bars: [{ x0: 0, x1: 3.6, y: 14.5 }] });
    const d = createDressing();
    dress(CONFIG.scenes.street, enc.seed, d, { blocks: enc.blocks, bars: enc.bars });
    expect(d.hazardFrom).toBeLessThan(d.n); // something was stood up
    for (let i = 0; i < d.hazardFrom; i++) {
      const { ex, top } = boxBounds(d, i);
      const overLane = d.x[i] + ex > 1e-4 && d.x[i] - ex < W - 1e-4;
      if (!overLane || top <= 0.007) continue;
      // the scene's own boxes still obey the lane rule (the standing ones
      // near the paddle apron are the checkpoint's, same as ever)
      const nearApron = d.y[i] < Math.min(CONFIG.ball.loseY, CONFIG.breach.y) - 0.3 + 2;
      expect(d.y[i] < CONFIG.arena.h && !nearApron ? top <= 0.007 : true, `scene box ${i} stands in the lane`).toBe(true);
    }
  });

  it('the barricade breaks exactly where the gap is', () => {
    const gap = { wall: 'left' as const, from: 9.5, to: 12.5 };
    const d = createDressing();
    dress(CONFIG.scenes.street, cal(0).seed, d, { gap });
    const spans: [number, number][] = [];
    for (let i = 0; i < d.n; i++) {
      const { ex, ey, top } = boxBounds(d, i);
      if (top < 0.4) continue;
      // AT the wall, from the outside: the continuity test's looser filter
      // is fine there (extra pieces only help a continuity walk) and wrong
      // here, where it swept up the far kerb and the facades
      const inner = -(d.x[i] + ex);
      if (inner < 0.15 && inner > -2) spans.push([d.y[i] - ey, d.y[i] + ey]);
    }
    // nothing standing on the line inside the gap…
    for (const [a, b] of spans) {
      expect(b <= gap.from + 0.3 || a >= gap.to - 0.3, `piece ${a.toFixed(1)}..${b.toFixed(1)} stands in the gap`).toBe(true);
    }
    // …and the wall is still a wall either side of it
    expect(spans.some(([a]) => a < gap.from - 1)).toBe(true);
    expect(spans.some(([, b]) => b > gap.to + 1)).toBe(true);
  });
});

describe('the car alarm', () => {
  const wreck = CONFIG.board.layouts.find((l) => l.name === 'wreck')!;
  const A = HZ.alarm;
  const withWreck = (): EncounterDef => withHazards({ blocks: wreck.blocks! });

  it('every circle of the wreck carries it, and no other layout has one', () => {
    expect(wreck.blocks!.every((b) => b.alarm)).toBe(true);
    for (const l of CONFIG.board.layouts) if (l !== wreck) expect((l.blocks ?? []).some((b) => b.alarm), l.name).toBe(false);
    // the preview says so: a hazard the player can use is a hazard they are told of
    expect(wreck.line).toMatch(/alarm/i);
    expect(A.seconds).toBeGreaterThan(0);
    expect(A.cooldown).toBeGreaterThanOrEqual(A.seconds);
  });

  it('a ball on the wreck sets it off, once, and not again inside its cooldown', () => {
    const sim = new Sim(1, withWreck());
    const alarms = (s: Sim): number => events(s, 'alarm');
    let heard = 0;
    placeBall(sim, 4.2, 7.5, 0, 9);
    for (let i = 0; i < ticks(0.5); i++) { stepN(sim, 1); heard += alarms(sim); }
    expect(heard).toBe(1);
    expect(sim.alarmUntil).toBeGreaterThan(sim.tick);
    expect(sim.alarmX).toBeCloseTo(4.2, 5);
    // struck again at once: the same alarm, not a second
    placeBall(sim, 4.2, 7.5, 0, 9);
    for (let i = 0; i < ticks(0.5); i++) { stepN(sim, 1); heard += alarms(sim); }
    expect(heard).toBe(1);
    // …and after its cooldown, again
    stepN(sim, ticks(A.seconds + A.cooldown));
    placeBall(sim, 4.2, 7.5, 0, 9);
    for (let i = 0; i < ticks(0.5); i++) { stepN(sim, 1); heard += alarms(sim); }
    expect(heard).toBe(2);
    // a block with no alarm never sounds one
    const plain = new Sim(1, withHazards({ blocks: [{ x: 4.5, y: 11, r: 0.8, prop: 'cases' }] }));
    placeBall(plain, 4.5, 7.5, 0, 9);
    let none = 0;
    for (let i = 0; i < ticks(0.5); i++) { stepN(plain, 1); none += alarms(plain); }
    expect(none).toBe(0);
  });

  it('while it wails the crowd within earshot walks to it — never one that has chosen the line, never one out of reach', () => {
    const sim = new Sim(2, withWreck());
    alone(sim);
    sim.zombieCount = 3;
    const near = parkZombie(sim.zombies[0], 'walker', 1.2, 11.4);
    const far = parkZombie(sim.zombies[1], 'walker', 4.2, 11.4 + A.reach + 3);
    const set = parkZombie(sim.zombies[2], 'walker', 7.6, 11.4);
    set.commitAt = sim.tick;
    sim.phase = 'playing';
    const was = { near: near.x, far: far.y, set: set.x };
    sim.alarmUntil = sim.tick + ticks(A.seconds);
    stepN(sim, ticks(1));
    expect(near.x).toBeGreaterThan(was.near + 0.2);
    expect(near.tx).toBeCloseTo(sim.alarmX, 5);
    expect(far.y).toBeCloseTo(was.far, 5);
    expect(set.x).toBeCloseTo(was.set, 5);
    // it stands off the car, never in it
    stepN(sim, ticks(A.seconds));
    const d = Math.hypot(near.x - sim.alarmX, near.y - sim.alarmY);
    expect(d).toBeGreaterThanOrEqual(A.stand + near.r - 1e-3);
    // …and when it stops, nothing more is drawn
    const stopped = near.x;
    stepN(sim, ticks(1));
    expect(near.x).toBeCloseTo(stopped, 5);
  });

  it('is replay state: two sims apart only by the alarm hash apart', () => {
    const a = new Sim(3, withWreck());
    const b = new Sim(3, withWreck());
    expect(hashSim(a)).toBe(hashSim(b));
    b.alarmUntil = b.tick + 10;
    expect(hashSim(a)).not.toBe(hashSim(b));
  });
});
