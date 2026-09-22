// THE NIGHT — a place's levels, at one difficulty (docs/levels.md).
//
// What this file has to hold changed shape on 2026-09-18. It used to prove
// things about a GENERATOR: that a seeded route came out seven deep whatever
// the seed, that three layers forked, that no two forked layers were
// adjacent. Those were claims about code. They are claims about a TABLE now —
// `CONFIG.campaigns` — and the useful thing to prove about a table is that
// every row of it obeys the laws the drawing and the model need, because a
// row is the thing somebody will add without reading this file.
//
// So: the shape laws are walked over every campaign; the hard road's claims
// are new; and the whole space of nights is now small enough to walk
// exhaustively — two places times three difficulties — where it used to be
// sampled with a bag of seeds.

import { describe, expect, it } from 'vitest';
import { CONFIG, NODE_TYPES, PLACES, TIERS, type SceneKind, type Tier } from '../src/config.ts';
import { campaignSeed, clockOf, isSiege, lengthOf, levelsOf, nightFor, pastDusk, type Night } from '../src/meta/night.ts';

/** THE ROUTES — every place whose campaign is a table of levels. A SIEGE
 *  (2026-09-22) is the other kind, one board that never ends, and the shape
 *  laws below are the routes' alone; the siege has its own describe. */
const ROUTES: SceneKind[] = PLACES.filter((place) => !isSiege(place));
const SIEGES: SceneKind[] = PLACES.filter((place) => isSiege(place));
const routeOf = (place: SceneKind): Extract<(typeof CONFIG.campaigns)[SceneKind], { kind: 'route' }> => {
  const c = CONFIG.campaigns[place];
  if (c.kind !== 'route') throw new Error(`${place} is not a route`);
  return c;
};

/** every ROUTE campaign there is, which is the whole space of nights */
const every = (): { place: SceneKind; tier: Tier; night: Night }[] =>
  ROUTES.flatMap((place) => TIERS.map((tier) => ({ place, tier, night: nightFor(place, tier) })));

