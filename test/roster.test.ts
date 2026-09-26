// The roster (docs/systems/survivors.md): what a night does to the people.
// The one who went out comes home with a wound a life lost, everyone else
// rests; a night that ends early leaves them on the road, holding out, then
// turned; a machine is scrapped and can be rebuilt; the Camp takes people in
// at the gate and off the road, one bunk each. `recordNight` is the one place
// any of it happens, so most of it is read there, off runs set by hand.

import { describe, expect, it } from 'vitest';
import { CONFIG, type RunMods } from '../src/config.ts';
import { Run, noMods, plainBearer } from '../src/meta/run.ts';
import type { Sim } from '../src/sim/sim.ts';
import { bearerOf, grown, person, type Person } from '../src/meta/people.ts';
import {
  SAVE_VERSION, buildBunks, bunkFree, bunksOf, bunksUsed, choose, dismiss, emptyProfile, fallenIn, newsOf, nextBunks, read, rebuild,
  recordNight, recruit, recruitPrice, recruitTaken, recruitsOn, reliefHolds, rename, mend, mendPrice, type Fallen, type Profile,
} from '../src/meta/profile.ts';
import { cal } from './helpers.ts';

const P = CONFIG.people;
const fresh = (seed = 1): Profile => ({ ...emptyProfile(seed), full: true });
const DAY = 20_700;

/** a night on the Street, by `who`, ended `how`: nothing played, the outcome
 *  and the losses set by hand, since `recordNight` reads only the run */
function night(who: Person | null, how: 'dawn' | 'overrun', o: { wounds?: number; stranger?: number; fallen?: Fallen | null; depth?: number } = {}): Run {
  const run = new Run({ place: 'street', tier: 'easy', seed: 3, ...(who ? { bearer: bearerOf(who) } : {}), ...(o.fallen ? { fallen: fallenIn({ ...fresh(), fallen: o.fallen }, 'street') } : {}) });
  if (o.depth) run.node = run.night.nodes[run.night.layers[o.depth][0]];
  run.outcome = how;
  run.wounds = o.wounds ?? 0;
  run.stranger = o.stranger ?? null;
  return run;
}

/** a board cleared without costing anything — the thumb's, unless `watch` says */
const cleared = (): Sim => ({
  phase: 'cleared', lives: 3, score: 400, shield: 3, stars: 3, tick: 600, ballKind: 'standard', paddleKind: 'cordon', role: 'sentry', waveOn: 0,
  stats: { kills: 5, killsBy: { walker: 5, runner: 0, brute: 0 }, hits: 9, breaches: 0, ballsLost: 0, livesLost: 0, drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0, dives: 0, fallen: 0 },
} as unknown as Sim);

/** someone left on the Street's first board */
const onTheRoad = (who: Person, nights: number): Fallen => ({ place: 'street', depth: 0, hour: 23, balls: { ...emptyProfile().stock, frost: 2 }, scrap: 40, paddle: 'cordon', who, nights });

describe('a new game', () => {
  it('begins with the crew, the first going out, each in bare hands, four bunks built', () => {
    const p = fresh();
    expect(p.roster.map((x) => x.role)).toEqual(P.start);
    expect(p.survivor).toBe(p.roster[0].id);
    for (const x of p.roster) expect(x.kit.paddle).toBe('hands');
    expect(bunksOf(p)).toBe(P.bunks[0]);
    expect(bunksUsed(p)).toBe(P.start.length);
    // …and another game is other people
    expect(fresh(2).roster.map((x) => x.name)).not.toEqual(p.roster.map((x) => x.name));
    expect(fresh(1)).toEqual(p);
  });
});

