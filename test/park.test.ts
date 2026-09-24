// THE PARK (2026-09-18) — the second place, and the first with a rule of the
// lane. What has to hold: the place's rule is a hazard on every board played
// there and never a code path; the wall is open from the first tick and both
// the ball and a shoved body go over it; the set is honest about it (the
// balustrade stops where the steps are, and is a wall everywhere else); the
// tide streams more bodies than the live pool and the board still ends; a
// streamed board replays; the Park's campaign keeps it to its own six hours
// and ends on the tide; and a sky is a special's cast, never the night's.

import { describe, expect, it } from 'vitest';
import { CONFIG, SPECIAL_KINDS, TIERS, type EncounterDef, type SceneKind } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { boardFor, bodyCount, laneOf, streams } from '../src/meta/board.ts';
import { clockOf, nightFor, type NightNode } from '../src/meta/night.ts';
import { boxBounds, createDressing, dress } from '../src/render/set/dress.ts';
import { castSky, createSkyState, skyAt } from '../src/render/sky.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Player, Recorder, hashSim } from '../src/sim/replay.ts';
import { PROPS } from '../src/render/set/props.ts';
import type { SimInput } from '../src/sim/types.ts';
import { alone, autoRun, cal, events, parkZombie, placeBall, stepN, ticks } from './helpers.ts';

const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
const PARK = CONFIG.scenes.park;
const GAP = PARK.lane!.gap!;
const SEEDS = [1, 2, 7, 42, 99, 500, 12345, 31337];

/** the calibration opener, played in the park with the park's rule on it —
 *  exactly what `?place=park&cal=0` pins for the harness */
const inPark = (i = 0): EncounterDef => ({ ...cal(i), scene: 'park', ...laneOf('park') });

const ask = (threat: number, scene: SceneKind, id = 0): NightNode => ({
  id, depth: 0, lane: 0, type: 'horde', scene, tier: 'easy', hard: false, dread: 0, hour: 23, threat, roads: [],
});

describe('the park is a row', () => {
  it('has a rule of the lane, and it is an open gap on the left', () => {
    expect(PARK.lane).toBeDefined();
    expect(GAP.wall).toBe('left');
    expect(GAP.open).toBe(true);
    expect(GAP.to - GAP.from).toBeGreaterThanOrEqual(8 * CONFIG.ball.r);
    expect(PARK.lane!.line.length).toBeGreaterThan(0);
    expect(PARK.rule.length).toBeGreaterThan(0);
    expect(PARK.story.length).toBeGreaterThan(0);
  });

  it('opens by beating the Street, keeps a shorter clock of its own, and is no longer coming', () => {
    // the chain, not a feat (docs/decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md): a place opens when the place
    // before it has been beaten on Easy, so the map is a ladder with a
    // visible next rung
    expect(CONFIG.unlocks.park?.after).toBe('street');
    // …and its hours are its CAMPAIGN's now that `SceneDef.bands` has gone
    // with the seeded route: 23:00, and six to dawn against the street's ten
    expect(clockOf('park')).toEqual({ from: 23, span: 6 });
    expect(clockOf('park').span).toBeLessThan(CONFIG.night.span);
    expect(CONFIG.night.coming.some((p) => p.name === PARK.name)).toBe(false);
  });

  it('every board generated there carries the rule, and never a second gap', () => {
    for (const tier of TIERS) {
      const night = nightFor('park', tier);
      for (const node of night.nodes) {
        const b = boardFor(night.seed, node);
        expect(b.gap, `${tier}: ${node.type}`).toEqual(GAP);
        expect(b.hazardLine).toContain(PARK.lane!.line);
      }
    }
  });
});

