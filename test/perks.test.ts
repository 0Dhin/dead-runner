// The draft's mechanism (plan §8 P5). What has to hold is the claim in
// `CONFIG.perks`: a perk is a row that writes five floats, and the sim
// applies them without ever learning a perk's name.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Run } from '../src/meta/run.ts';
import { noBalls } from '../src/meta/profile.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun, cal, parkZombie, placeBall, stepN, ticks } from './helpers.ts';

const noPerks = (): Run => new Run({ place: 'street', tier: 'easy', seed: 4242 });

describe('perks and the draft', () => {
  it('a draft offers three, all distinct, none already held', () => {
    const run = noPerks();
    const three = run.draft();
    expect(three).toHaveLength(CONFIG.night.draft);
    expect(new Set(three).size).toBe(three.length);
    for (const id of three) expect(CONFIG.perks[id]).toBeDefined();

    run.owed = 'perk';
    run.keep(three[0]);
    expect(run.draft()).not.toContain(three[0]);
  });

  it('…and the same draft comes back if you leave the screen', () => {
    expect(noPerks().draft()).toEqual(noPerks().draft());
    // a different node is a different draft, or every board offers the same three
    const a = noPerks();
    const b = noPerks();
    b.node = b.night.nodes[3];
    expect(a.draft()).not.toEqual(b.draft());
  });

  it('nothing held is the bag the game was tuned at', () => {
    expect(noPerks().mods()).toEqual({
      paddle: 1, shield: CONFIG.breach.shield, blast: 0, pierce: 0, drops: 1, knock: 1,
      // a ball's own verb, as written (2026-09-24)
      burn: 1, chill: 1, arc: 0, pull: 1, charge: 1, vs: 1,
      // …and the shield's, for the marks
      contact: 1, charges: 0, paddleGain: 1,
    });
  });

  it('each field combines by its own rule', () => {
    const run = noPerks();
    run.owed = 'perk';
    run.keep('brace');   // paddle ×1.2
    run.owed = 'perk';
    run.keep('outrider'); // paddle ×1.1, and 20 scrap once
    expect(run.mods().paddle).toBeCloseTo(1.32, 6); // widths MULTIPLY
    expect(run.scrap).toBe(20);

    run.owed = 'perk';
    run.keep('plate');
    expect(run.mods().shield).toBe(4); // pips take the BEST, never sum

    run.owed = 'perk';
    run.keep('primed');
    expect(run.mods().blast).toBe(1); // charges ADD

    run.owed = 'perk';
    run.keep('heft');    // knock ×1.35
    run.owed = 'perk';
    run.keep('juggernaut'); // knock ×2
    expect(run.mods().knock).toBeCloseTo(2.7, 6); // shoves MULTIPLY
  });

  it('a knock perk multiplies the BALL ROW’s shove, not a constant', () => {
    const run = noPerks();
    run.owed = 'perk';
    run.keep('heft');
    const bare = new Sim(1, cal(0));
    const sim = new Sim(1, cal(0), run.ledger());
    expect(sim.ball.knock).toBeCloseTo(bare.ball.knock * 1.35, 6);
  });

  it('every row names a tier and a slot, and the tiers have weight', () => {
    for (const [id, def] of Object.entries(CONFIG.perks)) {
      expect(CONFIG.night.tierWeight[def.tier], `${id} has a weighted tier`).toBeGreaterThan(0);
      expect(['shield', 'ball', 'night'], `${id} has a footprint`).toContain(def.slot);
    }
    // commons must carry the draft: rarity is a promise about odds, and a
    // pool with fewer commons than prized rows breaks it
    const byTier = (t: string): number => Object.values(CONFIG.perks).filter((d) => d.tier === t).length;
    expect(byTier('common')).toBeGreaterThanOrEqual(byTier('scarce'));
    expect(byTier('scarce')).toBeGreaterThanOrEqual(byTier('prized'));
  });

  it('the draft deals commons more often than prized, over many nights', () => {
    // deterministic, not statistical hand-waving: a fixed span of seeds is a
    // fixed set of drafts, and the tier weights say commons must lead
    const seen: Record<string, number> = { common: 0, scarce: 0, prized: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      for (const id of new Run({ place: 'street', tier: 'easy', seed }).draft()) seen[CONFIG.perks[id].tier]++;
    }
    expect(seen.common).toBeGreaterThan(seen.scarce);
    expect(seen.scarce).toBeGreaterThan(seen.prized);
  });

  it('a once-paid perk pays once and is not in the bag', () => {
    const run = noPerks();
    const lives = run.lives;
    run.owed = 'perk';
    run.keep('stitched');
    expect(run.lives).toBe(lives + 1);
    expect(run.mods()).toEqual(noPerks().mods());
  });

  it('the sim applies the bag and cannot name what did it', () => {
    const run = noPerks();
    run.owed = 'perk';
    run.keep('brace');
    run.owed = 'perk';
    run.keep('plate');
    run.owed = 'perk';
    run.keep('primed');
    run.owed = 'perk';
    run.keep('lance');
    run.owed = 'perk';
    run.keep('scavenger');

    const bare = new Sim(1, cal(0));
    const sim = new Sim(1, cal(0), run.ledger());
    expect(sim.paddle.w).toBeCloseTo(bare.paddle.w * 1.2, 6);
    expect(sim.maxShield).toBe(4);
    expect(sim.mods.blast).toBe(1);
    expect(sim.dropChance).toBeCloseTo(bare.dropChance * 1.5, 6);
    // …and Lance is ARMED, not running: it opens at the first body the ball
    // touches, because the horde is still walking in when a board opens
    expect(sim.piercing()).toBe(false);
    expect(sim.mods.pierceArmed).toBe(ticks(6));
  });

  it('Lance survives the walk-in and opens on the body that spends it', () => {
    const run = noPerks();
    run.owed = 'perk';
    run.keep('lance');
    const sim = new Sim(1, cal(0), run.ledger());

    // the whole of the bug: first contact on a calibration board is 8 to 15
    // seconds after it opens, and the window used to start at the opening —
    // so six seconds of pierce had always expired before a hit was possible
    stepN(sim, ticks(15));
    expect(sim.mods.pierceArmed).toBe(ticks(6));
    expect(sim.piercing()).toBe(false);

    // …and it is still all there for the first body
    const z = parkZombie(sim.zombies[0], 'walker', 4.5, 8, 99);
    placeBall(sim, 4.5, 8 - z.r - CONFIG.ball.r - 0.02, 0, 6);
    const openedAt = sim.tick;
    stepN(sim, 1);
    expect(sim.stats.hits).toBe(1);
    expect(sim.piercing()).toBe(true);
    expect(sim.mods.pierceArmed).toBe(0);
    expect(sim.mods.pierceUntil).toBe(openedAt + ticks(6));
    // the body that opened the window is the first one it pays for: the ball
    // went THROUGH rather than bouncing off it
    expect(sim.balls.find((b) => b.alive)!.vy).toBeGreaterThan(0);
  });

  it('a fourth pip is a pip: the breach refills to it', () => {
    const run = noPerks();
    run.owed = 'perk';
    run.keep('plate');
    const sim = new Sim(1, cal(0), run.ledger());
    expect(sim.shield).toBe(3); // carried in, not conjured
    sim.shield = 0;
    // walk a body over the line by hand
    const z = sim.zombies[0];
    z.pending = false;
    z.alive = true;
    z.y = CONFIG.breach.y - 0.01;
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.shield).toBe(4);
  });

  it('a carried drop falls at the opening, and is spent by that board', () => {
    const run = noPerks();
    run.carryDrop('blast');
    const sim = new Sim(1, cal(0), run.ledger());
    expect(sim.drops.filter((d) => d.alive).map((d) => d.kind)).toEqual(['blast']);
    // it enters over the paddle, so doing nothing at all catches it — which
    // is the point: what a find earned should not have to be chased
    stepN(sim, ticks(2));
    expect(sim.mods.blast).toBeGreaterThan(0);

    run.finish(sim);
    expect(run.carry).toBeNull();
    expect(new Sim(1, cal(0), run.ledger()).drops.some((d) => d.alive)).toBe(false);
  });

  it('a perked night still reaches dawn', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 7 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    for (;;) {
      autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      run.finish(sim);
      if (run.done) break;
      if (run.owed === 'perk') run.keep(run.draft()[0]);
      run.go();
      sim.startBoard(run.board(), run.ledger());
    }
    expect(run.outcome).toBe('dawn');
    expect(run.perks.length).toBeGreaterThan(0);
  });
});

