// The role table (docs/systems/survivors.md): what a survivor plays as. These
// pin every kind of verb a role may have, each where `VERBS` plays it — the
// Keeper's dive and the Brawler's bash in the sim, the Relief's watch in the
// input and in what a board banks, the Scout's look ahead on the map. Who
// plays it is `people.test.ts`.

import { describe, expect, it } from 'vitest';
import { CONFIG, KINDS, ROLE_KINDS, VERBS, verbOf, type BallKind, type RoleKind, type RoleVerb } from '../src/config.ts';
import { B } from '../src/render/body.ts';
import { levelsOf } from '../src/meta/night.ts';
import { SAVE_VERSION, emptyProfile, heldByHand, heldFor, read, recordNight, reliefHolds, type Profile } from '../src/meta/profile.ts';
import { Run, plainBearer } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Recorder, hashSim, logOf } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { autoRun, cal, events, parkZombie, ticks } from './helpers.ts';


/** a sim opened in a role, on a fresh sheet — what `Run.ledger` hands over */
const as = (role: RoleKind, seed = 1, board = 0): Sim => new Sim(seed, cal(board), { lives: 3, score: 0, shield: 3, role });

/** a ball a hair above the shield's top plane, `past` beyond its right end
 *  AFTER a tick of the given paddle motion, falling straight down — the
 *  shape of a ball about to be lost off the edge */
function pastTheEdge(sim: Sim, past: number, vx = 0): void {
  const p = sim.paddle;
  const b = sim.attachedBall() ?? sim.balls[0];
  b.alive = true; b.attached = false;
  b.x = b.px = p.x + p.w / 2 + vx * sim.dt + past;
  b.y = b.py = p.y + p.h / 2 + b.r + 0.05;
  b.vx = 0; b.vy = -10;
  sim.phase = 'playing';
}

const RIGHT: SimInput = { move: 1, target: NaN, launch: false };
const LEFT: SimInput = { move: -1, target: NaN, launch: false };
const STILL: SimInput = { move: 0, target: NaN, launch: false };

describe('the role table', () => {
  it('every role has a hook of five words or fewer and a line of at most two sentences', () => {
    for (const [id, role] of Object.entries(CONFIG.roles)) {
      expect(role.hook.split(' ').length, `${id}.hook`).toBeLessThanOrEqual(5);
      expect(role.hook.length, `${id}.hook`).toBeGreaterThan(0);
      expect(role.line.split(/[.!?] /).length, `${id}.line`).toBeLessThanOrEqual(2);
    }
  });

  it('the Sentry is the role the game shipped with, and a bare sim plays it: no verb, no price', () => {
    const s = CONFIG.roles.sentry;
    expect(s.verb ?? s.ability ?? s.mods).toBeUndefined();
    expect(ROLE_KINDS[0]).toBe('sentry');
  });

  it('every role is well formed: its verb said on its page, its garment on bones that exist, nicknames no row wears', () => {
    const rowNames = [...Object.values(CONFIG.balls), ...Object.values(CONFIG.paddles)].map((r) => r.name.replace(/^The /, ''));
    for (const id of ROLE_KINDS) {
      const role = CONFIG.roles[id];
      expect(role.ability !== undefined, `${id}: says its verb, and only a verb`).toBe(role.verb !== undefined);
      expect(role.nicknames.length, `${id}: nicknames to draw`).toBeGreaterThanOrEqual(4);
      for (const n of role.nicknames) expect(rowNames, `${id}: "${n}" is a row's word`).not.toContain(n);
      for (const gear of role.garment.gear) expect(B[gear.bone], `${id}: gear on "${gear.bone}"`).toBeDefined();
      for (const bone of Object.keys(role.garment.morph ?? {})) expect(B[bone], `${id}: morph of "${bone}"`).toBeDefined();
      expect(role.palettes.length, `${id}: palettes to draw`).toBeGreaterThan(1);
      expect(role.kinds.length, `${id}: someone may take it`).toBeGreaterThan(0);
    }
    expect(ROLE_KINDS.map(verbOf)).toEqual([null, 'dive', 'relief', 'bash', 'scout']);
  });

  it('a verb played off the board is still paid for on it, where the levels can measure it', () => {
    for (const id of ROLE_KINDS) {
      const v = verbOf(id);
      if (v && VERBS[v].home === 'map') expect(CONFIG.roles[id].mods, `${id}: a price on the board`).toBeDefined();
    }
  });

  it('a robot is always the Relief, and the Relief always a robot; every kind has a role', () => {
    expect(CONFIG.roles.relief.kinds).toEqual(['robot']);
    for (const id of ROLE_KINDS) if (id !== 'relief') expect(CONFIG.roles[id].kinds, id).not.toContain('robot');
    for (const kind of KINDS) expect(ROLE_KINDS.some((id) => CONFIG.roles[id].kinds.includes(kind)), kind).toBe(true);
  });

  it('the ledger carries the role, and the sim copies its verb without naming anyone', () => {
    const k = as('keeper');
    const d = CONFIG.roles.keeper.verb as Extract<RoleVerb, { kind: 'dive' }>;
    expect(k.role).toBe('keeper');
    expect(k.survivor.reach).toBe(d.reach);
    expect(k.survivor.speed).toBe(d.speed);
    expect(k.survivor.downTicks).toBe(Math.round(d.down * CONFIG.sim.hz));
    expect(k.survivor.bashTicks).toBe(0);
    const b = as('brawler');
    const bash = CONFIG.roles.brawler.verb as Extract<RoleVerb, { kind: 'bash' }>;
    expect(b.survivor.bashTicks).toBe(Math.round(bash.every * CONFIG.sim.hz));
    expect(b.survivor.bashForce).toBe(bash.force);
    expect(b.survivor.reach).toBe(0);
    // a verb played off the sim leaves it a Sentry's
    for (const role of ['sentry', 'relief', 'scout'] as const) {
      const s = as(role);
      expect(s.survivor.reach + s.survivor.bashTicks, role).toBe(0);
    }
    const bare = new Sim(1, cal(0));
    expect(bare.role).toBe('sentry');
    expect(bare.survivor.reach).toBe(0);
  });
});