describe('the drop', () => {
  it('the wall is open from the first tick: no planks, and a ball down the steps costs the rally, not a life', () => {
    const sim = new Sim(1, inPark());
    expect(sim.gapHp).toBe(0);
    alone(sim);
    parkZombie(sim.zombies[0], 'walker', 7, 20);
    const b = placeBall(sim, 0.9, (GAP.from + GAP.to) / 2, -6, 0.5);
    const lives = sim.lives;
    stepN(sim, 30);
    expect(b.alive).toBe(false);
    expect(sim.stats.overEdge).toBe(1);
    expect(sim.stats.ballsLost).toBe(0);
    expect(sim.lives).toBe(lives);
    expect(sim.phase).toBe('ready');
    expect(events(sim, 'gapCrack') + events(sim, 'gapBreak')).toBe(0);
    // …and a fresh ball is served after the respawn, as after any loss
    stepN(sim, ticks(CONFIG.ball.respawn) + 2);
    expect(sim.attachedBall()).not.toBeNull();
    // a ball lost below the shield is still a life
    const c = placeBall(sim, 4.5, 1.0, 0, -8);
    stepN(sim, 40);
    expect(c.alive).toBe(false);
    expect(sim.lives).toBe(lives - 1);
  });

  it('a cordon that FAILED still costs a life through its hole', () => {
    // the street's gap layout, planks knocked down: the same door, the old price
    const enc: EncounterDef = { ...cal(0), gap: { wall: 'left', from: 9.5, to: 12.5 } };
    const sim = new Sim(1, enc);
    sim.gapHp = 0;
    alone(sim);
    parkZombie(sim.zombies[0], 'walker', 7, 20);
    const lives = sim.lives;
    const b = placeBall(sim, 0.9, 11, -6, 0.5);
    stepN(sim, 30);
    expect(b.alive).toBe(false);
    expect(sim.stats.ballsLost).toBe(1);
    expect(sim.lives).toBe(lives - 1);
  });

  it('a hit that shoves a body at the edging tips it over', () => {
    const trip = PARK.lane!.trip!;
    const sim = new Sim(5, inPark());
    alone(sim);
    sim.zombieCount = 2;
    parkZombie(sim.zombies[1], 'walker', 7, 22);
    // a brute at the rail: four hits to kill, one shove to drop
    const z = parkZombie(sim.zombies[0], 'brute', 0.8, (trip.from + trip.to) / 2);
    const b = placeBall(sim, 2.2, z.y, -10, 0);
    stepN(sim, 30);
    expect(b.alive).toBe(true);
    expect(z.alive).toBe(false);
    expect(sim.stats.falls).toBe(1);
    // …and one well inside the lane is only hurt
    const far = parkZombie(sim.zombies[0], 'brute', 3.5, (trip.from + trip.to) / 2);
    far.alive = true;
    placeBall(sim, 5, far.y, -10, 0);
    stepN(sim, 30);
    expect(far.alive).toBe(true);
    expect(far.hp).toBe(CONFIG.zombies.brute.hp - 1);
  });

  it('…and a wall everywhere else, and on the right', () => {
    const sim = new Sim(1, inPark());
    alone(sim);
    parkZombie(sim.zombies[0], 'walker', 7, 20);
    const b = placeBall(sim, 0.9, GAP.to + 2, -6, 0.5);
    stepN(sim, 30);
    expect(b.alive).toBe(true);
    expect(b.x).toBeGreaterThan(b.r - 1e-6);
    const c = placeBall(sim, W - 0.9, (GAP.from + GAP.to) / 2, 6, 0.5);
    stepN(sim, 30);
    expect(c.alive).toBe(true);
  });

  it('the trip: a body shoved over the edging falls, and the ball rebounds off it', () => {
    const trip = PARK.lane!.trip!;
    const y = (trip.from + trip.to) / 2;
    const sim = new Sim(4, inPark());
    alone(sim);
    sim.zombieCount = 2;
    parkZombie(sim.zombies[1], 'walker', 7, 22);
    const z = parkZombie(sim.zombies[0], 'walker', 0.3, y);
    z.kx = -3;
    stepN(sim, 60);
    expect(z.alive).toBe(false);
    expect(sim.stats.falls).toBe(1);
    const b = placeBall(sim, 0.9, y, -6, 0.5);
    stepN(sim, 30);
    expect(b.alive).toBe(true);
    expect(b.x).toBeGreaterThan(b.r - 1e-6);
  });

  it('a body shoved past the lip inside the span falls; outside it is held', () => {
    const sim = new Sim(2, inPark());
    alone(sim);
    // a second body far up the lane, so the fall does not also clear the
    // board and bank its bonus into the score being measured
    sim.zombieCount = 2;
    parkZombie(sim.zombies[1], 'walker', 7, 22);
    const z = parkZombie(sim.zombies[0], 'walker', 0.3, (GAP.from + GAP.to) / 2);
    z.kx = -3; // a shove toward the edge, through the knock channel
    const score = sim.score;
    stepN(sim, 60);
    expect(z.alive).toBe(false);
    expect(sim.stats.falls).toBe(1);
    expect(sim.stats.kills).toBe(1);
    expect(sim.score - score).toBe(Math.round(CONFIG.zombies.walker.score * CONFIG.board.hazard.fallScore));
    // it lies past the wall, marked as fallen, and no drop rolled for it
    const c = sim.corpses.find((k) => k.used);
    expect(c?.fell).toBe(true);
    expect(c!.x).toBeLessThan(-1);
    expect(sim.drops.some((d) => d.alive)).toBe(false);

    // above the trip's end the balustrade is stone again, and a wall
    const held = parkZombie(sim.zombies[0], 'walker', 0.3, PARK.lane!.trip!.to + 1.5);
    held.alive = true;
    held.kx = -3;
    stepN(sim, 60);
    expect(held.alive).toBe(true);
    expect(held.x).toBeGreaterThanOrEqual(held.r - 1e-6);
  });

  it('a fall clears the board like a kill: the count reaches zero', () => {
    const sim = new Sim(3, inPark());
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'walker', 0.2, (GAP.from + GAP.to) / 2);
    z.kx = -3;
    stepN(sim, 60);
    expect(sim.remaining()).toBe(0);
    expect(sim.phase).toBe('cleared');
  });

  it('a park board still ends under the reference player, most of them cleared', () => {
    // every LEVEL of the Park's Easy campaign, both roads of every fork —
    // the boards are fixed now, so this is the whole of what an Easy night
    // in the park can hand a player rather than a sample of seeds
    const night = nightFor('park', 'easy');
    let ended = 0;
    let cleared = 0;
    for (const node of night.nodes) {
      const b = boardFor(night.seed, node);
      const sim = new Sim(night.seed, b);
      // the instrument's own patience for Easy (`scripts/levels.ts`,
      // PATIENCE): a Park board of ninety bodies runs past 240 s and is
      // still a board that ends, not a stalemate
      const at = autoRun(sim, streams(b) ? 600 : 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      if (at > 0) ended++;
      if (sim.phase === 'cleared') cleared++;
    }
    expect(ended).toBe(night.nodes.length);
    // a drop board is allowed to be lost — that is its design — but not often
    expect(cleared).toBeGreaterThanOrEqual(night.nodes.length - 2);
  });
});