describe('a night banked', () => {
  it('adds to the record of whoever went out, with a wound a life lost, never past the cap', () => {
    const p = fresh();
    const who = p.roster[0];
    const out = recordNight(p, night(who, 'dawn', { wounds: 1 })).profile;
    const after = out.roster.find((x) => x.id === who.id)!;
    expect(after.record.nights).toBe(1);
    expect(after.record.dawns).toBe(1);
    expect(after.wounds).toBe(1);
    const worse = recordNight(out, night(after, 'dawn', { wounds: 5 })).profile;
    expect(worse.roster.find((x) => x.id === who.id)!.wounds).toBe(P.wounds);
  });

  it('rests everyone else: a wound healed a night, two for the quick to mend, none for a machine', () => {
    const base = fresh();
    const [a, b] = base.roster;
    const robot = { ...person(99, { kind: 'robot' }), wounds: 2 };
    const mender = { ...person(77, { kind: 'human', role: 'keeper' }), traits: ['mender' as const], wounds: 2 };
    const p: Profile = { ...base, roster: [a, { ...b, traits: ['broad'], wounds: 2 }, robot, mender] };
    const out = recordNight(p, night(a, 'dawn')).profile;
    const now = (id: string): Person => out.roster.find((x) => x.id === id)!;
    expect(now(b.id).wounds).toBe(1);
    expect(now(mender.id).wounds).toBe(0);
    expect(now(robot.id).wounds).toBe(2);
    // a siege is not a night on the road: nobody rests, nobody is hurt
    const siege = new Run({ place: 'illuminati', tier: 'easy', seed: 1, bearer: plainBearer('sentry') });
    siege.outcome = 'left';
    expect(recordNight(p, siege).profile.roster).toEqual(p.roster);
  });

  it('grows them into their rank: a trait at Veteran, and a nickname', () => {
    const p = fresh();
    const who = { ...p.roster[0], record: { ...p.roster[0].record, dawns: P.ranks[2].dawns - 1 } };
    const out = recordNight({ ...p, roster: [who, ...p.roster.slice(1)] }, night(who, 'dawn')).profile;
    const vet = out.roster[0];
    expect(vet.traits.length).toBe(P.ranks[2].traits);
    expect(vet.nickname).not.toBe('');
    const news = newsOf({ ...p, roster: [who, ...p.roster.slice(1)] }, out, night(who, 'dawn'));
    expect(news.rank?.name).toBe(P.ranks[2].name);
    expect(news.rank?.trait).toBe(CONFIG.traits[vet.traits[1]].name);
  });
});

describe('a night that ends early', () => {
  it('leaves whoever went out on the road, holding out, still in their bunk', () => {
    const p = fresh();
    const who = p.roster[0];
    const run = night(who, 'overrun', { wounds: 3 });
    const out = recordNight(p, run).profile;
    expect(out.roster.map((x) => x.id)).not.toContain(who.id);
    expect(out.fallen?.who?.id).toBe(who.id);
    expect(out.fallen?.nights).toBe(P.missing);
    expect(bunksUsed(out)).toBe(bunksUsed(p));
    // the one chosen next is someone still at the Camp
    expect(out.roster.some((x) => x.id === out.survivor)).toBe(true);
    const news = newsOf(p, out, run);
    expect(news.fell).toBe(true);
    expect(news.out?.id).toBe(who.id);
  });

  it('the hard to kill hold out a night longer', () => {
    const p = fresh();
    const who = { ...p.roster[0], traits: ['tough' as const] };
    const out = recordNight({ ...p, roster: [who, ...p.roster.slice(1)] }, night(who, 'overrun')).profile;
    expect(out.fallen?.nights).toBe(P.missing + 1);
  });

  it('a Camp left with nobody takes someone in, free', () => {
    const p = fresh();
    const alone: Profile = { ...p, roster: [p.roster[0]] };
    const out = recordNight(alone, night(p.roster[0], 'overrun')).profile;
    expect(out.roster).toHaveLength(1);
    expect(out.roster[0].id).not.toBe(p.roster[0].id);
    expect(out.scrap).toBe(alone.scrap + night(p.roster[0], 'overrun').takings().banked);
    expect(out.survivor).toBe(out.roster[0].id);
  });
});

