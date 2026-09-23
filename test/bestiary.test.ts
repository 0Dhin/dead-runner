// The bestiary lives on the row (`ZombieDef`, 2026-09-17): the horde's page
// reads a body's words and what works against it straight off `CONFIG.zombies`,
// so a row that is not complete is a page that is not — and a counter naming
// a row another table no longer has is a row the page would silently drop.

import { describe, expect, it } from 'vitest';
import { CONFIG, ZOMBIE_TYPES, type ZombieDef, type ZombieType } from '../src/config.ts';

const ZOMBIES = CONFIG.zombies as Record<ZombieType, ZombieDef>;

describe('every body is a complete row', () => {
  it('has its words', () => {
    for (const [id, def] of Object.entries(ZOMBIES)) {
      for (const k of ['name', 'role', 'line', 'tell', 'counter'] as const) {
        expect(typeof def[k], `${id}.${k}`).toBe('string');
        expect(def[k].length, `${id}.${k}`).toBeGreaterThan(3);
      }
      expect(Number.isInteger(def.skin) && Number.isInteger(def.hands), `${id} has a skin`).toBe(true);
      expect(def.outfits.length, `${id} is wearing something`).toBeGreaterThan(0);
      expect(def.hp, id).toBeGreaterThan(0);
      expect(def.score, id).toBeGreaterThan(0);
      expect(CONFIG.board.cost[id as ZombieType], `${id} costs a board something`).toBeGreaterThan(0);
    }
  });

  it('what works against it is a row of the table it names', () => {
    const tables = { ball: CONFIG.balls, paddle: CONFIG.paddles, drop: CONFIG.drops.kinds, perk: CONFIG.perks } as Record<string, Record<string, unknown>>;
    for (const [id, def] of Object.entries(ZOMBIES)) {
      expect(def.counters.length, `${id} has something that works against it`).toBeGreaterThan(0);
      for (const k of def.counters) {
        expect(Object.hasOwn(tables[k.kind], k.id), `${id}: ${k.kind} ${k.id}`).toBe(true);
        expect(k.why.length).toBeGreaterThan(3);
      }
    }
  });

  it('the walker is the baseline, and the table is ordered from the mass to the heavy', () => {
    expect(ZOMBIE_TYPES[0]).toBe('walker');
    const costs = ZOMBIE_TYPES.map((t) => CONFIG.board.cost[t]);
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
  });
});