describe('the dive', () => {
  it('saves a ball going past the edge when the shield is moving hard toward it', () => {
    const sim = as('keeper');
    pastTheEdge(sim, 0.3, CONFIG.paddle.keySpeed);
    const b = sim.balls.find((x) => x.alive)!;
    sim.step(RIGHT);
    expect(events(sim, 'dive')).toBe(1);
    expect(events(sim, 'paddle')).toBe(1); // it is a catch, by the offset rule
    expect(b.vy).toBeGreaterThan(0);
    expect(sim.diveUntil).toBe(sim.tick - 1 + sim.survivor.downTicks);
    expect(sim.stats.dives).toBe(1);
  });

  it('never fires with the shield still, moving away, or too far short', () => {
    const reach = (CONFIG.roles.keeper.verb as Extract<RoleVerb, { kind: 'dive' }>).reach;
    for (const [input, past, why] of [[STILL, 0.3, 'still'], [LEFT, 0.3, 'moving away'], [RIGHT, reach + 0.2, 'beyond reach']] as const) {
      const sim = as('keeper');
      pastTheEdge(sim, past, input.move * CONFIG.paddle.keySpeed);
      const b = sim.balls.find((x) => x.alive)!;
      sim.step(input);
      expect(events(sim, 'dive'), why).toBe(0);
      expect(b.vy, why).toBeLessThan(0);
      expect(sim.diveUntil).toBe(-1);
    }
  });

  it('is the Keeper\'s alone: the same ball past the Sentry is lost', () => {
    const sim = as('sentry');
    pastTheEdge(sim, 0.3, CONFIG.paddle.keySpeed);
    const b = sim.balls.find((x) => x.alive)!;
    sim.step(RIGHT);
    expect(events(sim, 'dive')).toBe(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('costs the shield: frozen and open for `down`, then solid again', () => {
    const sim = as('keeper');
    pastTheEdge(sim, 0.3, CONFIG.paddle.keySpeed);
    sim.step(RIGHT);
    expect(events(sim, 'dive')).toBe(1);
    const p = sim.paddle;
    const x = p.x;
    // frozen: a hard drag the other way moves nothing
    sim.step({ move: 0, target: 1, launch: false });
    expect(p.x).toBe(x);
    // open: a body standing INSIDE the box is not pushed out
    const z = parkZombie(sim.zombies[0], 'walker', p.x, p.y);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    for (let i = 1; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    sim.step(STILL);
    expect(z.x).toBe(p.x);
    expect(z.y).toBe(p.y);
    // …until the bearer is up
    while (sim.tick < sim.diveUntil) sim.step(STILL);
    sim.step(STILL);
    expect(Math.abs(z.x - p.x) > 1e-6 || Math.abs(z.y - p.y) > 1e-6).toBe(true);
    // and the shield moves again
    sim.step({ move: 0, target: 1, launch: false });
    expect(p.x).toBeLessThan(x);
  });

  it.each(['keeper', 'brawler'] as const)('is replay state: a %s board replays hash for hash', (role) => {
    const seed = 99;
    const ledger = { lives: 3, score: 0, shield: 3, role };
    const live = new Sim(seed, cal(1), ledger);
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const N = ticks(40);
    for (let t = 0; t < N; t++) {
      autopilot(live, input);
      rec.record(live.tick, input);
      live.step(input);
    }
    // `replay` opens a bare sim, which is the Sentry: the row has to be on
    // the ledger to come back, which is what `rebuild` does with a board
    // log — so the replay here is by hand, onto the same ledger
    const again = new Sim(seed, cal(1), ledger);
    const inp: SimInput = { move: 0, target: NaN, launch: false };
    const player = rec.frames;
    let k = 0;
    for (let t = 0; t < N; t++) {
      while (k + 1 < player.length && player[k + 1].tick <= again.tick) k++;
      const f = player[k];
      inp.move = f && f.tick <= again.tick ? f.move : 0;
      inp.target = f && f.tick <= again.tick ? f.target : NaN;
      inp.launch = f && f.tick === again.tick ? f.launch : false;
      again.step(inp);
    }
    expect(hashSim(again)).toBe(hashSim(live));
  });

  it('the reference player clears the calibration boards as the Keeper', () => {
    for (const board of [0, 1, 2]) {
      for (const seed of [1, 7]) {
        const sim = as('keeper', seed, board);
        autoRun(sim, 240, (s) => s.phase === 'cleared' || s.phase === 'over');
        expect(sim.phase, `board ${board} seed ${seed}`).toBe('cleared');
      }
    }
  });
});

// ── the Relief ────────────────────────────────────────────────────────────

/** a board that was cleared without costing anything, with something to
 *  bank — so what the run keeps of it is the whole question */
const clearedSim = (role: RoleKind = 'relief'): Sim => ({
  phase: 'cleared', lives: 3, score: 400, shield: 2, stars: 3, tick: 600, ballKind: 'standard', paddleKind: 'cordon', role,
  stats: { kills: 5, killsBy: { walker: 5, runner: 0, brute: 0 }, hits: 9, breaches: 0, ballsLost: 0, livesLost: 0, drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0, dives: 0 },
} as unknown as Sim);

describe('the Relief', () => {
  it('holds a level at a difficulty cleared by hand, and no other', () => {
    // the unit is the level, the thing that repeats
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('relief') });
    const p: Profile = { ...emptyProfile(), held: {} };
    expect(reliefHolds(p, run)).toBe(false);
    const withIt: Profile = { ...p, held: { [run.place]: { [run.tier]: 1 << run.node.id } } };
    expect(reliefHolds(withIt, run)).toBe(true);
    const other: Profile = { ...p, held: { [run.place]: { [run.tier]: 1 << (run.node.id + 1) } } };
    expect(reliefHolds(other, run)).toBe(false);
    // …and the same level on Medium is not a board you have held
    const harder: Profile = { ...p, held: { [run.place]: { medium: 1 << run.node.id } } };
    expect(reliefHolds(harder, run)).toBe(false);
    // and the rule is the Relief's: the Sentry with the same record holds nothing
    const sentry = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('sentry') });
    expect(reliefHolds(withIt, sentry)).toBe(false);
    expect(heldByHand(withIt, sentry, sentry.node)).toBe(true);
  });

  it('a board it held banks nothing; a board the thumb held marks the watch stood', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('relief') });
    run.watch = 'relief';
    run.finish(clearedSim());
    expect(run.score).toBe(0);
    expect(run.totals.boards).toBe(0);
    expect(run.totals.kills).toBe(0);
    expect(run.totals.byBall.standard.boards).toBe(0);
    expect(run.owed).toBeNull();
    expect(run.held).toBe(0);
    expect(run.settled).toBe(true);
    // what it can lose is real: lives and pips come back as the sim left them
    expect(run.shield).toBe(2);
    expect(run.path).toHaveLength(1);

    const hand = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('relief') });
    hand.watch = 'hand';
    hand.finish(clearedSim());
    expect(hand.score).toBe(400);
    expect(hand.totals.boards).toBe(1);
    // one number, because a night is one place at one difficulty: the bit is
    // the node's own id
    expect(hand.held).toBe(1 << hand.node.id);
    // …and a board cleared tonight by hand is one it may hold tonight
    expect(heldByHand(emptyProfile(), hand, hand.node)).toBe(true);
  });

  it('a board it held that was lost is still a board lost', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('relief') });
    run.watch = 'relief';
    run.finish({ ...clearedSim(), phase: 'over', lives: 0 } as unknown as Sim);
    expect(run.outcome).toBe('overrun');
    expect(run.lives).toBe(0);
  });

  it('the night folds the watches stood into the profile, under the place and the difficulty walked', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('sentry') });
    run.watch = 'hand';
    run.finish(clearedSim('sentry'));
    run.leave();
    const { profile } = recordNight(emptyProfile(), run);
    expect(profile.held[run.place]?.[run.tier]).toBe(1 << run.node.id);
    // the Relief's page counts them against how many levels the place has —
    // more than a night walks, since a fork is two of them
    const row = heldFor(profile, run.place).find((h) => h.tier === run.tier)!;
    expect(row.at).toBe(1);
    expect(row.of).toBe(levelsOf(run.place));
    // …and a watch stood on Easy says nothing about the same level on Medium
    expect(heldFor(profile, run.place).find((h) => h.tier === 'medium')!.at).toBe(0);
  });

  it('the save carries the watches stood, and salvages them place by place, tier by tier', () => {
    const p = read({ v: SAVE_VERSION, held: { street: { easy: 5 }, nowhere: { easy: 1 }, park: 'x' } });
    expect(p.held).toEqual({ street: { easy: 5 } });
    expect(read({ v: SAVE_VERSION, held: 'garbage' }).held).toEqual({});
    expect(read({ v: SAVE_VERSION, held: { street: { easy: -1 } } }).held).toEqual({});
    // a v1 save kept its watches by hour band, which names no level, so the
    // migration drops them and the Relief re-earns them a level at a time
    expect(read({ v: 1, held: { street: 5 } }).held).toEqual({});
    // …and a v2 one by node id against campaigns since reshaped, so every id
    // in an old mask names a different level: dropped the same way
    expect(read({ v: 2, held: { street: { easy: 0x3ff } } }).held).toEqual({});
    // and a night left for now keeps them
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('relief') });
    run.watch = 'hand';
    run.finish(clearedSim());
    const back = Run.restore(JSON.parse(JSON.stringify(run.save())));
    expect(back).not.toBeNull();
    expect(back!.run.held).toBe(run.held);
    // a save from before the field stood no watches, not a refusal
    const old = JSON.parse(JSON.stringify(run.save()));
    delete old.held;
    expect(Run.restore(old)!.run.held).toBe(0);
    // a poisoned one is refused whole
    expect(Run.restore({ ...JSON.parse(JSON.stringify(run.save())), held: { street: 5 } })).toBeNull();
  });

  it('a board log carries the role, so a rebuilt board dives like the one that was left', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('keeper') });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    const back = Run.restore(JSON.parse(JSON.stringify(run.save(logOf(sim, run.ledger(), [])))));
    expect(back?.board?.ledger.role).toBe('keeper');
    const older = JSON.parse(JSON.stringify(run.save(logOf(sim, run.ledger(), []))));
    delete older.board.ledger.role;
    expect(Run.restore(older)?.board?.ledger.role).toBe('sentry');
  });
});