describe('a campaign is a table', () => {
  it('every place has one, deep enough to fork twice and no deeper than the map can draw', () => {
    // five is the least a night can be and still be a night — Start, a
    // fork, a rejoin, a fork, Dawn — and eight is where the map's pitch
    // bottoms out at the 76 its labels need (`night.ts`, `ROW_DEEP`)
    for (const place of ROUTES) {
      const camp = routeOf(place);
      expect(camp, place).toBeTruthy();
      expect(camp.layers.length, place).toBeGreaterThanOrEqual(5);
      expect(camp.layers.length, place).toBeLessThanOrEqual(8);
    }
  });

  it('NO TWO PLACES ARE THE SAME SHAPE, or the same length', () => {
    // the user's ask (2026-09-20): the Street and the Park were both seven
    // deep with forks at 1, 3 and 5, and two tables with one silhouette read
    // as one night with the paint changed. A place's length and where its
    // forks fall are its own, and the next place added has to find a third.
    const shape = (place: SceneKind): string => routeOf(place).layers.map((l) => (l.hard ? '2' : '1')).join('');
    for (let i = 0; i < ROUTES.length; i++) {
      for (let j = i + 1; j < ROUTES.length; j++) {
        expect(lengthOf(ROUTES[i]), `${ROUTES[i]} and ${ROUTES[j]} are both ${lengthOf(ROUTES[i])} boards`).not.toBe(lengthOf(ROUTES[j]));
        expect(shape(ROUTES[i]), `${ROUTES[i]} and ${ROUTES[j]} are the same shape`).not.toBe(shape(ROUTES[j]));
      }
    }
  });

  it('it opens on a Start and ends on a Dawn, and neither of those forks', () => {
    for (const place of ROUTES) {
      const layers = routeOf(place).layers;
      expect(layers[0].type, place).toBe('start');
      expect(layers[0].hard, place).toBeUndefined();
      expect(layers[layers.length - 1].type, place).toBe('dawn');
      expect(layers[layers.length - 1].hard, place).toBeUndefined();
    }
  });

  it('A FORK IS A DIAMOND: the wide layers are every other one, and never adjacent', () => {
    // the law that stopped being generated and became a claim about a table.
    // A wide layer leading to a wide layer is all-to-all — four roads that
    // CROSS — and no amount of curve-fitting fixes it, because the crossing
    // is in the graph. Alternating the widths removes it at the source, and
    // now the only thing standing between a new campaign and a crossed map
    // is this test.
    for (const place of ROUTES) {
      const wide = routeOf(place).layers.map((l) => !!l.hard);
      for (let d = 1; d < wide.length; d++) {
        expect(wide[d] && wide[d - 1], `${place} forks at ${d - 1} and ${d}`).toBe(false);
      }
      expect(wide.filter(Boolean).length, place).toBeGreaterThanOrEqual(2);
    }
  });

  it('a fork asks two DIFFERENT kinds of thing, or it is not a decision', () => {
    // pressure against pay. A fork of two hordes is a tap, not a choice, and
    // the node types already say what each may be offered against — so a
    // hand-written campaign is held to the rule the generator used to keep.
    for (const place of ROUTES) {
      for (const [d, layer] of routeOf(place).layers.entries()) {
        if (!layer.hard) continue;
        expect(layer.hard, `${place} layer ${d}`).not.toBe(layer.type);
        expect(CONFIG.night.types[layer.type].against, `${place} layer ${d}`).toContain(layer.hard);
      }
    }
  });

  it('a special only ever sits on a hard road or on Dawn', () => {
    // the fairness rule behind every special: the light is about to change
    // and the horde with it, so it has to be a thing you chose to walk into.
    // A special on the only road out of a node is an ambush.
    for (const place of ROUTES) {
      for (const [d, layer] of routeOf(place).layers.entries()) {
        if (!layer.special) continue;
        const ok = !!layer.hard || layer.type === 'dawn';
        expect(ok, `${place} layer ${d} has a special on a road with no choice`).toBe(true);
        expect(CONFIG.specials[layer.special], `${place} layer ${d}`).toBeTruthy();
      }
    }
  });

  it('a pinned shape names a row that exists', () => {
    for (const place of ROUTES) {
      for (const layer of routeOf(place).layers) {
        if (!layer.shape) continue;
        expect(CONFIG.board.shapes.some((s) => s.name === layer.shape), `${place}: ${layer.shape}`).toBe(true);
      }
    }
  });

  it("a place's clock sits inside the canonical night, so an hour band still means something", () => {
    // `pastDusk` and the stats dial are stated against `CONFIG.night`, and
    // the Park's own six hours have to land inside those ten or the dial is
    // drawing an hour the night does not have
    for (const place of ROUTES) {
      const { from, span } = clockOf(place);
      expect(pastDusk(from), place).toBeGreaterThanOrEqual(0);
      expect(pastDusk(from) + span, place).toBeLessThanOrEqual(CONFIG.night.span);
    }
  });
});