describe('the set', () => {
  const d = createDressing();
  const enc = inPark();
  dress(PARK, enc.seed, d, { gap: enc.gap });

  it('nothing stands in the lane or in the horde\'s way', () => {
    const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
    const bad: string[] = [];
    for (let i = 0; i < d.n; i++) {
      const { ex, ey, top, bottom } = boxBounds(d, i);
      const overLane = d.x[i] + ex > 1e-4 && d.x[i] - ex < W - 1e-4;
      if (!overLane || top <= 0.007) continue;
      if (d.y[i] + ey < Math.min(CONFIG.ball.loseY, CONFIG.breach.y) - 0.3) continue;
      if (d.y[i] - ey < H && d.y[i] + ey > CONFIG.ball.loseY) bad.push(`box ${i} at (${d.x[i].toFixed(2)}, ${d.y[i].toFixed(2)}) stands in the ball's box`);
      else if (d.y[i] - ey > H + CONFIG.spawn.at + CONFIG.spawn.jitter + 0.5) continue;
      else if (bottom < TALLEST + 0.6) bad.push(`box ${i} in the horde's corridor`);
    }
    expect(bad).toEqual([]);
  });

  it('the right is railing the whole way; the left is balustrade except at the steps', () => {
    for (const right of [false, true]) {
      const spans: [number, number][] = [];
      for (let i = 0; i < d.n; i++) {
        const { ex, ey, top } = boxBounds(d, i);
        if (top < 0.4) continue;
        const inner = right ? d.x[i] - ex - W : -(d.x[i] + ex);
        if (inner < 0.15 && inner > -2) spans.push([d.y[i] - ey, d.y[i] + ey]);
      }
      spans.sort((a, b) => a[0] - b[0]);
      let reach = -1;
      const gaps: string[] = [];
      for (const [a, b] of spans) {
        if (a > reach + 2 * CONFIG.ball.r && reach > -1 && a < H) gaps.push(`${reach.toFixed(2)}..${a.toFixed(2)}`);
        reach = Math.max(reach, b);
      }
      if (right) expect(gaps).toEqual([]);
      else {
        // exactly one hole, and it is the board's gap
        expect(gaps.length).toBe(1);
        const [lo, hi] = gaps[0].split('..').map(Number);
        expect(lo).toBeLessThanOrEqual(GAP.from + 0.3);
        expect(hi).toBeGreaterThanOrEqual(GAP.to - 0.3);
      }
      expect(reach).toBeGreaterThan(H + 1);
    }
  });

  it('the steps go DOWN, from the path to the garden, and nothing on them stands up', () => {
    const depth = PARK.ground.drop!.depth;
    const tops = PROPS.steps.boxes.filter((b) => b.size[0] < 1).map((b) => b.at[1] + b.size[1] / 2);
    expect(Math.max(...tops)).toBeLessThan(0);
    expect(Math.min(...tops)).toBeGreaterThan(-depth);
    // stood in the gap by the dresser, on the lane's edge, below the path
    let onSteps = 0;
    for (let i = 0; i < d.n; i++) {
      if (d.y[i] < GAP.from || d.y[i] > GAP.to || d.x[i] > 0 || d.x[i] < -2) continue;
      const { top } = boxBounds(d, i);
      if (top < 0.35) onSteps++;
    }
    expect(onSteps).toBeGreaterThan(3);
  });

  it('the garden lies below the path, and the lawn beside it above', () => {
    // the left flank drops; the right does not (`groundHeightAt`)
    let low = 0;
    let high = 0;
    for (let i = 0; i < d.n; i++) {
      const { bottom } = boxBounds(d, i);
      if (d.x[i] < -PARK.ground.gutter - 0.6 && bottom < -0.5) low++;
      if (d.x[i] > W + PARK.ground.gutter && bottom > -0.05) high++;
    }
    expect(low).toBeGreaterThan(5);
    expect(high).toBeGreaterThan(5);
  });

  it('fits its pools with room to spare, and grants its lamps', () => {
    expect(d.n - d.nLit - d.nRound).toBeLessThan(CONFIG.pools.props * 0.9);
    expect(d.nLit).toBeLessThan(CONFIG.pools.lit * 0.9);
    // the round things (`PropBox.round`) are their own mesh and their own
    // pool — the bandstand and the fountain
    expect(d.nRound).toBeGreaterThan(15);
    expect(d.nRound).toBeLessThan(CONFIG.pools.round * 0.9);
    expect(d.dn).toBeLessThan(CONFIG.pools.decals * 0.9);
    expect(d.gn).toBeLessThan(CONFIG.pools.practicals * 0.9);
    let real = 0;
    for (let g = 0; g < d.gn; g++) if (d.glight[g] >= 0) real++;
    expect(real).toBe(6);
  });

  // THE FOLIAGE (2026-09-18): a leaf box is lit by its crown and sways; a
  // box that is not a leaf carries neither, so the shader's switch is off
  it('lights its foliage by the crown, and nothing else', () => {
    let leaves = 0;
    let swaying = 0;
    for (let i = 0; i < d.n; i++) {
      if (d.leafK[i] <= 0) {
        expect(d.leafAmp[i]).toBe(0);
        continue;
      }
      leaves++;
      if (d.leafAmp[i] > 0) swaying++;
      expect(d.leafK[i]).toBeLessThanOrEqual(1);
      // the crown it belongs to stands near it, over the ground it stands on
      expect(Math.hypot(d.crownX[i] - d.x[i], d.crownY[i] - d.y[i]), `leaf ${i} crown`).toBeLessThan(6);
      expect(d.crownA[i]).toBeGreaterThan(0);
    }
    expect(leaves).toBeGreaterThan(60);
    expect(swaying).toBeGreaterThan(30);
    // …and the street grew none: its stream is the stream it was
    const s = createDressing();
    dress(CONFIG.scenes.street, 7, s);
    for (let i = 0; i < s.n; i++) expect(s.leafK[i]).toBe(0);
  });

  it('is the same park for the same seed', () => {
    const e = createDressing();
    dress(PARK, enc.seed, e, { gap: enc.gap });
    expect(Array.from(e.x)).toEqual(Array.from(d.x));
  });
});