// ── the Brawler ───────────────────────────────────────────────────────────

/** one body leaning on the shield — parked inside the box, so the tick's
 *  block pushes it out and it is in contact — and nobody else on the board */
function lean(sim: Sim): ReturnType<typeof parkZombie> {
  const p = sim.paddle;
  const z = parkZombie(sim.zombies[0], 'walker', p.x, p.y);
  sim.zombieCount = Math.max(sim.zombieCount, 1);
  for (let i = 1; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
  sim.phase = 'playing';
  return z;
}

describe('the bash', () => {
  const bash = CONFIG.roles.brawler.verb as Extract<RoleVerb, { kind: 'bash' }>;

  it('shoves whatever leans on the shield back up the lane, staggered, and hurts nothing', () => {
    const sim = as('brawler');
    const z = lean(sim);
    const hp = z.hp;
    sim.step(STILL);
    expect(events(sim, 'bash')).toBe(1);
    expect(sim.stats.bashes).toBe(1);
    expect(z.ky).toBeGreaterThan(0);
    expect(z.staggerUntil).toBeGreaterThanOrEqual(sim.tick);
    expect(z.hp).toBe(hp);
    expect(sim.bashAt).toBe(sim.tick - 1 + sim.survivor.bashTicks);
  });

  it('waits `every` before the next, then shoves again', () => {
    const sim = as('brawler');
    lean(sim);
    sim.step(STILL);
    const ready = sim.bashAt;
    while (sim.tick < ready) { lean(sim); sim.step(STILL); expect(events(sim, 'bash'), `tick ${sim.tick}`).toBe(0); }
    lean(sim);
    sim.step(STILL);
    expect(events(sim, 'bash')).toBe(1);
    expect(sim.stats.bashes).toBe(2);
    expect(sim.survivor.bashTicks).toBe(Math.round(bash.every * CONFIG.sim.hz));
  });

  it('is the Brawler\'s alone: the Sentry holds the same body, unshoved', () => {
    const sim = as('sentry');
    const z = lean(sim);
    sim.step(STILL);
    expect(events(sim, 'bash')).toBe(0);
    expect(z.ky).toBe(0);
  });

  it('costs the shield its pace: the role\'s price folds where a trait\'s does', () => {
    const brawler = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('brawler') });
    const sentry = new Run({ place: 'street', tier: 'easy', seed: 5, bearer: plainBearer('sentry') });
    const pace = CONFIG.roles.brawler.mods!.pace!;
    expect(pace).toBeLessThan(1);
    expect(brawler.mods().pace).toBe(pace);
    expect(sentry.mods().pace).toBe(1);
    const a = new Sim(1, cal(0), brawler.ledger());
    const b = new Sim(1, cal(0), sentry.ledger());
    expect(a.paddle.top).toBeCloseTo(b.paddle.top * pace, 9);
  });

  it('the reference player clears the calibration boards as the Brawler', () => {
    for (const board of [0, 1, 2]) {
      for (const seed of [1, 7]) {
        const sim = new Sim(seed, cal(board), new Run({ place: 'street', tier: 'easy', seed, bearer: plainBearer('brawler') }).ledger());
        autoRun(sim, 240, (s) => s.phase === 'cleared' || s.phase === 'over');
        expect(sim.phase, `board ${board} seed ${seed}`).toBe('cleared');
      }
    }
  });
});

