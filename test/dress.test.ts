// The set is presentation, but two rules in it are the game's: nothing the
// dresser stands up may be where the ball flies or where the horde walks,
// and the barricade the ball bounces off must actually be there — flush to
// the lane, both sides, the whole way up. `render/set/dress.ts` imports no
// three so this can hold it to both here, headless, for every board.

import { describe, expect, it } from 'vitest';
import { CONFIG, type DressRule } from '../src/config.ts';
import { GLOW_FIRE, FLICKERS, boxBounds, createDressing, dress, throwShadows } from '../src/render/set/dress.ts';
import { type Shadow, casters, createCasters, shadowAt } from '../src/render/set/light.ts';
import { INDICATOR, PROPS } from '../src/render/set/props.ts';

const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
/** how many real lamps a scene's rules ask for */
const asked = (rules: readonly DressRule[]): number =>
  rules.reduce((n, r) => n + (r.rule === 'repeat' ? (r.lights?.length ?? 0) : r.rule === 'place' && r.light ? 1 : 0), 0);
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
/** the ball's shadow disc sits at 0.007; a flat marking must stay under it */
const FLAT = 0.007;

describe('the set', () => {
  for (const enc of CONFIG.run.calibration) {
    const d = createDressing();
    dress(CONFIG.scenes[enc.scene], enc.seed, d);

    it(`${enc.name}: nothing stands in the lane, over the ball, or in the horde's way`, () => {
      const bad: string[] = [];
      for (let i = 0; i < d.n; i++) {
        const { ex, ey, top, bottom } = boxBounds(d, i);
        const overLane = d.x[i] + ex > 1e-4 && d.x[i] - ex < W - 1e-4;
        if (!overLane) continue;
        const where = `box ${i} ${d.sx[i].toFixed(2)}×${d.sy[i].toFixed(2)}×${d.sz[i].toFixed(2)} at (${d.x[i].toFixed(2)}, ${d.y[i].toFixed(2)}) h ${bottom.toFixed(2)}..${top.toFixed(2)}`;
        // in the lane, a flat thing is a marking and may lie anywhere
        if (top <= FLAT) continue;
        // on the apron — below where the ball is lost and where a body
        // leaves — the cordon's checkpoint may stand: nothing plays there
        if (d.y[i] + ey < Math.min(CONFIG.ball.loseY, CONFIG.breach.y) - 0.3) continue;
        // in the ball's box nothing else is allowed at all …
        if (d.y[i] - ey < H && d.y[i] + ey > CONFIG.ball.loseY) bad.push(`${where}: stands in the ball's box`);
        // … past where any body can appear the street may END (the junction
        // the far end runs into stands across the lane) …
        else if (d.y[i] - ey > H + CONFIG.spawn.at + CONFIG.spawn.jitter + 0.5) continue;
        // … and in the corridor only above the tallest head, with room
        else if (bottom < TALLEST + 0.6) bad.push(`${where}: in the horde's corridor`);
      }
      expect(bad).toEqual([]);
    });

    it(`${enc.name}: the barricade is flush to the lane and continuous on both sides`, () => {
      // every standing box whose inner face is within a hand of the line
      for (const right of [false, true]) {
        const spans: [number, number][] = [];
        for (let i = 0; i < d.n; i++) {
          const { ex, ey, top } = boxBounds(d, i);
          if (top < 0.4) continue;
          const inner = right ? d.x[i] - ex - W : -(d.x[i] + ex);
          if (inner < 0.15) spans.push([d.y[i] - ey, d.y[i] + ey]);
        }
        spans.sort((a, b) => a[0] - b[0]);
        // walk the ball's box: no gap wider than a ball may open in the wall
        let reach = -1;
        const gaps: string[] = [];
        for (const [a, b] of spans) {
          if (a > reach + 2 * CONFIG.ball.r && reach > -1 && a < H) gaps.push(`${reach.toFixed(2)}..${a.toFixed(2)}`);
          reach = Math.max(reach, b);
        }
        expect(gaps, `${right ? 'right' : 'left'} side gaps`).toEqual([]);
        expect(reach).toBeGreaterThan(H + 1);
      }
    });
  }

  describe('the shadows everything throws', () => {
    const SH = CONFIG.set.shadow;
    const scene = CONFIG.scenes.street;
    const d = createDressing();
    dress(scene, 101, d);
    const c = createCasters();
    casters(d, FLICKERS, c);
    const out: Shadow = { dx: 0, dy: 0, len: 0, alpha: 0 };
    /** the lamps full on — a sprite shadow is a lamp's, so this is the hour */
    const ON = 1;

    it('reads exactly the lamps that were granted a real light', () => {
      expect(c.n).toBe(asked(scene.dress));
      expect(c.n).toBeLessThanOrEqual(CONFIG.pools.lights);
    });

    it('stays inside its bounds wherever a body stands', () => {
      const h = CONFIG.zombies.walker.height;
      for (let x = 0.2; x < W; x += 0.35) {
        for (let y = 0; y < H; y += 0.6) {
          shadowAt(c, x, y, h, ON, out);
          expect(out.len, `len at ${x},${y}`).toBeGreaterThanOrEqual(SH.minLength - 1e-6);
          expect(out.len, `len at ${x},${y}`).toBeLessThanOrEqual(SH.maxLength + 1e-6);
          expect(out.alpha).toBeGreaterThan(0);
          expect(out.alpha).toBeLessThanOrEqual(SH.opacity + 1e-6);
          expect(Math.hypot(out.dx, out.dy), `direction at ${x},${y}`).toBeCloseTo(1, 5);
          expect(Number.isFinite(out.len)).toBe(true);
        }
      }
    });

    it('throws away from the lamp a body is standing at', () => {
      // beside a lamp: the shadow points from the lamp through the body
      const lx = c.x[0];
      const ly = c.y[0];
      shadowAt(c, lx + 1.2, ly, 1.6, ON, out);
      expect(out.dx).toBeGreaterThan(0.5);
    });

    it('goes out with the lamps, because it IS the lamps\' shadow', () => {
      // THE BUG THIS PINS. The key got a real depth map, so a sprite is the
      // lamps' shadow and nothing else — but for one commit its darkness was
      // the sum of the lamps' PROXIMITY, which has nothing to do with whether
      // any of them is switched on. Every body on a daylight board therefore
      // drew two shadows: the real one from the map, and a sprite thrown by
      // lamps that had been off since dawn.
      //
      // `SkyDef.lamps` runs 1 at night to 0 by morning, and that is the gain.
      shadowAt(c, c.x[0] + 1.5, c.y[0], 1.6, 1, out);
      const lit = out.alpha;
      expect(lit).toBeGreaterThan(0);
      shadowAt(c, c.x[0] + 1.5, c.y[0], 1.6, 0.5, out);
      expect(out.alpha).toBeCloseTo(lit * 0.5, 10);
      shadowAt(c, c.x[0] + 1.5, c.y[0], 1.6, 0, out);
      expect(out.alpha, 'nothing to draw by day').toBe(0);
    });

    it('never asks a sprite to carry the key', () => {
      // The key is not in `set/light.ts` at all — no direction, no stretch,
      // no weight — and this is the structural claim, not a tuning one: one
      // light, one shadow system. The key's is `render.keyShadow`.
      expect('kx' in c, 'the casters carry no key direction').toBe(false);
      expect('kStretch' in c, 'nor its stretch').toBe(false);
      expect('keyWeight' in SH, 'nor a weight for it').toBe(false);
    });

    it('is a stub between lamps and a spear beside one', () => {
      // The pulls are SUMMED, not winner-takes-all, which is what stops a
      // shadow snapping from side to side as a body walks between two lamps:
      // they cancel, and `m / total` shortens what is left.
      let fx = 0;
      let fy = 0;
      let best = 0;
      for (let x = 0.5; x < W; x += 0.5) {
        for (let y = 0; y < H; y += 0.5) {
          let near = Infinity;
          for (let i = 0; i < c.n; i++) near = Math.min(near, Math.hypot(x - c.x[i], y - c.y[i]));
          if (near > best) { best = near; fx = x; fy = y; }
        }
      }
      expect(best).toBeGreaterThan(1.5 * SH.lampFalloff);
      shadowAt(c, fx, fy, 1.6, ON, out);
      // out of the lamps' reach it is FAINT — little is pulling — and still
      // long, because a body far from a lamp is lit at a shallow angle and
      // that is what a shallow angle does
      expect(out.alpha, 'faint, because little is pulling').toBeLessThan(SH.opacity * 0.9);
      expect(out.len).toBeGreaterThan(SH.minLength);
      // and beside one it is dark
      shadowAt(c, c.x[0] + 1.2, c.y[0], 1.6, ON, out);
      expect(out.alpha).toBeGreaterThan(SH.opacity * 0.9);
    });

    it('lets a taller thing throw a longer one, at every light', () => {
      // The limit used to be one flat `maxLength` and it was reached at every
      // low-sun hour, so a runner, a walker and a brute all threw the same
      // 4.6 units and the one thing a cast shadow says in a top-down game —
      // how big the thing is — was thrown away. See `set.shadow.maxPerHeight`.
      const at = (h: number): number => {
        shadowAt(c, c.x[0] + 2.2, c.y[0], h, ON, out);
        return out.len;
      };
      const runner = at(CONFIG.zombies.runner.height);
      const walker = at(CONFIG.zombies.walker.height);
      const brute = at(CONFIG.zombies.brute.height);
      expect(walker).toBeGreaterThan(runner);
      expect(brute).toBeGreaterThan(walker);
      // …and none of the three is up against the ceiling, which is what
      // collapsed them onto each other before
      expect(brute).toBeLessThan(SH.maxLength - 1e-6);
    });

    it('bakes one for every prop that stands, and none for a marking', () => {
      // the shadows are the first `stand.n` decals and the stains the rest;
      // a board with props must have more than the stains alone
      expect(d.stand.n).toBeGreaterThan(20);
      expect(d.dn).toBe(d.stand.n + scene.stains.count + (scene.stains.tracks > 0 ? 4 : 0));
      const flat = new Set(Object.entries(PROPS).filter(([, v]) => v.flat).map(([k]) => k));
      expect(flat.size).toBeGreaterThan(0); // there ARE markings, and they got none
    });

    it('re-throws a prop\'s sprite when the LAMPS dim, and never touches a stain', () => {
      // The trigger moved. It used to be the key: the sprites were the only
      // shadow in the game, so the hour swinging the sun re-threw every one.
      // Now the key has a depth map and a sprite is the lamps' shadow, so
      // what a prop has to follow is the lamps going out at dawn — same code
      // path, correct event (`set.shadow.rethrow`).
      const e = createDressing();
      dress(scene, 101, e);
      // the dresser bakes at full, so this is the night street
      const night = { angle: Array.from(e.dangle), x: Array.from(e.dx), a: Array.from(e.da) };
      expect(Math.max(...night.a.slice(0, e.stand.n))).toBeGreaterThan(0);

      // morning: the lamps are off, and every prop shadow goes with them
      throwShadows(e, 0);
      for (let k = 0; k < e.stand.n; k++) {
        expect(e.da[k], `prop ${k} keeps no shadow by day`).toBe(0);
      }
      // …and the STAINS are not shadows and never move or fade: they are the
      // dirt on the road, and they are the decals past `stand.n`
      for (let k = e.stand.n; k < e.dn; k++) {
        expect(e.dx[k]).toBe(night.x[k]);
        expect(e.da[k]).toBe(night.a[k]);
      }
      // thrown back for the night, it is the same street again
      throwShadows(e, 1);
      expect(Array.from(e.dangle)).toEqual(night.angle);
      expect(Array.from(e.da)).toEqual(night.a);
    });
  });

  it('is the same street for the same seed, and a different one for another', () => {
    const scene = CONFIG.scenes.street;
    const a = createDressing();
    const b = createDressing();
    dress(scene, 101, a);
    dress(scene, 101, b);
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
    expect(Array.from(a.color)).toEqual(Array.from(b.color));
    expect(a.gn).toBe(b.gn);
    dress(scene, 202, b);
    expect(a.n).toBeGreaterThan(0);
    expect(Array.from(a.x)).not.toEqual(Array.from(b.x));
  });

  it('hands out exactly the real lights it has, and links each lamp to its lens', () => {
    const d = createDressing();
    dress(CONFIG.scenes.street, 101, d);
    const granted = new Set<number>();
    let lensed = 0;
    for (let g = 0; g < d.gn; g++) {
      if (d.glight[g] >= 0) granted.add(d.glight[g]);
      // a lamp has a lens to dim along with its pool; a fire off the end of
      // the street has no fitting at all, and says so with −1
      if (d.glens[g] < 0) continue;
      lensed++;
      expect(d.glens[g]).toBeLessThan(d.nLit);
      expect(d.glensColor[g]).toBeGreaterThan(0);
    }
    expect(granted.size).toBe(asked(CONFIG.scenes.street.dress));
    expect(granted.size).toBeLessThanOrEqual(CONFIG.pools.lights);
    expect(lensed).toBeGreaterThanOrEqual(granted.size);
  });

  it('the backlight is light you see, not light that lights', () => {
    const scene = CONFIG.scenes.street;
    const b = scene.backlight;
    expect(b, 'the street has one').not.toBeNull();
    const d = createDressing();
    dress(scene, 101, d);
    let found = 0;
    for (let g = 0; g < d.gn; g++) {
      if (d.gmode[g] !== GLOW_FIRE) continue;
      found++;
      // no real light and no lens, so it neither lights a body nor casts
      expect(d.glight[g]).toBe(-1);
      expect(d.glens[g]).toBe(-1);
      // and it burns past the top of what the camera can see
      expect(d.gy[g]).toBeGreaterThan(CONFIG.arena.h + CONFIG.render.lead);
    }
    expect(found).toBe(1);
  });

  it('flat props stay under the ball shadow, and line pieces have a span', () => {
    for (const [kind, def] of Object.entries(PROPS)) {
      if (def.flat) for (const b of def.boxes) expect(b.at[1] + b.size[1] / 2, `${kind} box top`).toBeLessThanOrEqual(FLAT);
    }
    for (const rule of CONFIG.scenes.street.dress) {
      if (rule.rule === 'line') for (const k of rule.kinds) expect(PROPS[k].span, `${k} span`).toBeGreaterThan(0);
    }
  });

  // A scene that overruns a pool throws, so the suite would already be red —
  // this is the earlier warning: room left to dress the next place with.
  it('every board fits its pools with room to spare', () => {
    for (const enc of CONFIG.run.calibration) {
      const d = createDressing();
      dress(CONFIG.scenes[enc.scene], enc.seed, d);
      const room = (used: number, cap: number, what: string): void => {
        expect(used, `${enc.name} ${what}: ${used}/${cap}`).toBeLessThan(cap * 0.9);
        expect(used, `${enc.name} ${what} is empty`).toBeGreaterThan(0);
      };
      room(d.n - d.nLit - d.nRound, CONFIG.pools.props, 'prop boxes');
      room(d.nLit, CONFIG.pools.lit, 'lit boxes');
      room(d.dn, CONFIG.pools.decals, 'decals');
      room(d.gn, CONFIG.pools.practicals, 'light pools');
    }
  });
});