describe('the one on the road', () => {
  it('is on their layer\'s board, but not a body on it while they hold out', () => {
    const p = fresh();
    const f = onTheRoad(p.roster[1], 2);
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pin: cal(0), fallen: fallenIn({ ...p, fallen: f }, 'street') });
    expect(run.fallenOn()).toBe(true);
    expect(run.board().waves).toHaveLength(cal(0).waves.length);
    // the Relief never holds it: bringing them home is the thumb's
    const relief = new Run({ place: 'street', tier: 'easy', seed: 3, bearer: plainBearer('relief'), fallen: fallenIn({ ...p, fallen: f }, 'street') });
    expect(reliefHolds({ ...p, fallen: f, held: { street: { easy: 0xff } } }, relief)).toBe(false);
  });

  it('comes home when their board is cleared by hand: wounded, with everything they carried', () => {
    const p = fresh();
    const who = p.roster[1];
    const f = onTheRoad(who, 2);
    const start: Profile = { ...p, roster: [p.roster[0], p.roster[2]], fallen: f, lost: ['cordon'], owned: ['cordon'] };
    const go = (): Run => {
      const run = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'hands', bearer: bearerOf(p.roster[0]), fallen: fallenIn(start, 'street') });
      run.finish(cleared());
      return run;
    };
    const run = go();
    expect(run.rescued).toBe(true);
    expect(run.recovered).toEqual({ balls: f.balls, scrap: 40, paddle: 'cordon' });
    // a bare-handed rescuer takes their shield up at once
    expect(run.paddleKind).toBe('cordon');
    run.outcome = 'dawn';
    const out = recordNight(start, run).profile;
    const home = out.roster.find((x) => x.id === who.id)!;
    expect(home.wounds).toBe(P.wounds);
    expect(out.stock.frost).toBe(2);
    expect(out.lost).not.toContain('cordon');
    expect(out.fallen).toBeNull();
    expect(newsOf(start, out, run).home?.id).toBe(who.id);
    // …whatever happens after: given up, they are home and the one who went
    // to get them is on the road in their place
    const left = go();
    left.leave();
    const after = recordNight(start, left).profile;
    expect(after.roster.map((x) => x.id)).toContain(who.id);
    expect(after.fallen?.who?.id).toBe(p.roster[0].id);
  });

  it('a board the Relief held brings nobody home', () => {
    const p = fresh();
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, fallen: fallenIn({ ...p, fallen: onTheRoad(p.roster[1], 2) }, 'street') });
    run.watch = 'relief';
    run.finish(cleared());
    expect(run.rescued).toBe(false);
  });

  it('holds out a night less each night that does not reach them, then turns', () => {
    const p = fresh();
    const who = p.roster[1];
    let q: Profile = { ...p, roster: [p.roster[0], p.roster[2]], fallen: onTheRoad(who, 2) };
    const elsewhere = (): Run => { const r = new Run({ place: 'park', tier: 'easy', seed: 3, bearer: bearerOf(q.roster[0]) }); r.outcome = 'dawn'; return r; };
    q = recordNight(q, elsewhere()).profile;
    expect(q.fallen?.nights).toBe(1);
    expect(bunksUsed(q)).toBe(3);
    const before = q;
    const run = elsewhere();
    q = recordNight(q, run).profile;
    expect(q.fallen?.nights).toBe(0);
    expect(newsOf(before, q, run).turned?.id).toBe(who.id);
    // turned, they are the fallen walker, and their bunk is free
    expect(fallenIn(q, 'street')?.turned).toBe(true);
    expect(bunksUsed(q)).toBe(2);
    const board = new Run({ place: 'street', tier: 'easy', seed: 3, pin: cal(0), fallen: fallenIn(q, 'street') }).board();
    expect(board.waves[board.waves.length - 1].fallen).toBe(true);
  });

  it('turned and put down, they are laid to rest; met and not, they are lost', () => {
    const p = fresh();
    const who = p.roster[1];
    const q: Profile = { ...p, roster: [p.roster[0], p.roster[2]], fallen: onTheRoad(who, 0) };
    const down = night(q.roster[0], 'dawn', { fallen: q.fallen });
    down.fallenMet = true;
    down.recovered = { balls: q.fallen!.balls, scrap: 40, paddle: 'cordon' };
    const rest = recordNight(q, down).profile;
    expect(rest.fallen).toBeNull();
    expect(rest.memorial.map((m) => [m.who.id, m.end])).toEqual([[who.id, 'rest']]);
    const through = night(q.roster[0], 'dawn', { fallen: q.fallen });
    through.fallenMet = true;
    const lost = recordNight(q, through).profile;
    expect(lost.memorial.map((m) => [m.who.id, m.end])).toEqual([[who.id, 'lost']]);
    expect(lost.stats.lost).toBe(2);
  });

  it('a machine is never turned: its nights run out and it is scrapped, its core kept', () => {
    const p = fresh();
    const unit = person(5, { kind: 'robot' });
    let q: Profile = { ...p, fallen: onTheRoad(unit, 1) };
    const r = new Run({ place: 'park', tier: 'easy', seed: 3, bearer: bearerOf(q.roster[0]) });
    r.outcome = 'dawn';
    q = recordNight(q, r).profile;
    expect(q.fallen).toBeNull();
    expect(q.memorial.at(-1)?.end).toBe('scrapped');
    // …and a save never holds one turned
    expect(read({ ...q, fallen: onTheRoad(unit, 0) }).fallen?.nights).toBe(1);
  });

  it('there is one on the road at a time: falling again loses the first for good', () => {
    const p = fresh();
    const first = p.roster[1];
    const q: Profile = { ...p, roster: [p.roster[0], p.roster[2]], fallen: onTheRoad(first, 2) };
    const out = recordNight(q, night(q.roster[0], 'overrun')).profile;
    expect(out.fallen?.who?.id).toBe(q.roster[0].id);
    expect(out.memorial.map((m) => [m.who.id, m.end])).toEqual([[first.id, 'lost']]);
  });

  it('a save names who is on the road, and how many nights they have left', () => {
    const p = fresh();
    const f = onTheRoad(p.roster[1], 2);
    const back = read(JSON.parse(JSON.stringify({ ...p, fallen: f })));
    expect(back.fallen).toEqual(f);
    expect(read(JSON.parse(JSON.stringify({ ...p, fallen: { ...f, nights: 99 } }))).fallen?.nights).toBeLessThanOrEqual(P.missing + 1);
  });
});