describe('the tide', () => {
  const tide = CONFIG.board.shapes.find((s) => s.name === 'tide')!;

  it('is a park shape that streams, and the sim is sized for the whole of one', () => {
    expect(tide.stream).toBe(true);
    expect(tide.places).toEqual(['park']);
    expect(CONFIG.board.maxTotal).toBeGreaterThan(CONFIG.pools.zombies);
    // `maxTotal` is the queue's own length (`scheduleHorde` throws past it),
    // so the number the generator caps a streamed board at and the number
    // the sim can hold have to be the same one — 200 until Hard began
    // streaming every shape it is given (600 since, docs/systems/difficulty-and-dread.md)
    const full: EncounterDef = { ...cal(0), waves: [{ type: 'walker', count: CONFIG.board.maxTotal, at: 0, gap: 0.2, from: 0.1, to: 0.9 }] };
    expect(new Sim(1, full).total).toBe(CONFIG.board.maxTotal);
  });

  it('never leaves the park, and there brings more than the pool', () => {
    let streamed = 0;
    for (const seed of SEEDS) {
      for (const t of [5, 6.5, 8]) {
        const street = boardFor(seed, ask(t, 'street'));
        expect(bodyCount(street)).toBeLessThanOrEqual(CONFIG.board.maxBodies);
        const park = boardFor(seed, ask(t, 'park'));
        expect(bodyCount(park)).toBeLessThanOrEqual(CONFIG.board.maxTotal);
        if (streams(park)) streamed++;
      }
    }
    expect(streamed).toBeGreaterThan(3);
  });

  it('the park brings more horde than the street, on the board at once', () => {
    // the place's own multiplier and cap (`SceneDef.horde`): a park board
    // at any threat is bigger than the street's, and can hold more than
    // the street's cap alive
    const H = PARK.horde!;
    expect(H.budget).toBeGreaterThan(1);
    expect(H.cap).toBeGreaterThan(CONFIG.board.maxBodies);
    expect(H.cap).toBeLessThanOrEqual(CONFIG.pools.zombies);
    let bigger = 0;
    let n = 0;
    for (const seed of SEEDS) {
      for (const t of [3, 4.5, 6]) {
        const street = bodyCount(boardFor(seed, ask(t, 'street')));
        const park = boardFor(seed, ask(t, 'park'));
        n++;
        if (bodyCount(park) > street) bigger++;
        expect(bodyCount(park)).toBeLessThanOrEqual(streams(park) ? CONFIG.board.maxTotal : H.cap);
      }
    }
    expect(bigger).toBeGreaterThanOrEqual(n - 2);
  });

  it('…and its waves arrive at the place\'s pace, so the round lasts', () => {
    // the same shape at the street's pace and the park's: every wave lands
    // later and walks on further apart, by the row's number, and nothing
    // about the bodies changes
    const pace = PARK.horde!.pace;
    expect(pace).toBeGreaterThan(1);
    for (const seed of SEEDS) {
      const park = boardFor(seed, ask(3, 'park'));
      for (const w of park.waves) {
        expect(w.gap).toBeGreaterThan(0);
        expect(w.at).toBeGreaterThanOrEqual(0);
      }
      const late = park.waves[park.waves.length - 1];
      const shape = CONFIG.board.shapes.find((s) => s.pushes.some((p) => Math.abs(p.at * pace - late.at) < p.gap * pace + 1e-6));
      expect(shape, `seed ${seed}: the last wave lands where a push times pace says`).toBeDefined();
    }
  });

  it('the sim queues what the pool cannot hold and walks every one of them in', () => {
    let seed = 0;
    let board: EncounterDef | null = null;
    for (const s of SEEDS) {
      const b = boardFor(s, ask(7, 'park'));
      if (streams(b)) { seed = s; board = b; break; }
    }
    expect(board).not.toBeNull();
    const sim = new Sim(seed, board!);
    const n = bodyCount(board!);
    expect(sim.total).toBe(n);
    expect(sim.remaining()).toBe(n);
    expect(sim.queued()).toBe(n - CONFIG.pools.zombies);
    // nobody plays: every body walks in, breaches, and the next takes its slot
    const walkedOn = new Set<number>();
    let most = 0;
    const at = autoRun(sim, 600, (s) => s.phase === 'over' || s.remaining() === 0, (s) => {
      most = Math.max(most, s.aliveZombies());
      for (let i = 0; i < s.eventCount; i++) if (s.events[i].kind === 'enter') walkedOn.add(s.tick * 64 + s.events[i].id);
    });
    expect(at).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(CONFIG.pools.zombies);
    expect(sim.stats.kills + sim.stats.breaches + sim.remaining()).toBe(n);
    expect(walkedOn.size).toBeGreaterThan(CONFIG.pools.zombies);
  });

  it('the reference player holds a tide: it ends, and it is mostly cleared', () => {
    // the drop is what made this fail before the autopilot learned the open
    // wall — three balls over the edge in seventy seconds, no breaches
    let ended = 0;
    let cleared = 0;
    let tides = 0;
    for (const seed of SEEDS) {
      const b = boardFor(seed, ask(6, 'park'));
      if (!streams(b)) continue;
      tides++;
      const sim = new Sim(seed, b);
      const at = autoRun(sim, 900, (s) => s.phase === 'cleared' || s.phase === 'over');
      if (at > 0) ended++;
      if (sim.phase === 'cleared') cleared++;
      expect(sim.stats.ballsLost, `seed ${seed}: balls thrown over the edge`).toBeLessThanOrEqual(2);
    }
    expect(tides).toBeGreaterThan(2);
    expect(ended).toBe(tides);
    expect(cleared).toBeGreaterThanOrEqual(tides - 1);
  });

  it('a streamed board replays hash for hash', () => {
    let seed = 0;
    let board: EncounterDef | null = null;
    for (const s of SEEDS) {
      const b = boardFor(s, ask(7, 'park'));
      if (streams(b)) { seed = s; board = b; break; }
    }
    const live = new Sim(seed, board!);
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const N = ticks(90);
    for (let t = 0; t < N; t++) {
      autopilot(live, input);
      rec.record(live.tick, input);
      live.step(input);
    }
    expect(live.queued()).toBeLessThan(live.total - CONFIG.pools.zombies); // slots were re-armed
    const back = new Sim(seed, board!);
    const player = new Player(rec.frames);
    const inp: SimInput = { move: 0, target: NaN, launch: false };
    for (let t = 0; t < N; t++) back.step(player.inputAt(back.tick, inp));
    expect(hashSim(back)).toBe(hashSim(live));
  });
});