// ── the Scout ─────────────────────────────────────────────────────────────

describe('the Scout', () => {
  it('what a road says ahead is what it pays, cleared by hand', () => {
    const mine: BallKind[] = ['frost', 'ember'];
    const seen = { find: 0, cache: 0, wares: 0, stranger: 0, nobody: 0 };
    for (let seed = 1; seed <= 24; seed++) {
      for (const place of ['street', 'park'] as const) {
        // every find already owned but one, so both a find and a cache turn up
        const owned: string[] = seed % 2 ? [] : [...Object.keys(CONFIG.paddles), ...Object.keys(CONFIG.balls)];
        const run = new Run({ place, tier: 'easy', seed, bearer: plainBearer('scout'), strangers: seed * 7919 });
        run.finish(clearedSim('scout'));
        while (run.node.roads.length) {
          // either road at a fork, by the seed, so both are walked
          const next = run.night.nodes[run.node.roads[(seed >> 1) % run.node.roads.length]];
          const ahead = run.ahead(next, owned, mine);
          run.go(next);
          run.finish(clearedSim('scout'));
          if (ahead.find) { expect(run.find(owned)).toBe(ahead.find); seen.find++; }
          if (ahead.cache) { expect(run.cache(mine)).toEqual(ahead.cache); seen.cache++; }
          if (ahead.wares) { expect(run.wares(mine)).toEqual(ahead.wares); seen.wares++; }
          if (next.type === 'shelter') {
            expect(run.stranger, `${place} ${seed} node ${next.id}`).toBe(ahead.stranger);
            seen[ahead.stranger === null ? 'nobody' : 'stranger']++;
          } else expect(ahead.stranger).toBeNull();
        }
      }
    }
    for (const [what, n] of Object.entries(seen)) expect(n, what).toBeGreaterThan(0);
  });

  it('is never the day\'s: a siege has no map', () => {
    expect(VERBS.scout.siege).toBe(false);
  });
});