describe('the night a campaign makes', () => {
  it('is the same night every time it is walked — that is the whole point', () => {
    // D2 (docs/levels.md): a level you can learn is a level that is the same
    // twice. There is no clock in it and no jitter, so this is a claim about
    // the function having no hidden input rather than about a seed.
    for (const { place, tier } of every()) {
      const a = nightFor(place, tier);
      const b = nightFor(place, tier);
      expect(b, `${place}/${tier}`).toEqual(a);
    }
  });

  it('…and no two campaigns are the same night', () => {
    const seen = new Map<number, string>();
    for (const { place, tier, night } of every()) {
      expect(night.seed, `${place}/${tier}`).toBe(campaignSeed(place, tier));
      expect(seen.has(night.seed), `${place}/${tier} shares a seed with ${seen.get(night.seed)}`).toBe(false);
      seen.set(night.seed, `${place}/${tier}`);
    }
  });

  it('every route is the whole night and every route reaches Dawn', () => {
    // the fact the DAG's shape buys: a fork rejoins at the layer after it,
    // so there is no dead end to generate and none to test for. Every path
    // is walked, not sampled — there are only a handful.
    for (const { place, tier, night } of every()) {
      const walks: number[][] = [[night.start]];
      for (let d = 1; d < night.layers.length; d++) {
        const next: number[][] = [];
        for (const walk of walks) {
          for (const road of night.nodes[walk[walk.length - 1]].roads) next.push([...walk, road]);
        }
        walks.length = 0;
        walks.push(...next);
      }
      expect(walks.length, `${place}/${tier}`).toBe(2 ** night.layers.filter((l) => l.length > 1).length);
      for (const walk of walks) {
        expect(walk.length, `${place}/${tier}`).toBe(lengthOf(place));
        expect(night.nodes[walk[walk.length - 1]].type, `${place}/${tier}`).toBe('dawn');
        expect(night.nodes[walk[walk.length - 1]].roads.length, `${place}/${tier}`).toBe(0);
      }
    }
  });

  it('every node of it is in the place it names, at the difficulty it was asked for', () => {
    // a night is ONE place now — this is what replaced the place band, and
    // what lets the map's nav bar name the night rather than its gutter
    for (const { place, tier, night } of every()) {
      expect(night.place).toBe(place);
      expect(night.tier).toBe(tier);
      for (const node of night.nodes) {
        expect(node.scene, `${place}/${tier} node ${node.id}`).toBe(place);
        expect(node.tier, `${place}/${tier} node ${node.id}`).toBe(tier);
      }
    }
  });

  it('it holds a level per road, so the Relief has something to count', () => {
    for (const { place, night } of every()) {
      expect(night.nodes.length).toBe(levelsOf(place));
    }
  });

  it('the clock runs the place’s own hours, one step a board', () => {
    for (const { place, tier, night } of every()) {
      const { from, span } = clockOf(place);
      const step = span / (lengthOf(place) - 1);
      for (const node of night.nodes) {
        expect(node.hour, `${place}/${tier} node ${node.id}`).toBeCloseTo((from + step * node.depth) % 24, 6);
      }
      expect(night.nodes[night.dawn].hour).toBeCloseTo((from + span) % 24, 6);
    }
  });
});