describe('the Park\'s campaign', () => {
  const night = nightFor('park', 'easy');

  it('is walked in the park end to end: a night no longer crosses places', () => {
    expect(night.place).toBe('park');
    for (const n of night.nodes) {
      expect(n.scene, `node ${n.id}`).toBe('park');
      expect(n.tier, `node ${n.id}`).toBe('easy');
    }
  });

  it('runs 23:00 to 05:00 in equal steps, one a level', () => {
    // the place's own clock, six hours inside the canonical ten — the map
    // reads a column at a time, so the hour is the LAYER's and both roads
    // of a fork open at it. Eight boards since 2026-09-20, so a step is six
    // sevenths of an hour rather than the hour it was at seven
    const spine = night.layers.map((l) => night.nodes[l[0]]);
    const step = 6 / (spine.length - 1);
    expect(spine[0].hour).toBe(23);
    expect(spine[spine.length - 1].hour).toBeCloseTo(5, 6);
    for (let d = 1; d < spine.length; d++) expect(spine[d].hour, `depth ${d}`).toBeCloseTo((23 + step * d) % 24, 6);
    for (const l of night.layers) for (const id of l) expect(night.nodes[id].hour).toBe(night.nodes[l[0]].hour);
  });

  it('ends on the tide: the siege is what the place is for, so its Dawn pins the shape', () => {
    const dawn = night.nodes[night.dawn];
    expect(dawn.type).toBe('dawn');
    // pinned by name (`LayerDef.shape`) rather than drawn by weight, so the
    // last board of the Park is the siege every time and not usually
    expect(dawn.shape).toBe('tide');
    for (const tier of TIERS) {
      const walk = nightFor('park', tier);
      const b = boardFor(walk.seed, walk.nodes[walk.dawn]);
      expect(streams(b), `${tier}: the Park's Dawn brings more than the pool`).toBe(true);
    }
  });

  it('is the same boards every time it is walked', () => {
    // D2 (docs/decisions/2026-09-18-a-night-is-a-place-at-a-difficulty.md): a level a player can learn is a level that is the
    // same twice, so there is no jitter and no roll left in the route
    expect(nightFor('park', 'easy')).toEqual(night);
    const again = nightFor('park', 'easy');
    for (const node of again.nodes) expect(boardFor(again.seed, node)).toEqual(boardFor(night.seed, night.nodes[node.id]));
  });

  it('a board says its sky only where its level carries a special that names one', () => {
    // the nightly weighted draw went with the daily: a clear night is clear,
    // and a cast belongs to a round you chose to walk into
    for (const tier of TIERS) {
      const walk = nightFor('park', tier);
      for (const node of walk.nodes) {
        const b = boardFor(walk.seed, node);
        expect(b.sky, `${tier}: ${node.type} ${node.special ?? 'plain'}`).toBe(node.special ? CONFIG.specials[node.special].sky : undefined);
      }
    }
    // …and the Park has one to say it with: the blood moon, on the hard
    // road at 02:00, which is a road and never the only road out of a node
    const blood = night.nodes.find((n) => n.special === 'blood')!;
    expect(blood.hard).toBe(true);
    expect(boardFor(night.seed, blood).sky).toBe('blood');
  });
});

