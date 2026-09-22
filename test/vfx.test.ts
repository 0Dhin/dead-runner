import { describe, expect, it } from 'vitest';
import { CONFIG, type PuffDef } from '../src/config.ts';

// THE PARTICLE TABLE (`CONFIG.vfx`, 2026-09-20). A puff is a row the sprite
// pool reads blind (`render/vfx.ts`), so the bounds a row has to keep are
// held here rather than discovered as a blank quad in a still: a cell it
// names has to exist in the atlas, a life has to be positive, an erosion
// window has to lie inside its life, a ramp has to be three colours. The
// walk finds every puff wherever the table nests it, so a new effect is a
// row and nothing else.

const A = CONFIG.vfx.atlas;
const CELLS = A.cols * A.rows;

function puffs(node: unknown, path: string, out: [string, PuffDef][]): void {
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if (typeof o.pool === 'string' && Array.isArray(o.cells)) { out.push([path, o as unknown as PuffDef]); return; }
  for (const [k, v] of Object.entries(o)) puffs(v, `${path}.${k}`, out);
}

const ROWS: [string, PuffDef][] = [];
puffs(CONFIG.vfx, 'vfx', ROWS);

describe('the particle table', () => {
  it('has puffs to hold', () => {
    expect(ROWS.length).toBeGreaterThan(10);
  });

  it.each(ROWS)('%s keeps the bounds the pool relies on', (_path, p) => {
    expect(['energy', 'matter']).toContain(p.pool);
    expect(p.cells.length).toBeGreaterThan(0);
    for (const c of p.cells) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThan(CELLS); expect(Number.isInteger(c)).toBe(true); }
    expect(p.life[0]).toBeGreaterThan(0);
    expect(p.life[1]).toBeGreaterThanOrEqual(p.life[0]);
    expect(p.size[0]).toBeGreaterThan(0);
    expect(p.size[1]).toBeGreaterThanOrEqual(p.size[0]);
    // a sprite two units across is a screen-filling quad on a phone: fill
    // is the one thing this system costs, and the blast's core is the
    // biggest thing it draws
    expect(p.size[1] * Math.max(1, p.grow)).toBeLessThanOrEqual(3.2);
    expect(p.grow).toBeGreaterThan(0);
    expect(p.speed[0]).toBeGreaterThanOrEqual(0);
    expect(p.speed[1]).toBeGreaterThanOrEqual(p.speed[0]);
    expect(p.drag).toBeGreaterThanOrEqual(0);
    expect(p.ramp).toHaveLength(3);
    for (const c of p.ramp) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(0xffffff); }
    for (const a of p.alpha) { expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThanOrEqual(1); }
    expect(p.fadeIn).toBeGreaterThanOrEqual(0);
    expect(p.fadeIn).toBeLessThan(1);
    expect(p.erode[0]).toBeGreaterThanOrEqual(0);
    expect(p.erode[1]).toBeLessThanOrEqual(1);
    expect(p.erode[1]).toBeGreaterThanOrEqual(p.erode[0]);
    expect(p.stretch).toBeGreaterThanOrEqual(0);
    expect(p.pop).toBeGreaterThanOrEqual(0);
    expect(p.pop).toBeLessThan(1);
    expect(p.jitter).toBeGreaterThanOrEqual(0);
    expect(p.lift).toBeGreaterThanOrEqual(0);
  });

  it('the atlas names cells inside itself, and the lick has four', () => {
    for (const v of Object.values(A)) {
      if (typeof v === 'number' && v !== A.cell && v !== A.cols && v !== A.rows) expect(v).toBeLessThan(CELLS);
    }
    expect(A.flame).toHaveLength(4);
    for (const c of A.flame) expect(c).toBeLessThan(CELLS);
  });

  it('the pools and the tones are sane', () => {
    const P = CONFIG.vfx.pools;
    for (const n of [P.energy, P.matter, P.marks, P.sigils]) { expect(n).toBeGreaterThan(0); expect(Number.isInteger(n)).toBe(true); }
    // …and the ground's moving lights: a loop on every ground pixel, so it
    // is a small whole number, and the steps are steps
    const G = CONFIG.render.groundLight;
    expect(Number.isInteger(G.max)).toBe(true);
    expect(G.max).toBeGreaterThanOrEqual(CONFIG.ball.maxBalls + 1);
    expect(G.max).toBeLessThanOrEqual(16);
    expect(Number.isInteger(G.bands) && G.bands >= 0).toBe(true);
    expect(G.hard).toBeGreaterThanOrEqual(0);
    expect(G.hard).toBeLessThanOrEqual(1);
    for (const t of Object.values(CONFIG.vfx.tones)) {
      expect(t.bands).toBeGreaterThanOrEqual(2);
      expect(t.shade).toBeGreaterThan(0);
      expect(t.shade).toBeLessThanOrEqual(1);
      expect(t.lift).toBeGreaterThanOrEqual(0);
      expect(t.lift).toBeLessThanOrEqual(1);
    }
    expect(CONFIG.vfx.aspect).toBeGreaterThanOrEqual(1);
    expect(CONFIG.vfx.maxPerCall).toBeGreaterThan(0);
  });

  it('every ball row that trails weather names a family the table has', () => {
    // a wake is a key of the table itself, so a row cannot name weather
    // nobody wrote (six families since 2026-09-21: fire, frost, arc, void,
    // comet, rift), and every family a row trails says how densely
    for (const row of Object.values(CONFIG.balls)) {
      if (row.wake) {
        const family = (CONFIG.vfx as Record<string, unknown>)[row.wake] as { wake?: { rest: number } } | undefined;
        expect(family, `vfx.${row.wake}`).toBeDefined();
        expect(family!.wake, `vfx.${row.wake}.wake`).toBeDefined();
        expect(family!.wake!.rest).toBeGreaterThanOrEqual(0);
      }
      if (row.flicker !== undefined) expect(row.flicker).toBeGreaterThanOrEqual(0);
    }
  });
});