describe('the pieces that answer the ball (2026-09-22)', () => {
  it('the lane\'s line is recorded piece by piece, by side, covering the lane', () => {
    for (const place of ['street', 'park', 'illuminati'] as const) {
      const d = createDressing();
      dress(CONFIG.scenes[place], 7, d);
      const P = d.pieces;
      expect(P.n, place).toBeGreaterThan(0);
      for (let k = 0; k < P.n; k++) {
        expect(P.from[k]).toBeLessThan(P.to[k]);
        expect(P.to[k]).toBeLessThanOrEqual(d.n);
      }
      // wherever the ball can meet a side wall, the set can say what it met
      for (const side of [0, 1]) {
        let covered = 0;
        let asked = 0;
        for (let y = 1; y < H - 1; y += 0.5) {
          asked++;
          for (let k = 0; k < P.n; k++) if (P.side[k] === side && Math.abs(P.y[k] - y) <= P.span[k] / 2 + 0.05) { covered++; break; }
        }
        expect(covered / asked, `${place}, side ${side}`).toBeGreaterThan(0.9);
      }
    }
  });

  it('a board\'s hazards are recorded as the pieces they are', () => {
    const wreck = CONFIG.board.layouts.find((l) => l.name === 'wreck')!;
    const d = createDressing();
    dress(CONFIG.scenes.street, 3, d, { blocks: wreck.blocks, bars: [{ x0: 0, x1: 3.6, y: 14 }] });
    const P = d.pieces;
    const car = [...Array(P.n).keys()].filter((k) => P.hz[k] >= 0 && P.kind[k] === 'car');
    expect(car).toHaveLength(1);
    expect(P.hz[car[0]]).toBe(wreck.blocks!.findIndex((b) => b.prop === 'car'));
    // a bar is its jerseys, every one carrying the bar's index after the blocks
    const bar = [...Array(P.n).keys()].filter((k) => P.hz[k] === wreck.blocks!.length);
    expect(bar.length).toBeGreaterThan(0);
    for (const k of bar) expect(P.kind[k]).toBe('jersey');
  });

  it('every row that answers can: a reach where it needs one, debris that exists, indicators on every car', () => {
    for (const [kind, def] of Object.entries(PROPS)) {
      const R = def.react;
      if (!R) continue;
      if (R.on !== 'hit') expect(R.reach ?? 0, kind).toBeGreaterThan(0);
      if (R.throws) expect(CONFIG.vfx.debris[R.throws.row], kind).toBeDefined();
      if (R.shake) { expect(R.shake.decay, kind).toBeGreaterThan(0); expect(R.shake.tip, kind).toBeLessThan(0.2); }
      expect(R.rest, kind).toBeGreaterThanOrEqual(0);
      if (R.blink) {
        expect(R.blink.corners.length, kind).toBeGreaterThan(0);
        expect(def.boxes.some((b) => typeof b.color === 'object' && b.color.lit === INDICATOR), `${kind} has indicators to blink`).toBe(true);
      }
    }
    for (const k of ['car', 'police', 'van'] as const) expect(PROPS[k].react?.blink, k).toBeDefined();
  });
});