describe('the sky\'s cast', () => {
  it('clear leaves every hour exactly as authored', () => {
    for (const f of CONFIG.sky.frames) {
      const a = createSkyState();
      const b = createSkyState();
      skyAt(f.hour, a);
      skyAt(f.hour, b);
      castSky('clear', b);
      expect(b).toEqual(a);
    }
  });

  it('a blood moon is a red night and an untouched morning', () => {
    const night = createSkyState();
    skyAt(0, night);
    const cast = createSkyState();
    skyAt(0, cast);
    castSky('blood', cast);
    const r = (c: number): number => (c >> 16) & 255;
    const b = (c: number): number => c & 255;
    expect(r(cast.keyColor)).toBeGreaterThan(r(night.keyColor));
    expect(b(cast.keyColor)).toBeLessThan(b(night.keyColor));
    expect(cast.haze).not.toBe(night.haze);
    // …but never PURE red: the breach line keeps that
    expect(b(cast.fog)).toBeGreaterThan(0);
    const noon = createSkyState();
    skyAt(12, noon);
    const noonCast = createSkyState();
    skyAt(12, noonCast);
    castSky('blood', noonCast);
    expect(noonCast).toEqual(noon);
  });

  it('every cast a special names is a variant that exists', () => {
    // the weights went with the nightly draw (docs/decisions/2026-09-18-a-special-round-is-a-row.md), so the only
    // way into a cast is a `specials` row — and a row naming a variant this
    // build has not got would light the board by nothing at all
    const v = CONFIG.sky.variants;
    let named = 0;
    for (const kind of SPECIAL_KINDS) {
      const sky = CONFIG.specials[kind].sky;
      if (!sky) continue;
      named++;
      expect(v[sky], kind).toBeDefined();
    }
    expect(named, 'no special brings a cast, so no board is ever anything but clear').toBeGreaterThan(0);
  });
});