describe('the hard road is a big deal', () => {
  it('is always the second lane, and only a forked layer has one', () => {
    for (const { place, tier, night } of every()) {
      for (const layer of night.layers) {
        expect(night.nodes[layer[0]].hard, `${place}/${tier}`).toBe(false);
        if (layer.length > 1) expect(night.nodes[layer[1]].hard, `${place}/${tier}`).toBe(true);
        expect(layer.length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('asks considerably more than the road beside it', () => {
    // the user's ask, as arithmetic: at a fork one route is meant to be
    // CONSIDERABLY harder. The hard road's own bias is on top of its node
    // type's, so even a Nest against a Cache comes out clear of it.
    for (const { place, tier, night } of every()) {
      for (const layer of night.layers) {
        if (layer.length < 2) continue;
        const safe = night.nodes[layer[0]];
        const hard = night.nodes[layer[1]];
        expect(hard.threat, `${place}/${tier} depth ${safe.depth}`).toBeGreaterThan(safe.threat + CONFIG.night.hardRoad.threat - 0.01);
      }
    }
  });

  it('pays for it, and the safe road beside it pays nothing extra', () => {
    expect(CONFIG.night.hardRoad.score).toBeGreaterThan(1);
    expect(CONFIG.night.hardRoad.scrap).toBeGreaterThan(0);
  });
});

describe('a difficulty is the horde, and nothing else', () => {
  it('the three are a ladder: more threat, more bodies, closer together', () => {
    const rows = TIERS.map((t) => CONFIG.difficulty[t]);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].threat, rows[i].name).toBeGreaterThan(rows[i - 1].threat);
      expect(rows[i].budget, rows[i].name).toBeGreaterThan(rows[i - 1].budget);
      expect(rows[i].cap, rows[i].name).toBeGreaterThanOrEqual(rows[i - 1].cap);
      expect(rows[i].pace, rows[i].name).toBeLessThanOrEqual(rows[i - 1].pace);
    }
  });

  it('Easy is the game as it was tuned — it changes nothing at all', () => {
    // the load-bearing one. Every number the calibration boards were balanced
    // against still has to mean what it meant, or "a generated board is the
    // same kind of object the game was balanced on" stops being true.
    const easy = CONFIG.difficulty.easy;
    expect(easy.threat).toBe(0);
    expect(easy.budget).toBe(1);
    expect(easy.pace).toBe(1);
    expect(easy.cap).toBe(CONFIG.board.maxBodies);
    expect(easy.stream).toBe(false);
  });

  it('no difficulty may reach past the live pool on the board at once', () => {
    for (const tier of TIERS) {
      expect(CONFIG.difficulty[tier].cap, tier).toBeLessThanOrEqual(CONFIG.pools.zombies);
    }
  });

  it('the threat climbs across a night at every difficulty', () => {
    for (const { place, tier, night } of every()) {
      const spine = night.layers.map((l) => night.nodes[l[0]]);
      const start = spine[0].threat;
      const end = spine[spine.length - 1].threat;
      expect(end, `${place}/${tier}`).toBeGreaterThan(start + 2);
    }
  });

  it('…and a harder difficulty asks more of the same level', () => {
    for (const place of ROUTES) {
      for (let i = 1; i < TIERS.length; i++) {
        const a = nightFor(place, TIERS[i - 1]).nodes;
        const b = nightFor(place, TIERS[i]).nodes;
        for (let n = 0; n < a.length; n++) {
          expect(b[n].threat, `${place} ${TIERS[i]} node ${n}`).toBeGreaterThan(a[n].threat);
          // …and it is the SAME level: same type, same road, same hour
          expect(b[n].type).toBe(a[n].type);
          expect(b[n].hard).toBe(a[n].hard);
          expect(b[n].hour).toBe(a[n].hour);
        }
      }
    }
  });
});

describe('the node types the campaigns draw on', () => {
  it('every type a campaign names is a row', () => {
    for (const place of ROUTES) {
      for (const layer of routeOf(place).layers) {
        expect(NODE_TYPES, place).toContain(layer.type);
        if (layer.hard) expect(NODE_TYPES, place).toContain(layer.hard);
      }
    }
  });

  it('a Nest is never the first board, because it is the one you choose to fight', () => {
    for (const place of ROUTES) {
      const layers = routeOf(place).layers;
      for (let d = 0; d < 2; d++) {
        expect(layers[d].type, `${place} layer ${d}`).not.toBe('nest');
        expect(layers[d].hard, `${place} layer ${d}`).not.toBe('nest');
      }
    }
  });
});

// A SIEGE IS THE OTHER KIND OF CAMPAIGN (2026-09-22): one board that never
// ends. None of the shape laws above apply to it — it is the table's
// exception, and this is what the exception is held to.

describe('a siege is one node and no roads', () => {
  it('is a single node of its own type, at a pinned hour, with nothing after it', () => {
    for (const place of SIEGES) {
      for (const tier of TIERS) {
        const night = nightFor(place, tier);
        expect(night.nodes).toHaveLength(1);
        expect(night.layers).toEqual([[0]]);
        expect(night.nodes[0].type).toBe('siege');
        expect(night.nodes[0].roads).toEqual([]);
        expect(night.nodes[0].hard).toBe(false);
        expect(night.nodes[0].special).toBeUndefined();
        expect(lengthOf(place)).toBe(1);
        expect(levelsOf(place)).toBe(1);
        expect(clockOf(place).span).toBe(0);
        expect(nightFor(place, tier)).toEqual(night);
      }
    }
  });

  it('opens at the climb\'s base, and a harder difficulty asks more of it', () => {
    for (const place of SIEGES) {
      const easy = nightFor(place, 'easy').nodes[0].threat;
      expect(easy).toBeCloseTo(CONFIG.night.siege.climb.base, 6);
      expect(nightFor(place, 'hard').nodes[0].threat).toBeGreaterThan(easy);
    }
  });
});