describe('a perk for one ball (2026-09-24)', () => {
  it('is dealt only while the pack holds that ball, and a pack perk only while there is a pack', () => {
    const bare = new Run({ place: 'street', tier: 'easy', seed: 5 });
    const ballPerks = Object.entries(CONFIG.perks).filter(([, d]) => d.ball).map(([id]) => id);
    expect(ballPerks.length).toBeGreaterThan(0);
    // every draft of a night with nothing packed, over many nodes, deals none
    for (const n of bare.night.nodes) {
      bare.node = n;
      for (const id of bare.draft()) {
        expect(CONFIG.perks[id].ball, id).toBeUndefined();
        expect(CONFIG.perks[id].once?.pack, id).toBeUndefined();
      }
    }
    const packed = new Run({ place: 'street', tier: 'easy', seed: 5, pack: { ...noBalls(), wildfire: 2 } });
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const r = new Run({ place: 'street', tier: 'easy', seed, pack: { ...noBalls(), wildfire: 2 } });
      for (const n of r.night.nodes) { r.node = n; for (const id of r.draft()) seen.add(id); }
    }
    expect(seen.has('kindling')).toBe(true);
    expect(seen.has('deepFreeze')).toBe(false);
    expect(packed.carried.wildfire).toBe(2);
  });

  it('works on its own ball and does nothing on another', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, ball: 'wildfire', pack: { ...noBalls(), wildfire: 2 } });
    run.perks.push('kindling');
    const on = new Sim(run.seed, run.board(), run.ledger());
    expect(on.ball.burnTicks).toBe(Math.round(CONFIG.balls.wildfire.burn!.seconds * 1.5 * CONFIG.sim.hz));
    const off = new Sim(run.seed, run.board(), { ...run.ledger(), ball: 'standard' });
    expect(off.ball.burnTicks).toBe(0);
  });

  it('Pack rat is one more of every ball the pack still holds', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, pack: { ...noBalls(), frost: 1, arc: 2 } });
    run.owed = 'perk';
    run.keep('packRat');
    expect(run.carried.frost).toBe(2);
    expect(run.carried.arc).toBe(3);
    expect(run.carried.ember).toBe(0);
  });
});