describe('the gate and the bunks', () => {
  it('three recruits a day, the same all day, each taken once, for their price, into a free bunk', () => {
    const p = { ...fresh(), scrap: 5000 };
    const day = recruitsOn(p, DAY);
    expect(day).toHaveLength(P.recruits);
    expect(recruitsOn(p, DAY)).toEqual(day);
    expect(recruitsOn(p, DAY + 1).map((x) => x.id)).not.toEqual(day.map((x) => x.id));
    for (const x of day) expect(p.roster.map((y) => y.name)).not.toContain(x.name);
    const took = recruit(p, DAY, 1);
    expect(took.roster.at(-1)?.id).toBe(day[1].id);
    expect(took.scrap).toBe(5000 - recruitPrice(day[1]));
    expect(recruitTaken(took, DAY, 1)).toBe(true);
    expect(recruit(took, DAY, 1)).toBe(took);
    // the rest of the gate is as it was
    expect(recruitsOn(took, DAY)[0]).toEqual(day[0]);
    // a full Camp takes nobody in
    const full = recruit(took, DAY, 0);
    expect(bunkFree(full)).toBe(false);
    expect(recruit(full, DAY, 2)).toBe(full);
    // …and too little scrap is no one either
    expect(recruit({ ...fresh(), scrap: 0 }, DAY, 0).roster).toHaveLength(P.start.length);
  });

  it('bunks are built a step at a time, for scrap, up to the top', () => {
    let p = { ...fresh(), scrap: 10_000 };
    for (let i = 1; i < P.bunks.length; i++) {
      expect(nextBunks(p)).toEqual({ to: P.bunks[i], price: P.bunkPrice[i] });
      p = buildBunks(p);
      expect(bunksOf(p)).toBe(P.bunks[i]);
    }
    expect(nextBunks(p)).toBeNull();
    expect(buildBunks(p)).toBe(p);
  });

  it('a stranger at a shelter comes home at dawn, if there is a bunk', () => {
    const p = fresh();
    const out = recordNight(p, night(p.roster[0], 'dawn', { stranger: 4242 })).profile;
    expect(out.roster.at(-1)?.joined).toBe('shelter');
    expect(newsOf(p, out, night(p.roster[0], 'dawn', { stranger: 4242 })).joined).toHaveLength(1);
    // not on a night that ends early, and not into a full Camp
    expect(recordNight(p, night(p.roster[0], 'overrun', { stranger: 4242 })).profile.roster.some((x) => x.joined === 'shelter')).toBe(false);
    const full = recordNight(out, night(out.roster[0], 'dawn', { stranger: 99 })).profile;
    expect(full.roster).toHaveLength(bunksOf(out));
  });

  it('a shelter cleared by hand may hold someone, the same someone for the same night', () => {
    const meets = (strangers: number): number | null => {
      const run = new Run({ place: 'street', tier: 'easy', seed: 3, strangers });
      const shelter = run.night.nodes.find((n) => n.type === 'shelter')!;
      run.node = shelter;
      run.finish(cleared());
      return run.stranger;
    };
    const seen = Array.from({ length: 60 }, (_, i) => meets(i + 1));
    const met = seen.filter((x) => x !== null).length;
    expect(met).toBeGreaterThan(60 * P.shelter * 0.5);
    expect(met).toBeLessThan(60 * P.shelter * 1.6);
    expect(meets(7)).toBe(meets(7));
    // a night told nothing of strangers meets none
    const run = new Run({ place: 'street', tier: 'easy', seed: 3 });
    run.node = run.night.nodes.find((n) => n.type === 'shelter')!;
    run.finish(cleared());
    expect(run.stranger).toBeNull();
  });
});

describe('what the Camp can do for them', () => {
  it('a name, a nickname, chosen to go out; sent away, but never the last', () => {
    const p = fresh();
    const [a, b] = p.roster;
    const named = rename(p, b.id, { name: '  Ada   Crane ', nickname: 'Flint' });
    expect(named.roster[1].name).toBe('Ada Crane');
    expect(named.roster[1].nickname).toBe('Flint');
    expect(rename(named, b.id, { name: '' }).roster[1].name).toBe('Ada Crane');
    expect(choose(p, b.id).survivor).toBe(b.id);
    expect(choose(p, 'nobody')).toBe(p);
    const gone = dismiss(p, a.id);
    expect(gone.roster.map((x) => x.id)).not.toContain(a.id);
    expect(gone.survivor).toBe(gone.roster[0].id);
    expect(gone.memorial).toEqual([]);
    const one = { ...p, roster: [a] };
    expect(dismiss(one, a.id)).toBe(one);
  });

  it('every wound can be mended at once for scrap, a machine\'s at its own price, all at once', () => {
    const unit = { ...person(5, { kind: 'robot' }), wounds: 2 };
    const hurt = { ...fresh().roster[0], wounds: 1 };
    const p = { ...fresh(), scrap: 1000, roster: [hurt, ...fresh().roster.slice(1), unit] };
    expect(mendPrice(unit)).toBe(2 * P.kinds.robot.mend);
    const fixed = mend(p, unit.id);
    expect(fixed.roster.at(-1)?.wounds).toBe(0);
    expect(fixed.scrap).toBe(1000 - 2 * P.kinds.robot.mend);
    expect(mend(p, hurt.id).roster[0].wounds).toBe(0);
    expect(mend(p, hurt.id).scrap).toBe(1000 - P.kinds.human.mend);
    // nobody whole pays, and nobody pays what they do not have
    expect(mendPrice(fresh().roster[1])).toBe(0);
    expect(mend({ ...p, scrap: 10 }, unit.id)).toEqual({ ...p, scrap: 10 });
  });

  it('a scrapped machine is rebuilt off its core: the same unit, its record and traits, nothing in its hands', () => {
    const unit = grown({ ...person(5, { kind: 'robot' }), record: { nights: 9, dawns: 6, boards: 40, kills: 300, best: 9000 }, kit: { paddle: 'ram', packKind: 'rucksack', pack: { ...emptyProfile().stock, frost: 2 }, ball: 'frost' } });
    const p: Profile = { ...fresh(), scrap: 1000, memorial: [{ who: unit, end: 'scrapped', place: 'street', hour: 1, night: 4 }] };
    const back = rebuild(p, 0);
    const again = back.roster.at(-1)!;
    expect(again.id).toBe(unit.id);
    expect(again.record).toEqual(unit.record);
    expect(again.traits).toEqual(unit.traits);
    expect(again.joined).toBe('rebuilt');
    expect(again.kit.paddle).toBe('hands');
    expect(back.memorial).toEqual([]);
    expect(back.scrap).toBe(1000 - P.rebuild);
    // a person laid to rest stays at rest
    const rest: Profile = { ...p, memorial: [{ who: p.roster[0], end: 'rest', place: 'street', hour: 1, night: 4 }] };
    expect(rebuild(rest, 0)).toBe(rest);
  });
});

describe('the traits on the board', () => {
  const bag = (traits: Person['traits'], hour?: number, place: 'street' | 'illuminati' = 'street'): RunMods => {
    const run = new Run({ place, tier: 'easy', seed: 3, bearer: { id: 'x', role: 'sentry', traits } });
    if (hour !== undefined) run.node = { ...run.node, hour };
    return run.mods();
  };

  it('fold into the bag the sim reads, as the perks do', () => {
    expect(bag(['broad']).paddle).toBeCloseTo(CONFIG.traits.broad.mods!.paddle!);
    expect(bag(['broad']).knock).toBeCloseTo(CONFIG.traits.broad.mods!.knock!);
    expect(bag(['sapper']).blast).toBe(1);
    // two traits on one dial multiply, as two perks do
    expect(bag(['scrounger', 'sapper']).drops).toBeCloseTo(CONFIG.traits.scrounger.mods!.drops! * CONFIG.traits.sapper.mods!.drops!);
    expect(bag([])).toEqual(noMods());
  });

  it('a trait of the hour turns at midnight', () => {
    const before = bag(['owl'], (CONFIG.night.from + 0.5) % 24);
    const after = bag(['owl'], (CONFIG.night.from + 4) % 24);
    expect(before.paddle).toBeCloseTo(CONFIG.traits.owl.hours!.before.paddle!);
    expect(after.paddle).toBeCloseTo(CONFIG.traits.owl.hours!.after.paddle!);
  });

  it('a siege is played with none: the day is the same contest for everyone', () => {
    expect(bag(['broad', 'sapper'], undefined, 'illuminati')).toEqual(noMods());
  });

  it('the lives a night opens with are the app\'s to say, a wound a life short', () => {
    expect(new Run({ place: 'street', tier: 'easy', seed: 3, lives: 1 }).lives).toBe(1);
    expect(new Run({ place: 'street', tier: 'easy', seed: 3, lives: 0 }).lives).toBe(1);
  });
});

describe('a save from before survivors were people (v5 → v6)', () => {
  const v5 = {
    v: 5, scrap: 50, dawns: 3, owned: ['keeper', 'net'], survivor: 'keeper',
    kits: { sentry: { paddle: 'cordon', packKind: 'satchel', pack: {} }, keeper: { paddle: 'net', packKind: 'satchel', pack: {} }, relief: { paddle: 'hands', packKind: 'satchel', pack: {} } },
    looks: ['sentryOlive', 'cordonBlack'],
    stats: { survivors: { sentry: { nights: 4, dawns: 2 }, keeper: { nights: 3, dawns: 1 }, relief: { nights: 1, dawns: 1 } } },
    fallen: { place: 'street', depth: 1, balls: { frost: 1 }, scrap: 10, survivor: 'sentry', paddle: 'cordon' },
  };

  it('is given the crew and, with a dawn, a machine: the first of each role with the row\'s kit and record', () => {
    const p = read(v5);
    expect(p.v).toBe(SAVE_VERSION);
    expect(p.roster.map((x) => x.role)).toEqual([...P.start, 'relief']);
    expect(p.roster.at(-1)?.kind).toBe('robot');
    const first = (role: string): Person => p.roster.find((x) => x.role === role)!;
    expect(first('sentry').kit.paddle).toBe('cordon');
    expect(first('sentry').record.nights).toBe(4);
    expect(first('keeper').kit.paddle).toBe('net');
    expect(first('keeper').record.dawns).toBe(1);
    // whoever was chosen is still the one going out
    expect(p.survivor).toBe(first('keeper').id);
    expect(p.stats.roles.sentry.nights).toBe(4);
    // …the same people on every read of the same save
    expect(read(v5).roster).toEqual(p.roster);
  });

  it('hands each outfit back as scrap, and leaves the fallen turned, with nobody inside', () => {
    const p = read(v5);
    expect(p.scrap).toBe(50 + CONFIG.wardrobe.outfitRefund);
    expect(p.looks).toEqual(['cordonBlack']);
    expect(p.fallen).toMatchObject({ place: 'street', depth: 1, who: null, nights: 0 });
    expect(fallenIn(p, 'street')?.turned).toBe(true);
  });

  it('a save with no dawn has no machine', () => {
    expect(read({ ...v5, dawns: 0 }).roster.map((x) => x.kind)).not.toContain('robot');
  });
});
